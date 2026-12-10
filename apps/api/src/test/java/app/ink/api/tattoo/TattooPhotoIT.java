// covers tattoo-photo AC1–AC8 (attach/replace/remove one photo per tattoo, wrong-kind + unknown guards,
// single-use 409, delete + appointment-delete cascade, photo survives appointment re-save, auth)
package app.ink.api.tattoo;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HashMap;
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
 * The photo sub-resource: {@code PUT /tattoos/{id}/photo} attaches (and swaps) one photo per tattoo,
 * {@code DELETE /tattoos/{id}/photo} removes it. Photos reuse the {@code /attachments} flow — attachments
 * are created here via {@code PUT /attachments/{id}} (presigning is local, so a dummy store config is
 * enough; no bytes are uploaded). Tests share one database, so each creates its own client and ids.
 */
@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {
                "app.auth.owner-email=" + TattooPhotoIT.EMAIL,
                "app.auth.owner-password-hash=" + TattooPhotoIT.PASSWORD_HASH,
                "app.storage.endpoint=http://localhost:9999",
                "app.storage.region=us-east-1",
                "app.storage.bucket=test-bucket",
                "app.storage.access-key=test-access-key",
                "app.storage.secret-key=test-secret-key",
        })
@Testcontainers
class TattooPhotoIT {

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

    /** Creates a manual tattoo (done, with its own completedAt) and returns its id. */
    private UUID createManualTattoo(UUID clientId, String description) {
        UUID id = UUID.randomUUID();
        Map<String, Object> body = new HashMap<>();
        body.put("clientId", clientId.toString());
        body.put("description", description);
        body.put("completedAt", DAY_AGO.toString());
        assertThat(rest.exchange("/tattoos/" + id, HttpMethod.PUT,
                new HttpEntity<>(body, headers(token())), JSON_OBJECT).getStatusCode())
                .as("create manual tattoo").isEqualTo(HttpStatus.OK);
        return id;
    }

    /** Creates a passed, no-quote appointment and returns the id of the single tattoo it auto-creates. */
    private UUID createAppointmentTattoo(UUID clientId) {
        UUID appt = UUID.randomUUID();
        Map<String, Object> body = new HashMap<>();
        body.put("clientId", clientId.toString());
        body.put("startAt", DAY_AGO.toString());
        body.put("durationMinutes", 60);
        body.put("agreedPriceAgorot", 50000);
        body.put("description", "קעקוע");
        assertThat(rest.exchange("/appointments/" + appt, HttpMethod.PUT,
                new HttpEntity<>(body, headers(token())), JSON_OBJECT).getStatusCode())
                .as("put appointment").isEqualTo(HttpStatus.OK);
        return appt;
    }

    private UUID tattooOfAppointment(UUID appt) {
        return jdbc.queryForObject("select id from tattoo where appointment_id = ?", UUID.class, appt);
    }

    /** Re-saves the appointment unchanged (version 0) → triggers the tattoo reconcile. */
    private void reSaveAppointment(UUID appt, UUID clientId) {
        Map<String, Object> body = new HashMap<>();
        body.put("clientId", clientId.toString());
        body.put("startAt", DAY_AGO.toString());
        body.put("durationMinutes", 60);
        body.put("agreedPriceAgorot", 50000);
        body.put("description", "קעקוע");
        body.put("version", 0);
        assertThat(rest.exchange("/appointments/" + appt, HttpMethod.PUT,
                new HttpEntity<>(body, headers(token())), JSON_OBJECT).getStatusCode())
                .as("re-save appointment").isEqualTo(HttpStatus.OK);
    }

    /** Records an attachment of the given kind (no bytes uploaded) and returns its id. */
    private UUID createAttachment(String kind) {
        UUID id = UUID.randomUUID();
        Map<String, Object> body = new HashMap<>();
        body.put("kind", kind);
        body.put("mimeType", "image/jpeg");
        body.put("sizeBytes", 1024);
        assertThat(rest.exchange("/attachments/" + id, HttpMethod.PUT,
                new HttpEntity<>(body, headers(token())), JSON_OBJECT).getStatusCode())
                .as("create attachment kind=%s", kind).isEqualTo(HttpStatus.OK);
        return id;
    }

    private ResponseEntity<Map<String, Object>> attachPhoto(UUID tattooId, UUID attachmentId) {
        return rest.exchange("/tattoos/" + tattooId + "/photo", HttpMethod.PUT,
                new HttpEntity<>(Map.of("attachmentId", attachmentId.toString()), headers(token())), JSON_OBJECT);
    }

    private ResponseEntity<Map<String, Object>> removePhoto(UUID tattooId) {
        return rest.exchange("/tattoos/" + tattooId + "/photo", HttpMethod.DELETE,
                new HttpEntity<>(headers(token())), JSON_OBJECT);
    }

    private ResponseEntity<Map<String, Object>> getTattoo(UUID id) {
        return rest.exchange("/tattoos/" + id, HttpMethod.GET, new HttpEntity<>(headers(token())), JSON_OBJECT);
    }

    private boolean attachmentDeleted(UUID id) {
        return Boolean.TRUE.equals(jdbc.queryForObject(
                "select deleted_at is not null from attachment where id = ?", Boolean.class, id));
    }

    private static long version(Map<String, Object> record) {
        return ((Number) record.get("version")).longValue();
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> fields(ResponseEntity<Map<String, Object>> res) {
        Map<String, Object> error = (Map<String, Object>) res.getBody().get("error");
        assertThat(error).containsEntry("code", "validation_failed");
        return (Map<String, Object>) ((Map<String, Object>) error.get("details")).get("fields");
    }

    private static String code(ResponseEntity<Map<String, Object>> res) {
        @SuppressWarnings("unchecked")
        Map<String, Object> error = (Map<String, Object>) res.getBody().get("error");
        return (String) error.get("code");
    }

    // ---- AC1: attach to manual and appointment-linked tattoos ----------------------------------

    @Test
    void attachingToAManualTattooSetsThePhotoAndReturnsTheView() {
        UUID client = createClient("נועה");
        UUID tattoo = createManualTattoo(client, "ורד");
        UUID photo = createAttachment("tattoo_photo");

        ResponseEntity<Map<String, Object>> res = attachPhoto(tattoo, photo);

        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(res.getBody()).containsEntry("id", tattoo.toString())
                .containsEntry("photoAttachmentId", photo.toString())
                .containsEntry("done", true);
    }

    @Test
    void attachingToAnAppointmentLinkedTattooSucceeds() {
        UUID client = createClient("גל");
        UUID appt = createAppointmentTattoo(client);
        UUID tattoo = tattooOfAppointment(appt);
        UUID photo = createAttachment("tattoo_photo");

        ResponseEntity<Map<String, Object>> res = attachPhoto(tattoo, photo);

        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(res.getBody()).containsEntry("photoAttachmentId", photo.toString());
    }

    @Test
    void attachingToAnUnknownOrSoftDeletedTattooIs404() {
        UUID client = createClient("ליה");
        UUID photo = createAttachment("tattoo_photo");

        assertThat(attachPhoto(UUID.randomUUID(), photo).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);

        UUID tattoo = createManualTattoo(client, "אריה");
        jdbc.update("update tattoo set deleted_at = now() where id = ?", tattoo);
        assertThat(attachPhoto(tattoo, photo).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
    }

    // ---- AC2: attachment must be a live tattoo_photo -------------------------------------------

    @Test
    void attachingAnUnknownOrSoftDeletedAttachmentIs404() {
        UUID client = createClient("נטע");
        UUID tattoo = createManualTattoo(client, "דג");

        assertThat(attachPhoto(tattoo, UUID.randomUUID()).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);

        UUID photo = createAttachment("tattoo_photo");
        jdbc.update("update attachment set deleted_at = now() where id = ?", photo);
        assertThat(attachPhoto(tattoo, photo).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
    }

    @Test
    void attachingAnAttachmentOfTheWrongKindIs400ValidationFailed() {
        UUID client = createClient("אורי");
        UUID tattoo = createManualTattoo(client, "עוגן");
        UUID sketch = createAttachment("sketch");

        ResponseEntity<Map<String, Object>> res = attachPhoto(tattoo, sketch);

        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(fields(res)).containsKey("attachmentId");
    }

    // ---- AC3: replace swaps; same attachment is idempotent -------------------------------------

    @Test
    void replacingThePhotoSwapsItAndSoftDeletesTheOldAttachment() {
        UUID client = createClient("מיכל");
        UUID tattoo = createManualTattoo(client, "פרפר");
        UUID first = createAttachment("tattoo_photo");
        UUID second = createAttachment("tattoo_photo");

        assertThat(attachPhoto(tattoo, first).getStatusCode()).isEqualTo(HttpStatus.OK);
        ResponseEntity<Map<String, Object>> res = attachPhoto(tattoo, second);

        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(res.getBody()).containsEntry("photoAttachmentId", second.toString());
        assertThat(attachmentDeleted(first)).as("old attachment soft-deleted").isTrue();
        assertThat(attachmentDeleted(second)).as("new attachment live").isFalse();
    }

    @Test
    void attachingTheSameAttachmentAgainIsANoOp() {
        UUID client = createClient("שירה");
        UUID tattoo = createManualTattoo(client, "נמר");
        UUID photo = createAttachment("tattoo_photo");

        long v1 = version(attachPhoto(tattoo, photo).getBody());
        ResponseEntity<Map<String, Object>> retry = attachPhoto(tattoo, photo);

        assertThat(retry.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(version(retry.getBody())).as("no version bump on identical re-attach").isEqualTo(v1);
        assertThat(attachmentDeleted(photo)).isFalse();
    }

    // ---- AC4: an attachment backs at most one tattoo -------------------------------------------

    @Test
    void attachingAnAttachmentAlreadyUsedByAnotherTattooIs409Conflict() {
        UUID client = createClient("יעל");
        UUID tattoo1 = createManualTattoo(client, "נחש");
        UUID tattoo2 = createManualTattoo(client, "עץ");
        UUID photo = createAttachment("tattoo_photo");
        assertThat(attachPhoto(tattoo1, photo).getStatusCode()).isEqualTo(HttpStatus.OK);

        ResponseEntity<Map<String, Object>> res = attachPhoto(tattoo2, photo);

        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(code(res)).isEqualTo("conflict");
        assertThat(getTattoo(tattoo2).getBody().get("photoAttachmentId")).as("tattoo2 unchanged").isNull();
    }

    // ---- AC5: remove clears + soft-deletes, idempotent -----------------------------------------

    @Test
    void removingThePhotoClearsItAndSoftDeletesTheAttachment() {
        UUID client = createClient("טל");
        UUID tattoo = createManualTattoo(client, "חץ");
        UUID photo = createAttachment("tattoo_photo");
        assertThat(attachPhoto(tattoo, photo).getStatusCode()).isEqualTo(HttpStatus.OK);

        assertThat(removePhoto(tattoo).getStatusCode()).isEqualTo(HttpStatus.NO_CONTENT);
        assertThat(getTattoo(tattoo).getBody().get("photoAttachmentId")).isNull();
        assertThat(attachmentDeleted(photo)).isTrue();
    }

    @Test
    void removingIsIdempotentAndRequiresALiveTattoo() {
        UUID client = createClient("עידו");
        UUID tattoo = createManualTattoo(client, "עיגול");

        assertThat(removePhoto(tattoo).getStatusCode()).as("no photo → still 204").isEqualTo(HttpStatus.NO_CONTENT);
        assertThat(removePhoto(tattoo).getStatusCode()).as("repeat").isEqualTo(HttpStatus.NO_CONTENT);
        assertThat(removePhoto(UUID.randomUUID()).getStatusCode()).as("unknown tattoo").isEqualTo(HttpStatus.NOT_FOUND);
    }

    // ---- AC6: delete cascades to the photo attachment ------------------------------------------

    @Test
    void deletingATattooSoftDeletesItsPhotoAttachment() {
        UUID client = createClient("רון");
        UUID tattoo = createManualTattoo(client, "כוכב");
        UUID photo = createAttachment("tattoo_photo");
        assertThat(attachPhoto(tattoo, photo).getStatusCode()).isEqualTo(HttpStatus.OK);

        assertThat(rest.exchange("/tattoos/" + tattoo, HttpMethod.DELETE,
                new HttpEntity<>(headers(token())), JSON_OBJECT).getStatusCode()).isEqualTo(HttpStatus.NO_CONTENT);

        assertThat(attachmentDeleted(photo)).as("photo cascaded").isTrue();
    }

    @Test
    void deletingAnAppointmentSoftDeletesItsTattoosPhotoAttachment() {
        UUID client = createClient("מאיה");
        UUID appt = createAppointmentTattoo(client);
        UUID tattoo = tattooOfAppointment(appt);
        UUID photo = createAttachment("tattoo_photo");
        assertThat(attachPhoto(tattoo, photo).getStatusCode()).isEqualTo(HttpStatus.OK);

        assertThat(rest.exchange("/appointments/" + appt, HttpMethod.DELETE,
                new HttpEntity<>(headers(token())), JSON_OBJECT).getStatusCode()).isEqualTo(HttpStatus.NO_CONTENT);

        assertThat(attachmentDeleted(photo)).as("photo cascaded via appointment delete").isTrue();
    }

    // ---- AC7: a photo survives an appointment re-save ------------------------------------------

    @Test
    void aPhotoSurvivesReSavingItsAppointment() {
        UUID client = createClient("תמר");
        UUID appt = createAppointmentTattoo(client);
        UUID tattoo = tattooOfAppointment(appt);
        UUID photo = createAttachment("tattoo_photo");
        assertThat(attachPhoto(tattoo, photo).getStatusCode()).isEqualTo(HttpStatus.OK);

        reSaveAppointment(appt, client);

        assertThat(getTattoo(tattoo).getBody()).containsEntry("photoAttachmentId", photo.toString());
        assertThat(attachmentDeleted(photo)).isFalse();
    }

    // ---- AC8: auth -----------------------------------------------------------------------------

    @Test
    void thePhotoEndpointsRequireTheOwnerToken() {
        HttpEntity<Object> anonymous = new HttpEntity<>(headers(null));
        UUID id = UUID.randomUUID();

        ResponseEntity<Map<String, Object>> put = rest.exchange("/tattoos/" + id + "/photo", HttpMethod.PUT,
                new HttpEntity<>(Map.of("attachmentId", UUID.randomUUID().toString()), headers(null)), JSON_OBJECT);
        assertThat(put.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
        assertThat(rest.exchange("/tattoos/" + id + "/photo", HttpMethod.DELETE, anonymous, Object.class)
                .getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
    }
}
