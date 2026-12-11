package app.ink.api.tattoo;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Objects;
import java.util.UUID;

import app.ink.api.common.SyncedEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

/**
 * One completed or planned tattoo for a client. A synced entity (device UUID, soft delete, optimistic version)
 * written through {@code VersionedWrites}. A tattoo is either appointment-linked (auto-created per quote item,
 * or one for a no-quote booking) or manual (hand-entered with its own {@code completedAt}) — never both. "Done"
 * is never stored: an appointment-linked tattoo is done when its appointment is scheduled and has passed; a
 * manual tattoo is done when {@code completedAt} is set. {@code completedAt} is truncated to microseconds (the
 * resolution Postgres {@code timestamptz} keeps) so a just-saved value stays byte-equal to the one a later read
 * loads back, and an identical retry matches.
 */
@Entity
@Table(name = "tattoo")
class Tattoo extends SyncedEntity {

	@Column(name = "client_id", nullable = false)
	private UUID clientId;

	@Column(name = "appointment_id")
	private UUID appointmentId;

	@Column(name = "quote_item_id")
	private UUID quoteItemId;

	@Column(name = "sketch_id")
	private UUID sketchId;

	@Column(nullable = false)
	private String description;

	@Column(name = "body_placement")
	private String bodyPlacement;

	@Column(name = "actual_minutes")
	private Integer actualMinutes;

	@Column(name = "photo_attachment_id")
	private UUID photoAttachmentId;

	@Column(name = "completed_at")
	private Instant completedAt;

	protected Tattoo() {
	}

	Tattoo(UUID id, UUID clientId, UUID appointmentId, UUID quoteItemId, UUID sketchId, String description,
			String bodyPlacement, Integer actualMinutes, UUID photoAttachmentId, Instant completedAt) {
		super(id);
		set(clientId, appointmentId, quoteItemId, sketchId, description, bodyPlacement, actualMinutes,
				photoAttachmentId, completedAt);
	}

	final void set(UUID clientId, UUID appointmentId, UUID quoteItemId, UUID sketchId, String description,
			String bodyPlacement, Integer actualMinutes, UUID photoAttachmentId, Instant completedAt) {
		this.clientId = clientId;
		this.appointmentId = appointmentId;
		this.quoteItemId = quoteItemId;
		this.sketchId = sketchId;
		this.description = description;
		this.bodyPlacement = bodyPlacement;
		this.actualMinutes = actualMinutes;
		this.photoAttachmentId = photoAttachmentId;
		this.completedAt = micros(completedAt);
	}

	/** Whether this tattoo already holds exactly these values (an identical retry — no version bump). */
	boolean sameAs(UUID clientId, UUID appointmentId, UUID quoteItemId, UUID sketchId, String description,
			String bodyPlacement, Integer actualMinutes, UUID photoAttachmentId, Instant completedAt) {
		return Objects.equals(this.clientId, clientId) && Objects.equals(this.appointmentId, appointmentId)
				&& Objects.equals(this.quoteItemId, quoteItemId) && Objects.equals(this.sketchId, sketchId)
				&& Objects.equals(this.description, description) && Objects.equals(this.bodyPlacement, bodyPlacement)
				&& Objects.equals(this.actualMinutes, actualMinutes)
				&& Objects.equals(this.photoAttachmentId, photoAttachmentId)
				&& Objects.equals(this.completedAt, micros(completedAt));
	}

	private static Instant micros(Instant t) {
		return t == null ? null : t.truncatedTo(ChronoUnit.MICROS);
	}

	UUID getClientId() {
		return clientId;
	}

	UUID getAppointmentId() {
		return appointmentId;
	}

	UUID getQuoteItemId() {
		return quoteItemId;
	}

	UUID getSketchId() {
		return sketchId;
	}

	String getDescription() {
		return description;
	}

	String getBodyPlacement() {
		return bodyPlacement;
	}

	Integer getActualMinutes() {
		return actualMinutes;
	}

	UUID getPhotoAttachmentId() {
		return photoAttachmentId;
	}

	/** Sets (or clears, with {@code null}) the one photo this tattoo holds — the tattoo-photo slice's write. */
	void setPhotoAttachmentId(UUID photoAttachmentId) {
		this.photoAttachmentId = photoAttachmentId;
	}

	Instant getCompletedAt() {
		return completedAt;
	}

}
