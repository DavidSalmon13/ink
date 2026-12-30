package app.ink.api.sketch;

import java.util.Objects;
import java.util.UUID;

import app.ink.api.common.SyncedEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

/**
 * One flash sketch in the library. A synced entity (device UUID, soft delete, optimistic version) written
 * through {@code VersionedWrites}. The stored {@code status} is only {@code available} or {@code reserved};
 * {@code done} is never stored — it is computed on read when a live completed tattoo references the sketch.
 * {@code reservedForClientId} is set exactly when {@code status = reserved} (a DB check constraint is the
 * backstop). The one image is the sketch-photo slice's write; only the nullable {@code imageAttachmentId}
 * column lives here.
 */
@Entity
@Table(name = "sketch")
class Sketch extends SyncedEntity {

	@Column(nullable = false)
	private String title;

	@Column(name = "image_attachment_id")
	private UUID imageAttachmentId;

	@Column(nullable = false)
	private String status;

	@Column(name = "reserved_for_client_id")
	private UUID reservedForClientId;

	private String tags;

	private String notes;

	protected Sketch() {
	}

	Sketch(UUID id, String title, UUID imageAttachmentId, String status, UUID reservedForClientId, String tags,
			String notes) {
		super(id);
		set(title, imageAttachmentId, status, reservedForClientId, tags, notes);
	}

	final void set(String title, UUID imageAttachmentId, String status, UUID reservedForClientId, String tags,
			String notes) {
		this.title = title;
		this.imageAttachmentId = imageAttachmentId;
		this.status = status;
		this.reservedForClientId = reservedForClientId;
		this.tags = tags;
		this.notes = notes;
	}

	/** Whether this sketch already holds exactly these values (an identical retry — no version bump). */
	boolean sameAs(String title, UUID imageAttachmentId, String status, UUID reservedForClientId, String tags,
			String notes) {
		return Objects.equals(this.title, title) && Objects.equals(this.imageAttachmentId, imageAttachmentId)
				&& Objects.equals(this.status, status) && Objects.equals(this.reservedForClientId, reservedForClientId)
				&& Objects.equals(this.tags, tags) && Objects.equals(this.notes, notes);
	}

	String getTitle() {
		return title;
	}

	UUID getImageAttachmentId() {
		return imageAttachmentId;
	}

	/** Sets (or clears, with {@code null}) the one image this sketch holds — the sketch-photo slice's write. */
	void setImageAttachmentId(UUID imageAttachmentId) {
		this.imageAttachmentId = imageAttachmentId;
	}

	/** The stored status — {@code available} or {@code reserved}; {@code done} is computed, never stored. */
	String getStatus() {
		return status;
	}

	UUID getReservedForClientId() {
		return reservedForClientId;
	}

	String getTags() {
		return tags;
	}

	String getNotes() {
		return notes;
	}

}
