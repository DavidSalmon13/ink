package app.ink.api.tattoo;

import java.time.Instant;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import app.ink.api.attachment.Attachment;
import app.ink.api.common.ApiException;
import app.ink.api.common.VersionedWrites;
import app.ink.api.tattoo.TattooController.TattooInput;
import app.ink.api.tattoo.TattooController.TattooView;
import jakarta.persistence.EntityManager;

/**
 * Create-or-update, read, list and soft-delete for tattoos, mirroring {@code AppointmentService}. A manual
 * tattoo is written through {@link VersionedWrites} so an identical retry is a no-op and a stale version is a
 * 409 (AC2); the public PUT only ever touches manual tattoos (no appointment/quote-item link). The {@code done}
 * flag is never stored — {@link #view} computes it: an appointment-linked tattoo is done when its appointment
 * is {@code scheduled} and has passed (the same absolute-instant check {@code Appointment.isPassedAt} makes,
 * read here via a native query because {@code Appointment} is package-private), a manual one when
 * {@code completedAt} is set (AC5).
 *
 * <p>{@link #syncForAppointment} and {@link #softDeleteForAppointment} are the cross-spec hooks the appointment
 * module calls (AC3, AC4, AC7); they take plain values, not the package-private {@code Appointment}/
 * {@code QuoteItem} types.
 */
@Service
public class TattooService {

	/** One source row for auto-creation: a quote item (with its id), or a no-quote appointment ({@code null}). */
	public record TattooSeed(UUID quoteItemId, String description, String bodyPlacement, UUID sketchId) {
	}

	private final VersionedWrites writes;
	private final TattooRepository tattoos;
	private final EntityManager em;

	TattooService(VersionedWrites writes, TattooRepository tattoos, EntityManager em) {
		this.writes = writes;
		this.tattoos = tattoos;
		this.em = em;
	}

	/**
	 * PUT create-or-update of a manual tattoo (AC2). Appointment/quote-item links stay null (the controller
	 * rejects them). {@code sketchId} and {@code photoAttachmentId} are not part of this input, so an update
	 * preserves whatever the row already holds rather than wiping them.
	 */
	TattooView save(UUID id, TattooInput in) {
		requireLiveClient(in.clientId());
		return writes.put(Tattoo.class, id, in.version(), in,
				p -> new Tattoo(id, p.clientId(), null, null, null, p.description(), p.bodyPlacement(),
						p.actualMinutes(), null, p.completedAt()),
				(t, p) -> t.sameAs(p.clientId(), null, null, t.getSketchId(), p.description(), p.bodyPlacement(),
						p.actualMinutes(), t.getPhotoAttachmentId(), p.completedAt()),
				(t, p) -> t.set(p.clientId(), null, null, t.getSketchId(), p.description(), p.bodyPlacement(),
						p.actualMinutes(), t.getPhotoAttachmentId(), p.completedAt()),
				this::view);
	}

	TattooView get(UUID id) {
		return writes.get(Tattoo.class, id, this::view);
	}

	@Transactional(readOnly = true)
	List<TattooView> listByClient(UUID clientId) {
		return tattoos.findVisibleByClientId(clientId, Instant.now()).stream().map(this::view).toList();
	}

	@Transactional
	void delete(UUID id) {
		cascadePhotoDelete(id);
		writes.softDelete(Tattoo.class, id);
	}

	/**
	 * Attach (or replace) the one photo a tattoo holds (tattoo-photo AC1–AC4). Works for both appointment-linked
	 * and manual tattoos. Re-attaching the attachment already set is a no-op (no version bump). Replacing a
	 * different photo soft-deletes the one it swaps out. The attachment must be a live {@code tattoo_photo} and
	 * not already back another live tattoo.
	 */
	@Transactional
	TattooView attachPhoto(UUID tattooId, UUID attachmentId) {
		Tattoo t = requireLiveTattoo(tattooId);
		if (attachmentId.equals(t.getPhotoAttachmentId())) {
			return view(t);
		}
		requirePhotoAttachment(attachmentId);
		requireAttachmentUnused(attachmentId, tattooId);
		UUID previous = t.getPhotoAttachmentId();
		t.setPhotoAttachmentId(attachmentId);
		if (previous != null) {
			writes.softDelete(Attachment.class, previous);
		}
		em.flush();
		return view(t);
	}

	/** Remove the tattoo's photo and soft-delete its attachment (tattoo-photo AC5); idempotent on a live tattoo. */
	@Transactional
	void removePhoto(UUID tattooId) {
		Tattoo t = requireLiveTattoo(tattooId);
		UUID photo = t.getPhotoAttachmentId();
		if (photo != null) {
			t.setPhotoAttachmentId(null);
			writes.softDelete(Attachment.class, photo);
			em.flush();
		}
	}

	/** The live tattoo, or 404 (tattoo-photo AC1, AC5). A managed entity, so photo edits flush. */
	private Tattoo requireLiveTattoo(UUID id) {
		Tattoo t = em.find(Tattoo.class, id);
		if (t == null || t.isDeleted()) {
			throw new ApiException.NotFound();
		}
		return t;
	}

	/** 404 when the attachment is unknown/soft-deleted; 400 {@code validation_failed} when it isn't a photo (AC2). */
	private void requirePhotoAttachment(UUID attachmentId) {
		Attachment a = em.find(Attachment.class, attachmentId);
		if (a == null || a.isDeleted()) {
			throw new ApiException.NotFound();
		}
		if (!"tattoo_photo".equals(a.getKind())) {
			throw new ApiException(HttpStatus.BAD_REQUEST, "validation_failed", "Some fields are invalid",
					Map.of("fields", Map.of("attachmentId", "must reference a tattoo photo")));
		}
	}

	/** 409 {@code conflict} when the attachment already backs another live tattoo — one photo per tattoo (AC4). */
	private void requireAttachmentUnused(UUID attachmentId, UUID tattooId) {
		boolean usedElsewhere = !em.createNativeQuery(
				"select 1 from tattoo where photo_attachment_id = :aid and deleted_at is null and id <> :tid")
				.setParameter("aid", attachmentId).setParameter("tid", tattooId).getResultList().isEmpty();
		if (usedElsewhere) {
			throw new ApiException(HttpStatus.CONFLICT, "conflict", "That photo is already attached to another tattoo");
		}
	}

	/** Soft-delete a live tattoo's photo attachment, if any, before the tattoo itself is soft-deleted (AC6). */
	private void cascadePhotoDelete(UUID tattooId) {
		Tattoo t = em.find(Tattoo.class, tattooId);
		if (t != null && !t.isDeleted() && t.getPhotoAttachmentId() != null) {
			writes.softDelete(Attachment.class, t.getPhotoAttachmentId());
		}
	}

	/**
	 * Reconcile an appointment's tattoos against the current source rows (AC3, AC4). Matching is by
	 * {@code quote_item_id} (a no-quote booking matches the single {@code null}-keyed row): missing seeds are
	 * created, live rows whose seed is gone are soft-deleted, and survivors are left untouched so a user's edits
	 * (photo, actual minutes, body placement, an edited description) are preserved. Re-running an identical save
	 * creates, deletes and changes nothing.
	 */
	@Transactional
	public void syncForAppointment(UUID appointmentId, UUID clientId, List<TattooSeed> seeds) {
		List<Tattoo> existing = tattoos.findLiveByAppointmentId(appointmentId);
		Map<UUID, Tattoo> byItem = new HashMap<>();
		Tattoo noItem = null;
		for (Tattoo t : existing) {
			if (t.getQuoteItemId() == null) {
				noItem = t;
			} else {
				byItem.put(t.getQuoteItemId(), t);
			}
		}

		Set<UUID> seenItems = new HashSet<>();
		boolean seenNoItem = false;
		for (TattooSeed s : seeds) {
			if (s.quoteItemId() == null) {
				seenNoItem = true;
				if (noItem == null) {
					em.persist(newLinked(clientId, appointmentId, s));
				}
			} else {
				seenItems.add(s.quoteItemId());
				if (!byItem.containsKey(s.quoteItemId())) {
					em.persist(newLinked(clientId, appointmentId, s));
				}
			}
		}

		for (Tattoo t : existing) {
			boolean kept = t.getQuoteItemId() == null ? seenNoItem : seenItems.contains(t.getQuoteItemId());
			if (!kept) {
				writes.softDelete(Tattoo.class, t.getId());
			}
		}
		em.flush();
	}

	/** Soft-delete every live tattoo auto-created for this appointment (the appointment-delete cascade, AC7). */
	@Transactional
	public void softDeleteForAppointment(UUID appointmentId) {
		for (Tattoo t : tattoos.findLiveByAppointmentId(appointmentId)) {
			if (t.getPhotoAttachmentId() != null) {
				writes.softDelete(Attachment.class, t.getPhotoAttachmentId());
			}
			writes.softDelete(Tattoo.class, t.getId());
		}
		em.flush();
	}

	private static Tattoo newLinked(UUID clientId, UUID appointmentId, TattooSeed s) {
		return new Tattoo(UUID.randomUUID(), clientId, appointmentId, s.quoteItemId(), s.sketchId(),
				s.description(), s.bodyPlacement(), null, null, null);
	}

	/** 404 when the tattoo's client doesn't exist or is soft-deleted (AC2). */
	private void requireLiveClient(UUID clientId) {
		boolean live = !em.createNativeQuery("select 1 from client where id = :id and deleted_at is null")
				.setParameter("id", clientId).getResultList().isEmpty();
		if (!live) {
			throw new ApiException.NotFound();
		}
	}

	/** The response view, with {@code done} computed now and never persisted (AC5). */
	TattooView view(Tattoo t) {
		boolean done = t.getAppointmentId() != null
				? appointmentPassed(t.getAppointmentId())
				: t.getCompletedAt() != null;
		return new TattooView(t.getId(), t.getVersion(), t.getCreatedAt(), t.getUpdatedAt(), t.getClientId(),
				t.getAppointmentId(), t.getQuoteItemId(), t.getSketchId(), t.getDescription(), t.getBodyPlacement(),
				t.getActualMinutes(), t.getPhotoAttachmentId(), t.getCompletedAt(), done);
	}

	/**
	 * Whether the linked appointment is live, {@code scheduled} and has passed — the same check
	 * {@code Appointment.isPassedAt} makes, in SQL because {@code Appointment} is package-private to the
	 * appointment module. A cancelled or future (or soft-deleted) appointment is not passed.
	 */
	private boolean appointmentPassed(UUID appointmentId) {
		return !em.createNativeQuery("select 1 from appointment where id = :id and deleted_at is null"
				+ " and status = 'scheduled' and start_at + make_interval(mins => duration_minutes) < :now")
				.setParameter("id", appointmentId).setParameter("now", Instant.now()).getResultList().isEmpty();
	}

}
