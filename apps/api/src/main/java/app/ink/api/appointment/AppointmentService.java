package app.ink.api.appointment;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import app.ink.api.appointment.AppointmentController.AppointmentInput;
import app.ink.api.appointment.AppointmentController.AppointmentView;
import app.ink.api.client.Client;
import app.ink.api.common.ApiException;
import app.ink.api.common.VersionedWrites;
import app.ink.api.tattoo.TattooService;
import app.ink.api.tattoo.TattooService.TattooSeed;
import jakarta.persistence.EntityManager;

/**
 * Create-or-update, read and soft-delete for appointments, mirroring {@code QuoteService}. The appointment is
 * written through {@link VersionedWrites} so an identical retry is a no-op and a stale version is a 409
 * (AC2). A save validates a live {@code clientId} and, when present, a live {@code quoteId} (AC2). The
 * {@code passed} flag is never stored — {@link #view} computes it from the status and the visit's end against
 * the current instant (AC3, AC6); the comparison is absolute, so it is independent of the viewer's zone.
 */
@Service
class AppointmentService {

	private final VersionedWrites writes;
	private final EntityManager em;
	private final TattooService tattoos;

	AppointmentService(VersionedWrites writes, EntityManager em, TattooService tattoos) {
		this.writes = writes;
		this.em = em;
		this.tattoos = tattoos;
	}

	/**
	 * PUT create-or-update under the versioned-write rules, after checking the client (and quote) are live.
	 * In the same transaction it reconciles the appointment's auto-created tattoos (completed-tattoos epic):
	 * one per quote item, or one seeded from the appointment when there is no quote.
	 */
	@Transactional
	AppointmentView save(UUID id, AppointmentInput in) {
		requireLiveClient(in.clientId());
		requireLiveQuote(in.quoteId());

		AppointmentView view = writes.put(Appointment.class, id, in.version(), in,
				p -> new Appointment(id, p.clientId(), p.quoteId(), p.startAt(), p.durationMinutes(),
						p.agreedPriceAgorot(), p.description(), p.status(), p.notes()),
				(a, p) -> a.sameAs(p.clientId(), p.quoteId(), p.startAt(), p.durationMinutes(),
						p.agreedPriceAgorot(), p.description(), p.status(), p.notes()),
				(a, p) -> a.set(p.clientId(), p.quoteId(), p.startAt(), p.durationMinutes(),
						p.agreedPriceAgorot(), p.description(), p.status(), p.notes()),
				AppointmentService::view);
		tattoos.syncForAppointment(id, in.clientId(), seedsFor(in));
		return view;
	}

	AppointmentView get(UUID id) {
		return writes.get(Appointment.class, id, AppointmentService::view);
	}

	/** Soft-delete the appointment and, in the same transaction, its auto-created tattoos (cascade). */
	@Transactional
	void delete(UUID id) {
		writes.softDelete(Appointment.class, id);
		tattoos.softDeleteForAppointment(id);
	}

	/**
	 * The tattoo seeds for this appointment: one per quote item (seeding description, body placement and
	 * sketch from the item), or a single seed from the appointment's own description for a no-quote booking.
	 * {@code QuoteItem} is package-private to the quote package, so its columns are read with a native query.
	 */
	@SuppressWarnings("unchecked")
	private List<TattooSeed> seedsFor(AppointmentInput in) {
		if (in.quoteId() == null) {
			return List.of(new TattooSeed(null, in.description(), null, null));
		}
		List<Object[]> rows = em.createNativeQuery(
				"select id, description, body_placement, sketch_id from quote_item"
						+ " where quote_id = :quoteId order by position")
				.setParameter("quoteId", in.quoteId()).getResultList();
		return rows.stream()
				.map(r -> new TattooSeed((UUID) r[0], (String) r[1], (String) r[2], (UUID) r[3]))
				.toList();
	}

	/** 404 when the appointment's client doesn't exist or is soft-deleted (AC2). */
	private void requireLiveClient(UUID clientId) {
		Client client = em.find(Client.class, clientId);
		if (client == null || client.isDeleted()) {
			throw new ApiException.NotFound();
		}
	}

	/**
	 * 404 when a linked quote is unknown or soft-deleted (AC2); a null {@code quoteId} is a walk-in and fine.
	 * Checked with a native query because the {@code Quote} entity is package-private to the quote package.
	 */
	private void requireLiveQuote(UUID quoteId) {
		if (quoteId == null) {
			return;
		}
		boolean live = !em.createNativeQuery("select 1 from quote where id = :id and deleted_at is null")
				.setParameter("id", quoteId).getResultList().isEmpty();
		if (!live) {
			throw new ApiException.NotFound();
		}
	}

	/** The response view, with {@code passed} computed now and never persisted (AC3, AC6). */
	static AppointmentView view(Appointment a) {
		return new AppointmentView(a.getId(), a.getVersion(), a.getCreatedAt(), a.getUpdatedAt(), a.getClientId(),
				a.getQuoteId(), a.getStartAt(), a.getDurationMinutes(), a.getAgreedPriceAgorot(), a.getDescription(),
				a.getStatus(), a.getNotes(), a.isPassedAt(Instant.now()));
	}

}
