package app.ink.api.gallery;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.hibernate.query.NativeQuery;
import org.hibernate.type.StandardBasicTypes;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import jakarta.persistence.EntityManager;

/**
 * The automatic work gallery (work-gallery AC1–AC2): every live, completed tattoo that has a photo, each tattoo
 * once (so each photo exactly once), newest first. Derived on read — no table and no migration
 * ({@code architecture.md}).
 *
 * <p>The predicate is the exact visible/"done" rule {@code TattooRepository.findVisibleByClientId} uses, without
 * the client filter and with a has-photo filter added, so the gallery and per-client lists stay consistent: an
 * appointment-linked tattoo counts when its appointment is live, {@code scheduled} and has passed (the same
 * absolute-instant check {@code Appointment.isPassedAt} makes) — a cancelled or future (or soft-deleted)
 * appointment is excluded; a manual tattoo counts when {@code completed_at} is set. Read in SQL because
 * {@code Tattoo} and {@code Appointment} are package-private to their own modules.
 */
@Service
class GalleryService {

	private static final String SQL = """
			select t.id as tattoo_id, t.client_id as client_id, t.photo_attachment_id as attachment_id,
			       coalesce(a.start_at + make_interval(mins => a.duration_minutes), t.completed_at) as completed_at
			from tattoo t
			left join appointment a on a.id = t.appointment_id and a.deleted_at is null
			where t.deleted_at is null and t.photo_attachment_id is not null
			  and ((t.appointment_id is not null and a.status = 'scheduled'
			        and a.start_at + make_interval(mins => a.duration_minutes) < :now)
			       or t.completed_at is not null)
			order by coalesce(a.start_at + make_interval(mins => a.duration_minutes), t.completed_at) desc, t.id
			""";

	private final EntityManager em;

	GalleryService(EntityManager em) {
		this.em = em;
	}

	@Transactional(readOnly = true)
	List<GalleryItem> list() {
		@SuppressWarnings("unchecked")
		List<Object[]> rows = em.createNativeQuery(SQL)
				.unwrap(NativeQuery.class)
				.addScalar("tattoo_id", StandardBasicTypes.UUID)
				.addScalar("client_id", StandardBasicTypes.UUID)
				.addScalar("attachment_id", StandardBasicTypes.UUID)
				.addScalar("completed_at", StandardBasicTypes.INSTANT)
				.setParameter("now", Instant.now())
				.getResultList();
		return rows.stream()
				.map(r -> new GalleryItem((UUID) r[0], (UUID) r[1], (UUID) r[2], (Instant) r[3]))
				.toList();
	}

}
