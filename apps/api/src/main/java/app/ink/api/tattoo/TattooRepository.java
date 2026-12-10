package app.ink.api.tattoo;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Reads skip soft-deleted rows; writes go through {@code VersionedWrites}. Reconciliation loads a tattoo by id,
 * all live tattoos of a client, or all live tattoos of one appointment. The visible-list query (AC6) returns a
 * client's shown tattoos — manual ones plus appointment-linked ones whose appointment is live, scheduled, and
 * passed — ordered by effective completion (appointment end, or {@code completed_at}) descending.
 */
interface TattooRepository extends JpaRepository<Tattoo, UUID> {

	@Query(value = "select * from tattoo where id = :id and deleted_at is null", nativeQuery = true)
	Optional<Tattoo> findLiveById(@Param("id") UUID id);

	@Query(value = "select * from tattoo where client_id = :clientId and deleted_at is null"
			+ " order by id", nativeQuery = true)
	List<Tattoo> findLiveByClientId(@Param("clientId") UUID clientId);

	@Query(value = "select * from tattoo where appointment_id = :appointmentId and deleted_at is null"
			+ " order by id", nativeQuery = true)
	List<Tattoo> findLiveByAppointmentId(@Param("appointmentId") UUID appointmentId);

	@Query(value = """
			select t.* from tattoo t
			left join appointment a on a.id = t.appointment_id and a.deleted_at is null
			where t.client_id = :clientId and t.deleted_at is null
			  and ((t.appointment_id is not null and a.status = 'scheduled'
			        and a.start_at + make_interval(mins => a.duration_minutes) < :now)
			       or t.completed_at is not null)
			order by coalesce(a.start_at + make_interval(mins => a.duration_minutes), t.completed_at) desc, t.id
			""", nativeQuery = true)
	List<Tattoo> findVisibleByClientId(@Param("clientId") UUID clientId, @Param("now") Instant now);

}
