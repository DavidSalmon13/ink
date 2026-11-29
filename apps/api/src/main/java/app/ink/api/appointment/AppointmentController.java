package app.ink.api.appointment;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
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
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

/**
 * Appointments (calendar-appointments): {@code PUT /appointments/{id}} creates or updates one under the
 * versioned-write rules (AC2); {@code GET /appointments/{id}} reads one with the computed {@code passed}
 * flag (AC3); {@code GET /appointments?clientId=} lists a client's live appointments and
 * {@code GET /appointments?from=&to=} lists a date range (AC4); {@code DELETE /appointments/{id}} soft-deletes
 * it idempotently (AC5). Mirrors {@code QuoteController}: {@link AppointmentService} holds the logic, errors
 * flow through the shared handler, and every route is Bearer-guarded by the global security filter (AC7).
 */
@RestController
@RequestMapping("/appointments")
class AppointmentController {

	/**
	 * The appointment to save (AC2). {@code version} is absent on create and the last-seen version on edit.
	 * {@code quoteId} is optional (a walk-in has none). {@code status} defaults to {@code scheduled} and may
	 * be {@code cancelled}; {@code passed} is server-computed, never sent here. Money is integer agorot.
	 */
	record AppointmentInput(
			Long version,
			@NotNull UUID clientId,
			UUID quoteId,
			@NotNull Instant startAt,
			@Positive int durationMinutes,
			@PositiveOrZero long agreedPriceAgorot,
			@NotBlank @Size(max = 200) String description,
			@Pattern(regexp = "scheduled|cancelled") String status,
			@Size(max = 2000) String notes) {

		AppointmentInput {
			status = status == null || status.isBlank() ? "scheduled" : status;
			notes = notes == null || notes.isBlank() ? null : notes;
		}
	}

	/** An appointment as returned (AC3). {@code passed} is computed in the service and never stored. */
	record AppointmentView(UUID id, long version, Instant createdAt, Instant updatedAt, UUID clientId,
			UUID quoteId, Instant startAt, int durationMinutes, long agreedPriceAgorot, String description,
			String status, String notes, boolean passed) {
	}

	private final AppointmentService service;
	private final AppointmentRepository appointments;

	AppointmentController(AppointmentService service, AppointmentRepository appointments) {
		this.service = service;
		this.appointments = appointments;
	}

	@PutMapping("/{id}")
	AppointmentView put(@PathVariable UUID id, @Valid @RequestBody AppointmentInput in) {
		return service.save(id, in);
	}

	@GetMapping("/{id}")
	AppointmentView get(@PathVariable UUID id) {
		return service.get(id);
	}

	/**
	 * By {@code clientId} (the client card) or by a half-open {@code [from, to)} range (the calendar). The
	 * range bounds are truncated to microseconds — the resolution stored {@code start_at} values keep — so an
	 * appointment starting exactly at {@code from} is included rather than being missed by a sub-microsecond gap.
	 */
	@GetMapping
	@Transactional(readOnly = true)
	List<AppointmentView> list(@RequestParam(required = false) UUID clientId,
			@RequestParam(required = false) Instant from, @RequestParam(required = false) Instant to) {
		List<Appointment> live = clientId != null
				? appointments.findLiveByClientId(clientId)
				: appointments.findLiveByStartAtBetween(micros(from), micros(to));
		return live.stream().map(AppointmentService::view).toList();
	}

	private static Instant micros(Instant t) {
		return t == null ? null : t.truncatedTo(ChronoUnit.MICROS);
	}

	@DeleteMapping("/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void delete(@PathVariable UUID id) {
		service.delete(id);
	}

}
