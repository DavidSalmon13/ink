package app.ink.api.appointment;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Reads skip soft-deleted rows; writes go through {@code VersionedWrites}. The client card lists a client's
 * live appointments by start time (AC4); the calendar lists a half-open {@code [from, to)} date range (AC4).
 */
interface AppointmentRepository extends JpaRepository<Appointment, UUID> {

	@Query(value = "select * from appointment where client_id = :clientId and deleted_at is null"
			+ " order by start_at, id", nativeQuery = true)
	List<Appointment> findLiveByClientId(@Param("clientId") UUID clientId);

	@Query(value = "select * from appointment where start_at >= :from and start_at < :to"
			+ " and deleted_at is null order by start_at, id", nativeQuery = true)
	List<Appointment> findLiveByStartAtBetween(@Param("from") Instant from, @Param("to") Instant to);

}
