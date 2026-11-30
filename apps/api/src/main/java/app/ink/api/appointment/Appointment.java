package app.ink.api.appointment;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Objects;
import java.util.UUID;

import app.ink.api.common.SyncedEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

/**
 * One booked visit for a client, optionally linked to a saved quote (a walk-in has no quote). A synced entity
 * (device UUID, soft delete, optimistic version) written through {@code VersionedWrites}. Money is integer
 * agorot. "Passed" is never stored — {@link #isPassedAt(Instant)} computes it from the status and the visit's
 * end. {@code startAt} is truncated to microseconds (the resolution Postgres {@code timestamptz} keeps) so a
 * just-saved value stays byte-equal to the one a later read loads back, and an identical retry matches.
 */
@Entity
@Table(name = "appointment")
class Appointment extends SyncedEntity {

	@Column(name = "client_id", nullable = false)
	private UUID clientId;

	@Column(name = "quote_id")
	private UUID quoteId;

	@Column(name = "start_at", nullable = false)
	private Instant startAt;

	@Column(name = "duration_minutes", nullable = false)
	private int durationMinutes;

	@Column(name = "agreed_price_agorot", nullable = false)
	private long agreedPriceAgorot;

	@Column(nullable = false)
	private String description;

	@Column(nullable = false)
	private String status;

	private String notes;

	protected Appointment() {
	}

	Appointment(UUID id, UUID clientId, UUID quoteId, Instant startAt, int durationMinutes,
			long agreedPriceAgorot, String description, String status, String notes) {
		super(id);
		set(clientId, quoteId, startAt, durationMinutes, agreedPriceAgorot, description, status, notes);
	}

	final void set(UUID clientId, UUID quoteId, Instant startAt, int durationMinutes, long agreedPriceAgorot,
			String description, String status, String notes) {
		this.clientId = clientId;
		this.quoteId = quoteId;
		this.startAt = micros(startAt);
		this.durationMinutes = durationMinutes;
		this.agreedPriceAgorot = agreedPriceAgorot;
		this.description = description;
		this.status = status;
		this.notes = notes;
	}

	/** Whether this appointment already holds exactly these values (an identical retry — no version bump). */
	boolean sameAs(UUID clientId, UUID quoteId, Instant startAt, int durationMinutes, long agreedPriceAgorot,
			String description, String status, String notes) {
		return Objects.equals(this.clientId, clientId) && Objects.equals(this.quoteId, quoteId)
				&& Objects.equals(this.startAt, micros(startAt)) && this.durationMinutes == durationMinutes
				&& this.agreedPriceAgorot == agreedPriceAgorot && Objects.equals(this.description, description)
				&& Objects.equals(this.status, status) && Objects.equals(this.notes, notes);
	}

	/** The visit is over when it is still scheduled (not cancelled) and its end is before {@code now}. */
	boolean isPassedAt(Instant now) {
		return "scheduled".equals(status) && startAt.plus(durationMinutes, ChronoUnit.MINUTES).isBefore(now);
	}

	private static Instant micros(Instant t) {
		return t == null ? null : t.truncatedTo(ChronoUnit.MICROS);
	}

	UUID getClientId() {
		return clientId;
	}

	UUID getQuoteId() {
		return quoteId;
	}

	Instant getStartAt() {
		return startAt;
	}

	int getDurationMinutes() {
		return durationMinutes;
	}

	long getAgreedPriceAgorot() {
		return agreedPriceAgorot;
	}

	String getDescription() {
		return description;
	}

	String getStatus() {
		return status;
	}

	String getNotes() {
		return notes;
	}

}
