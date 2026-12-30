package app.ink.api.sketch;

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
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Sketches (sketch-library): {@code PUT /sketches/{id}} creates or updates a sketch under the versioned-write
 * rules (AC2); {@code GET /sketches/{id}} reads one with the computed effective status (AC4);
 * {@code GET /sketches?status=&q=} lists live sketches, optionally filtered and searched (AC5);
 * {@code DELETE /sketches/{id}} soft-deletes it idempotently (AC6). Mirrors {@code TattooController}:
 * {@link SketchService} holds the logic, errors flow through the shared handler, and every route is
 * Bearer-guarded by the global security filter (AC8). The one image is the sketch-photo slice.
 */
@RestController
@RequestMapping("/sketches")
class SketchController {

	/**
	 * A sketch to save (AC2). {@code version} is absent on create and the last-seen version on edit.
	 * {@code status} is {@code available} or {@code reserved} only — {@code done} is computed, so sending it is
	 * {@code validation_failed}. {@code reservedForClientId} must be present exactly when {@code reserved}
	 * (checked in the service, AC3). {@code imageAttachmentId} is the sketch-photo slice's field; preserved here.
	 */
	record SketchInput(
			Long version,
			@NotBlank @Size(max = 120) String title,
			@NotNull @Pattern(regexp = "available|reserved") String status,
			UUID reservedForClientId,
			UUID imageAttachmentId,
			String tags,
			String notes) {

		SketchInput {
			tags = tags == null || tags.isBlank() ? null : tags;
			notes = notes == null || notes.isBlank() ? null : notes;
		}
	}

	/** A sketch as returned (AC4). {@code status} is the effective status — {@code done} when a completed tattoo references it, else the stored {@code available}/{@code reserved} — computed in the service and never stored. */
	record SketchView(UUID id, long version, Instant createdAt, Instant updatedAt, String title,
			UUID imageAttachmentId, String status, UUID reservedForClientId, String tags, String notes) {
	}

	private final SketchService service;

	SketchController(SketchService service) {
		this.service = service;
	}

	@PutMapping("/{id}")
	SketchView put(@PathVariable UUID id, @Valid @RequestBody SketchInput in) {
		return service.save(id, in);
	}

	@GetMapping("/{id}")
	SketchView get(@PathVariable UUID id) {
		return service.get(id);
	}

	@GetMapping
	List<SketchView> list(@RequestParam(required = false) String status, @RequestParam(required = false) String q) {
		return service.list(status, q);
	}

	@DeleteMapping("/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void delete(@PathVariable UUID id) {
		service.delete(id);
	}

}
