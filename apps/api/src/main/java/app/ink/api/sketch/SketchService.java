package app.ink.api.sketch;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import app.ink.api.common.ApiException;
import app.ink.api.common.VersionedWrites;
import app.ink.api.sketch.SketchController.SketchInput;
import app.ink.api.sketch.SketchController.SketchView;
import jakarta.persistence.EntityManager;

/**
 * Create-or-update, read, list and soft-delete for sketches, mirroring {@code TattooService}. A sketch is
 * written through {@link VersionedWrites} so an identical retry is a no-op and a stale version is a 409 (AC2).
 * The reserved↔client rule is validated before the write (AC3), the DB check constraint being the backstop.
 * The effective {@code done} status is never stored — {@link #view} overlays it: a sketch is done when a live
 * completed tattoo references it (the same tattoo "completed" rule, read here via a native query because the
 * {@code tattoo} entity is package-private to the tattoo module) (AC4).
 */
@Service
public class SketchService {

	private final VersionedWrites writes;
	private final SketchRepository sketches;
	private final EntityManager em;

	SketchService(VersionedWrites writes, SketchRepository sketches, EntityManager em) {
		this.writes = writes;
		this.sketches = sketches;
		this.em = em;
	}

	/** PUT create-or-update of a sketch (AC2, AC3). {@code imageAttachmentId} stays whatever the input carries. */
	SketchView save(UUID id, SketchInput in) {
		validateReservation(in);
		return writes.put(Sketch.class, id, in.version(), in,
				p -> new Sketch(id, p.title(), p.imageAttachmentId(), p.status(), p.reservedForClientId(), p.tags(),
						p.notes()),
				(s, p) -> s.sameAs(p.title(), p.imageAttachmentId(), p.status(), p.reservedForClientId(), p.tags(),
						p.notes()),
				(s, p) -> s.set(p.title(), p.imageAttachmentId(), p.status(), p.reservedForClientId(), p.tags(),
						p.notes()),
				s -> view(s, isDone(s.getId())));
	}

	SketchView get(UUID id) {
		return writes.get(Sketch.class, id, s -> view(s, isDone(id)));
	}

	/**
	 * Live sketches, newest-first, optionally searched by title/tags and filtered by effective status (AC5).
	 * The {@code done} overlay and the status filter use one batched {@link SketchRepository#doneSketchIds} set
	 * rather than a per-row query.
	 */
	@Transactional(readOnly = true)
	List<SketchView> list(String status, String q) {
		List<Sketch> rows = q == null || q.isBlank() ? sketches.findLive() : sketches.search(likePattern(q));
		Set<UUID> done = new HashSet<>(sketches.doneSketchIds(Instant.now()));
		List<SketchView> out = new ArrayList<>();
		for (Sketch s : rows) {
			boolean isDone = done.contains(s.getId());
			String effective = isDone ? "done" : s.getStatus();
			if (status == null || status.isBlank() || status.equals(effective)) {
				out.add(view(s, isDone));
			}
		}
		return out;
	}

	@Transactional
	void delete(UUID id) {
		writes.softDelete(Sketch.class, id);
	}

	/**
	 * Enforce data-model Decision #6 before the write: a reserved sketch names its client, a non-reserved one
	 * must not, and a named client must be live. {@code validation_failed} (400) with {@code details.fields},
	 * matching the shared envelope. A {@code status} outside {@code available}/{@code reserved} is already a
	 * Bean-Validation failure at the controller.
	 */
	private void validateReservation(SketchInput in) {
		boolean reserved = "reserved".equals(in.status());
		if (reserved && in.reservedForClientId() == null) {
			throw invalidField("reservedForClientId", "is required when the sketch is reserved");
		}
		if (!reserved && in.reservedForClientId() != null) {
			throw invalidField("reservedForClientId", "is only allowed when the sketch is reserved");
		}
		if (in.reservedForClientId() != null && !clientIsLive(in.reservedForClientId())) {
			throw invalidField("reservedForClientId", "must reference an existing client");
		}
	}

	private static ApiException invalidField(String field, String message) {
		return new ApiException(HttpStatus.BAD_REQUEST, "validation_failed", "Some fields are invalid",
				Map.of("fields", Map.of(field, message)));
	}

	private boolean clientIsLive(UUID clientId) {
		return !em.createNativeQuery("select 1 from client where id = :id and deleted_at is null")
				.setParameter("id", clientId).getResultList().isEmpty();
	}

	/**
	 * Whether a live completed tattoo references this sketch — the same "completed" rule the tattoo list and the
	 * gallery use (appointment {@code scheduled} and passed, or a manual {@code completed_at}), in SQL because
	 * {@code Tattoo}/{@code Appointment} are package-private to their modules.
	 */
	private boolean isDone(UUID sketchId) {
		return !em.createNativeQuery("""
				select 1 from tattoo t
				left join appointment a on a.id = t.appointment_id and a.deleted_at is null
				where t.sketch_id = :sid and t.deleted_at is null
				  and ((t.appointment_id is not null and a.status = 'scheduled'
				        and a.start_at + make_interval(mins => a.duration_minutes) < :now)
				       or t.completed_at is not null)
				limit 1
				""").setParameter("sid", sketchId).setParameter("now", Instant.now()).getResultList().isEmpty();
	}

	/** A {@code %…%} ILIKE pattern with the user's {@code \ % _} escaped (escape char {@code \}). */
	private static String likePattern(String q) {
		String escaped = q.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
		return "%" + escaped + "%";
	}

	/** The response view, with the effective {@code done} status overlaid and never persisted (AC4). */
	SketchView view(Sketch s, boolean done) {
		String status = done ? "done" : s.getStatus();
		return new SketchView(s.getId(), s.getVersion(), s.getCreatedAt(), s.getUpdatedAt(), s.getTitle(),
				s.getImageAttachmentId(), status, s.getReservedForClientId(), s.getTags(), s.getNotes());
	}

}
