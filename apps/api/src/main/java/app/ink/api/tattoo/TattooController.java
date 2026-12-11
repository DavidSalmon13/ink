package app.ink.api.tattoo;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Null;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

/**
 * Tattoos (completed-tattoos): {@code PUT /tattoos/{id}} creates or updates a <b>manual</b> tattoo under the
 * versioned-write rules (AC2); {@code GET /tattoos/{id}} reads one with the computed {@code done} flag (AC5);
 * {@code GET /tattoos?clientId=} lists a client's visible tattoos (AC6); {@code DELETE /tattoos/{id}}
 * soft-deletes it idempotently (AC7). Mirrors {@code AppointmentController}: {@link TattooService} holds the
 * logic, errors flow through the shared handler, and every route is Bearer-guarded by the global security
 * filter (AC8). Appointment-linked tattoos are server-owned (auto-created on appointment save) and are not
 * writable here, except for their one photo: {@code PUT /tattoos/{id}/photo} attaches or replaces it and
 * {@code DELETE /tattoos/{id}/photo} removes it (tattoo-photo slice), for both appointment-linked and manual
 * tattoos.
 */
@RestController
@RequestMapping("/tattoos")
class TattooController {

	/**
	 * A manual tattoo to save (AC2). {@code version} is absent on create and the last-seen version on edit.
	 * {@code completedAt} is required — a manual tattoo is hand-entered historical work. {@code appointmentId}
	 * and {@code quoteItemId} are server-owned and rejected here: present in the record only so a client that
	 * sends them gets {@code validation_failed} rather than having them silently ignored.
	 */
	record TattooInput(
			Long version,
			@NotNull UUID clientId,
			@NotBlank @Size(max = 200) String description,
			@Size(max = 200) String bodyPlacement,
			@Positive Integer actualMinutes,
			@NotNull Instant completedAt,
			@Null UUID appointmentId,
			@Null UUID quoteItemId) {

		TattooInput {
			bodyPlacement = bodyPlacement == null || bodyPlacement.isBlank() ? null : bodyPlacement;
		}
	}

	/** A tattoo as returned (AC5). {@code done} is computed in the service and never stored. */
	record TattooView(UUID id, long version, Instant createdAt, Instant updatedAt, UUID clientId,
			UUID appointmentId, UUID quoteItemId, UUID sketchId, String description, String bodyPlacement,
			Integer actualMinutes, UUID photoAttachmentId, Instant completedAt, boolean done) {
	}

	/** The one already-uploaded {@code tattoo_photo} attachment to link to a tattoo (tattoo-photo AC1). */
	record PhotoInput(@NotNull UUID attachmentId) {
	}

	private final TattooService service;

	TattooController(TattooService service) {
		this.service = service;
	}

	@PutMapping("/{id}")
	TattooView put(@PathVariable UUID id, @Valid @RequestBody TattooInput in) {
		return service.save(id, in);
	}

	@GetMapping("/{id}")
	TattooView get(@PathVariable UUID id) {
		return service.get(id);
	}

	@GetMapping
	List<TattooView> list(@RequestParam UUID clientId) {
		return service.listByClient(clientId);
	}

	@DeleteMapping("/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void delete(@PathVariable UUID id) {
		service.delete(id);
	}

	@PutMapping("/{id}/photo")
	TattooView attachPhoto(@PathVariable UUID id, @Valid @RequestBody PhotoInput in) {
		return service.attachPhoto(id, in.attachmentId());
	}

	@DeleteMapping("/{id}/photo")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void removePhoto(@PathVariable UUID id) {
		service.removePhoto(id);
	}

}
