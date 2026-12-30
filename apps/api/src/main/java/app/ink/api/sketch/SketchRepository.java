package app.ink.api.sketch;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Reads skip soft-deleted rows; writes go through {@code VersionedWrites}. The list is newest-first and can be
 * narrowed by a title/tags search; the effective-status ({@code done}) overlay and any status filter are applied
 * in {@code SketchService} from {@link #doneSketchIds}, which is the set of sketches a live completed tattoo
 * references — reusing the exact tattoo "completed" rule (appointment scheduled and passed, or a manual
 * {@code completed_at}).
 */
interface SketchRepository extends JpaRepository<Sketch, UUID> {

	String ORDER = " order by created_at desc, id";

	@Query(value = "select * from sketch where id = :id and deleted_at is null", nativeQuery = true)
	Optional<Sketch> findLiveById(@Param("id") UUID id);

	@Query(value = "select * from sketch where deleted_at is null" + ORDER, nativeQuery = true)
	List<Sketch> findLive();

	/**
	 * Case-insensitive substring match on title or tags (AC5). The caller passes a LIKE pattern already wrapped
	 * in {@code %} and escaped with {@code \}; an empty title never matches because {@code title} is not blank.
	 */
	@Query(value = "select * from sketch where deleted_at is null"
			+ " and (title ilike :q escape '\\' or coalesce(tags, '') ilike :q escape '\\')" + ORDER,
			nativeQuery = true)
	List<Sketch> search(@Param("q") String q);

	/** The ids of live sketches a live completed tattoo references — the set whose effective status is done. */
	@Query(value = """
			select distinct t.sketch_id from tattoo t
			left join appointment a on a.id = t.appointment_id and a.deleted_at is null
			where t.sketch_id is not null and t.deleted_at is null
			  and ((t.appointment_id is not null and a.status = 'scheduled'
			        and a.start_at + make_interval(mins => a.duration_minutes) < :now)
			       or t.completed_at is not null)
			""", nativeQuery = true)
	List<UUID> doneSketchIds(@Param("now") Instant now);

}
