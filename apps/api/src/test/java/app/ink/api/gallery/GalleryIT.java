// covers work-gallery AC1–AC3 (each photographed completed tattoo exactly once; excludes no-photo /
// future / cancelled / soft-deleted; payload carries ids + completedAt and no monetary field; auth)
package app.ink.api.gallery;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

/**
 * The automatic work gallery: {@code GET /gallery} returns every live, completed tattoo that has a photo —
 * each tattoo (so each photo) exactly once, newest first — excluding no-photo, future, cancelled and
 * soft-deleted tattoos, and never carrying a price (AC1–AC3). Fixtures are built through the real APIs
 * (clients, tattoos, appointments, attachments + the photo sub-resource), reusing the {@code tattoo-photo}
 * attachment flow (presigning is local, so a dummy store config suffices — no bytes are uploaded). Tests share
 * one database and the gallery is a studio-wide list, so each creates its own ids and asserts only on those.
 */
@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {
                "app.auth.owner-email=" + GalleryIT.EMAIL,
                "app.auth.owner-password-hash=" + GalleryIT.PASSWORD_HASH,
                "app.storage.endpoint=http://localhost:9999",
                "app.storage.region=us-east-1",
                "app.storage.bucket=test-bucket",
                "app.storage.access-key=test-access-key",
                "app.storage.secret-key=test-secret-key",
        })
@Testcontainers
class GalleryIT {

    static final String EMAIL = "aya@example.com";
    static final String PASSWORD = "correct-horse-battery";
    // bcrypt (cost 4, test-only) of PASSWORD
    static final String PASSWORD_HASH = "$2a$04$G1uKZY/YyYtm/ssB/.KWiuWBnTRirdXaXCfTo/1dT8IZFfjXbNNw6";

    private static final ParameterizedTypeReference<Map<String, Object>> JSON_OBJECT =
            new ParameterizedTypeReference<>() {};

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired
    TestRestTemplate rest;

    @Autowired
    JdbcTemplate jdbc;

    private static String token;

    private static final Instant DAY_AGO = Instant.now().minus(1, ChronoUnit.DAYS);
    private static final Instant TWO_DAYS_AGO = Instant.now().minus(2, ChronoUnit.DAYS);
    private static final Instant DAY_AHEAD = Instant.now().plus(1, ChronoUnit.DAYS);

    // ---- helpers -------------------------------------------------------------------------------

    private String token() {
        if (token == null) {
            Map<String, Object> body =
                    Map.of("email", EMAIL, "password", PASSWORD, "deviceName", "iPad", "platform", "ios");
            ResponseEntity<Map<String, Object>> res = rest.exchange(
                    "/auth/login", HttpMethod.POST, new HttpEntity<>(body, headers(null)), JSON_OBJECT);
            assertThat(res.getStatusCode()).isEqualTo(HttpStatus.OK);
            token = (String) res.getBody().get("token");
        }
        return token;
    }

    private static HttpHeaders headers(String token) {
        HttpHeaders h = new HttpHeaders();
        h.set(HttpHeaders.CONTENT_TYPE, "application/json");
        if (token != null) {
            h.setBearerAuth(token);
        }
        return h;
    }

    /** Creates a client via the clients API and returns its id. */
    private UUID createClient(String name) {
        UUID id = UUID.randomUUID();
        assertThat(rest.exchange("/clients/" + id, HttpMethod.PUT,
                new HttpEntity<>(Map.of("name", name), headers(token())), JSON_OBJECT).getStatusCode())
                .as("create client %s", name).isEqualTo(HttpStatus.OK);
        return id;
    }

    /** Creates a manual tattoo (done) completed at {@code completedAt} and returns its id. */
    private UUID createManualTattoo(UUID clientId, String description, Instant completedAt) {
        UUID id = UUID.randomUUID();
        Map<String, Object> body = new HashMap<>();
        body.put("clientId", clientId.toString());
        body.put("description", description);
        body.put("completedAt", completedAt.toString());
        assertThat(rest.exchange("/tattoos/" + id, HttpMethod.PUT,
                new HttpEntity<>(body, headers(token())), JSON_OBJECT).getStatusCode())
                .as("create manual tattoo").isEqualTo(HttpStatus.OK);
        return id;
    }

    /** PUTs an appointment at {@code startAt}/{@code minutes} (optionally cancelled) and returns its tattoo's id. */
    private UUID createAppointmentTattoo(UUID clientId, Instant startAt, int minutes, boolean cancelled) {
        UUID appt = UUID.randomUUID();
        Map<String, Object> body = new HashMap<>();
        body.put("clientId", clientId.toString());
        body.put("startAt", startAt.toString());
        body.put("durationMinutes", minutes);
        body.put("agreedPriceAgorot", 50000);
        body.put("description", "קעקוע");
        assertThat(rest.exchange("/appointments/" + appt, HttpMethod.PUT,
                new HttpEntity<>(body, headers(token())), JSON_OBJECT).getStatusCode())
                .as("put appointment").isEqualTo(HttpStatus.OK);
        if (cancelled) {
            body.put("status", "cancelled");
            body.put("version", 0);
            assertThat(rest.exchange("/appointments/" + appt, HttpMethod.PUT,
                    new HttpEntity<>(body, headers(token())), JSON_OBJECT).getStatusCode())
                    .as("cancel appointment").isEqualTo(HttpStatus.OK);
        }
        return jdbc.queryForObject("select id from tattoo where appointment_id = ?", UUID.class, appt);
    }

    /** Records a {@code tattoo_photo} attachment (no bytes uploaded) and attaches it to {@code tattooId}. */
    private UUID attachPhoto(UUID tattooId) {
        UUID photo = UUID.randomUUID();
        Map<String, Object> att = new HashMap<>();
        att.put("kind", "tattoo_photo");
        att.put("mimeType", "image/jpeg");
        att.put("sizeBytes", 1024);
        assertThat(rest.exchange("/attachments/" + photo, HttpMethod.PUT,
                new HttpEntity<>(att, headers(token())), JSON_OBJECT).getStatusCode())
                .as("create attachment").isEqualTo(HttpStatus.OK);
        assertThat(rest.exchange("/tattoos/" + tattooId + "/photo", HttpMethod.PUT,
                new HttpEntity<>(Map.of("attachmentId", photo.toString()), headers(token())), JSON_OBJECT)
                .getStatusCode()).as("attach photo").isEqualTo(HttpStatus.OK);
        return photo;
    }

    @SuppressWarnings("unchecked")
    private List<Map<String, Object>> gallery() {
        ResponseEntity<Object> res = rest.exchange(
                "/gallery", HttpMethod.GET, new HttpEntity<>(headers(token())), Object.class);
        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(res.getBody()).as("GET /gallery returns a JSON array").isInstanceOf(List.class);
        return (List<Map<String, Object>>) res.getBody();
    }

    private List<String> galleryTattooIds() {
        return gallery().stream().map(e -> (String) e.get("tattooId")).toList();
    }

    private Map<String, Object> entryFor(UUID tattooId) {
        return gallery().stream()
                .filter(e -> tattooId.toString().equals(e.get("tattooId")))
                .findFirst()
                .orElseThrow(() -> new AssertionError("no gallery entry for tattoo " + tattooId));
    }

    private static long countOf(List<String> ids, String id) {
        return ids.stream().filter(id::equals).count();
    }

    // ---- AC1: each photographed, completed tattoo appears exactly once, newest first -----------

    @Test
    void returnsPhotographedManualAndPassedAppointmentTattoosEachExactlyOnceNewestFirst() {
        UUID client = createClient("נועה ברק");
        UUID manual = createManualTattoo(client, "ורד", TWO_DAYS_AGO);
        attachPhoto(manual);
        UUID passed = createAppointmentTattoo(client, DAY_AGO, 60, false);
        attachPhoto(passed);

        List<String> ids = galleryTattooIds();

        assertThat(ids).contains(manual.toString(), passed.toString());
        assertThat(countOf(ids, manual.toString())).as("each tattoo/photo exactly once").isEqualTo(1);
        assertThat(countOf(ids, passed.toString())).as("each tattoo/photo exactly once").isEqualTo(1);
        // Newest first by effective completion: the appointment ended ~a day ago; the manual was two days ago.
        assertThat(ids.indexOf(passed.toString())).isLessThan(ids.indexOf(manual.toString()));
    }

    @Test
    void excludesTattoosWithoutAPhoto() {
        UUID client = createClient("ליה מור");
        UUID withPhoto = createManualTattoo(client, "אריה", DAY_AGO);
        attachPhoto(withPhoto);
        UUID noPhoto = createManualTattoo(client, "נמר", DAY_AGO);

        List<String> ids = galleryTattooIds();

        assertThat(ids).contains(withPhoto.toString());
        assertThat(ids).doesNotContain(noPhoto.toString());
    }

    @Test
    void excludesFutureCancelledAndSoftDeletedTattoos() {
        UUID client = createClient("נטע ברזילי");

        UUID shown = createManualTattoo(client, "דג", DAY_AGO);
        attachPhoto(shown);

        UUID future = createAppointmentTattoo(client, DAY_AHEAD, 60, false);
        attachPhoto(future);

        UUID cancelled = createAppointmentTattoo(client, DAY_AGO, 60, true);
        attachPhoto(cancelled);

        UUID deleted = createManualTattoo(client, "עוגן", DAY_AGO);
        attachPhoto(deleted);
        jdbc.update("update tattoo set deleted_at = now() where id = ?", deleted);

        List<String> ids = galleryTattooIds();

        assertThat(ids).contains(shown.toString());
        assertThat(ids).doesNotContain(future.toString(), cancelled.toString(), deleted.toString());
    }

    // ---- AC2: ids + effective completedAt, and no monetary field -------------------------------

    @Test
    void eachEntryCarriesIdsAndCompletedAtAndNoMonetaryField() {
        UUID client = createClient("גל");
        UUID tattoo = createAppointmentTattoo(client, DAY_AGO, 60, false); // agreedPriceAgorot was set
        UUID photo = attachPhoto(tattoo);

        Map<String, Object> entry = entryFor(tattoo);

        assertThat(entry).containsEntry("tattooId", tattoo.toString())
                .containsEntry("clientId", client.toString())
                .containsEntry("attachmentId", photo.toString());
        assertThat(entry.get("completedAt")).as("effective completion time present").isNotNull();
        // The epic invariant: the gallery carries exactly these four keys and nothing monetary.
        assertThat(entry.keySet()).containsExactlyInAnyOrder("tattooId", "clientId", "attachmentId", "completedAt");
    }

    // ---- AC3: auth + shared error envelope -----------------------------------------------------

    @Test
    @SuppressWarnings("unchecked")
    void requiresTheOwnerTokenAndAnswers401Unauthorized() {
        ResponseEntity<Map<String, Object>> res = rest.exchange(
                "/gallery", HttpMethod.GET, new HttpEntity<>(headers(null)), JSON_OBJECT);

        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
        Map<String, Object> error = (Map<String, Object>) res.getBody().get("error");
        assertThat(error).containsEntry("code", "unauthorized");
        assertThat(error).containsKey("message");
    }
}
