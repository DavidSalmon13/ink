package app.ink.api.appointment;

import java.time.Instant;
import java.util.UUID;

import org.springframework.stereotype.Service;

import app.ink.api.appointment.AppointmentController.AppointmentInput;
import app.ink.api.appointment.AppointmentController.AppointmentView;
import app.ink.api.client.Client;
import app.ink.api.common.ApiException;
import app.ink.api.common.VersionedWrites;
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

	AppointmentService(VersionedWrites writes, EntityManager em) {
		this.writes = writes;
		this.em = em;
	}

	/** PUT create-or-update under the versioned-write rules, after checking the client (and quote) are live. */
	AppointmentView save(UUID id, AppointmentInput in) {
		requireLiveClient(in.clientId());
		requireLiveQuote(in.quoteId());

		return writes.put(Appointment.class, id, in.version(), in,
				p -> new Appointment(id, p.clientId(), p.quoteId(), p.startAt(), p.durationMinutes(),
						p.agreedPriceAgorot(), p.description(), p.status(), p.notes()),
				(a, p) -> a.sameAs(p.clientId(), p.quoteId(), p.startAt(), p.durationMinutes(),
						p.agreedPriceAgorot(), p.description(), p.status(), p.notes()),
				(a, p) -> a.set(p.clientId(), p.quoteId(), p.startAt(), p.durationMinutes(),
						p.agreedPriceAgorot(), p.description(), p.status(), p.notes()),
				AppointmentService::view);
	}

	AppointmentView get(UUID id) {
		return writes.get(Appointment.class, id, AppointmentService::view);
	}

	void delete(UUID id) {
		writes.softDelete(Appointment.class, id);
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
