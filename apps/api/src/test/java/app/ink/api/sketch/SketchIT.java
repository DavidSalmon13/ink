// covers sketch-api AC2–AC8 (versioned PUT, reserved↔client validation at both layers, computed `done` status,
// status/q list filtering, idempotent soft delete, auth)
package app.ink.api.sketch;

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
import org.springframework.web.util.UriComponentsBuilder;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

/**
 * Sketches: {@code PUT /sketches/{id}} create-or-update under the versioned-write rules; the reserved↔client
 * rule enforced in the service (and by a DB check constraint); {@code GET /sketches/{id}} with the computed
 * effective status; {@code GET /sketches?status=&q=} listing/searching live sketches; the idempotent soft
 * {@code DELETE}; and auth. Tests share one database, so each uses fresh UUIDs and asserts on its own ids only.
 *
 * <p>A sketch is {@code done} when a live completed tattoo references it. The {@code PUT /tattoos} API does not
 * take a {@code sketchId} (manual tattoos leave it null), so the link is set directly with JDBC, exactly as
 * {@code TattooIT} edits owned-by-a-later-slice fields.
 */
@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {
                "app.auth.owner-email=" + SketchIT.EMAIL,
                "app.auth.owner-password-hash=" + SketchIT.PASSWORD_HASH,
        })
@Testcontainers
class SketchIT {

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

    private ResponseEntity<Map<String, Object>> put(UUID id, Map<String, Object> body) {
        return rest.exchange("/sketches/" + id, HttpMethod.PUT,
                new HttpEntity<>(body, headers(token())), JSON_OBJECT);
    }

    private ResponseEntity<Map<String, Object>> get(UUID id) {
        return rest.exchange("/sketches/" + id, HttpMethod.GET, new HttpEntity<>(headers(token())), JSON_OBJECT);
    }

    private ResponseEntity<Map<String, Object>> delete(UUID id) {
        return rest.exchange("/sketches/" + id, HttpMethod.DELETE, new HttpEntity<>(headers(token())), JSON_OBJECT);
    }

    @SuppressWarnings("unchecked")
    private List<Map<String, Object>> list(Map<String, String> params) {
        UriComponentsBuilder b = UriComponentsBuilder.fromPath("/sketches");
        params.forEach(b::queryParam);
        ResponseEntity<Object> res = rest.exchange(
                b.encode().build().toUri(), HttpMethod.GET, new HttpEntity<>(headers(token())), Object.class);
        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(res.getBody()).as("GET /sketches returns a JSON array").isInstanceOf(List.class);
        return (List<Map<String, Object>>) res.getBody();
    }

    private List<String> listIds(Map<String, String> params) {
        return list(params).stream().map(s -> (String) s.get("id")).toList();
    }

    private UUID createClient(String name) {
        UUID id = UUID.randomUUID();
        ResponseEntity<Map<String, Object>> res = rest.exchange("/clients/" + id, HttpMethod.PUT,
                new HttpEntity<>(Map.of("name", name), headers(token())), JSON_OBJECT);
        assertThat(res.getStatusCode()).as("create client %s", name).isEqualTo(HttpStatus.OK);
        return id;
    }

    /** A manual-tattoo body: a client, a description, and a completion date (no appointment/quote item). */
    private UUID createCompletedTattoo(UUID clientId, String description) {
        UUID id = UUID.randomUUID();
        Map<String, Object> m = new HashMap<>();
        m.put("clientId", clientId.toString());
        m.put("description", description);
        m.put("completedAt", DAY_AGO.toString());
        assertThat(rest.exchange("/tattoos/" + id, HttpMethod.PUT,
                new HttpEntity<>(m, headers(token())), JSON_OBJECT).getStatusCode()).isEqualTo(HttpStatus.OK);
        return id;
    }

    private static Map<String, Object> available(String title) {
        Map<String, Object> m = new HashMap<>();
        m.put("title", title);
        m.put("status", "available");
        return m;
    }

    private static Map<String, Object> reserved(String title, UUID clientId) {
        Map<String, Object> m = new HashMap<>();
        m.put("title", title);
        m.put("status", "reserved");
        m.put("reservedForClientId", clientId.toString());
        return m;
    }

    private static long version(Map<String, Object> record) {
        return ((Number) record.get("version")).longValue();
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> error(ResponseEntity<Map<String, Object>> res) {
        assertThat(res.getBody()).containsKey("error");
        return (Map<String, Object>) res.getBody().get("error");
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> fields(ResponseEntity<Map<String, Object>> res) {
        Map<String, Object> error = error(res);
        assertThat(error).containsEntry("code", "validation_failed");
        return (Map<String, Object>) ((Map<String, Object>) error.get("details")).get("fields");
    }

    // ---- AC2: versioned-write rules ------------------------------------------------------------

    @Test
    void createReturnsTheSketchAtVersion0Available() {
        UUID id = UUID.randomUUID();

        ResponseEntity<Map<String, Object>> res = put(id, available("ורד עם גבעול"));

        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.OK);
        Map<String, Object> s = res.getBody();
        assertThat(s).containsEntry("id", id.toString()).containsEntry("title", "ורד עם גבעול")
                .containsEntry("status", "available");
        assertThat(s.get("reservedForClientId")).isNull();
        assertThat(version(s)).isZero();
    }

    @Test
    void identicalCreateRetryReturnsTheSameRecordWithoutADuplicate() {
        UUID id = UUID.randomUUID();
        assertThat(put(id, available("שרך")).getStatusCode()).isEqualTo(HttpStatus.OK);

        ResponseEntity<Map<String, Object>> retry = put(id, available("שרך"));

        assertThat(retry.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(version(retry.getBody())).isZero();
        assertThat(jdbc.queryForObject("select count(*) from sketch where id = ?", Integer.class, id)).isEqualTo(1);
    }

    @Test
    void updateWithTheCurrentVersionSavesAndBumpsIt() {
        UUID id = UUID.randomUUID();
        assertThat(put(id, available("פרפר")).getStatusCode()).isEqualTo(HttpStatus.OK);

        Map<String, Object> edit = available("פרפר כחול");
        edit.put("tags", "חרקים");
        edit.put("version", 0);
        ResponseEntity<Map<String, Object>> res = put(id, edit);

        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(version(res.getBody())).isEqualTo(1);
        assertThat(get(id).getBody()).containsEntry("title", "פרפר כחול").containsEntry("tags", "חרקים");
    }

    @Test
    @SuppressWarnings("unchecked")
    void aStaleVersionIs409WithTheCurrentRecord() {
        UUID id = UUID.randomUUID();
        assertThat(put(id, available("עוגן")).getStatusCode()).isEqualTo(HttpStatus.OK);
        Map<String, Object> first = available("עוגן ישן");
        first.put("version", 0);
        assertThat(put(id, first).getStatusCode()).isEqualTo(HttpStatus.OK);

        Map<String, Object> stale = available("עוגן חדש");
        stale.put("version", 0); // still thinks it is on version 0
        ResponseEntity<Map<String, Object>> res = put(id, stale);

        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        Map<String, Object> error = error(res);
        assertThat(error).containsEntry("code", "version_conflict");
        Map<String, Object> current =
                (Map<String, Object>) ((Map<String, Object>) error.get("details")).get("current");
        assertThat(current).containsEntry("title", "עוגן ישן");
    }

    @Test
    void puttingToASoftDeletedSketchIs404() {
        UUID id = UUID.randomUUID();
        assertThat(put(id, available("עץ")).getStatusCode()).isEqualTo(HttpStatus.OK);
        jdbc.update("update sketch set deleted_at = now() where id = ?", id);

        Map<String, Object> edit = available("עץ");
        edit.put("version", 0);
        assertThat(put(id, edit).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
    }

    @Test
    void aBlankTitleOrDoneStatusIsValidationFailed() {
        Map<String, Object> blank = available("");
        assertThat(fields(put(UUID.randomUUID(), blank))).containsKey("title");

        Map<String, Object> done = available("נחש");
        done.put("status", "done"); // computed, never set
        assertThat(fields(put(UUID.randomUUID(), done))).containsKey("status");
    }

    // ---- AC3: reserved ↔ client (both layers) --------------------------------------------------

    @Test
    void reservingNeedsAClientAndAClientNeedsReserved() {
        Map<String, Object> reservedNoClient = available("ירח");
        reservedNoClient.put("status", "reserved"); // no reservedForClientId
        assertThat(fields(put(UUID.randomUUID(), reservedNoClient))).containsKey("reservedForClientId");

        UUID client = createClient("דנה פ.");
        Map<String, Object> clientButAvailable = available("כוכב");
        clientButAvailable.put("reservedForClientId", client.toString()); // status still available
        assertThat(fields(put(UUID.randomUUID(), clientButAvailable))).containsKey("reservedForClientId");
    }

    @Test
    void reservingForAnUnknownClientIsValidationFailed() {
        Map<String, Object> res = reserved("עין", UUID.randomUUID());
        assertThat(fields(put(UUID.randomUUID(), res))).containsKey("reservedForClientId");
    }

    @Test
    void aReservedSketchRecordsAndReturnsItsClient() {
        UUID client = createClient("ליה מ.");
        UUID id = UUID.randomUUID();

        ResponseEntity<Map<String, Object>> res = put(id, reserved("סנונית", client));

        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(res.getBody()).containsEntry("status", "reserved")
                .containsEntry("reservedForClientId", client.toString());
    }

    // ---- AC4: computed `done` status + GET -----------------------------------------------------

    @Test
    void statusBecomesDoneWhenACompletedTattooReferencesTheSketch() {
        UUID id = UUID.randomUUID();
        assertThat(put(id, available("דובדבנים")).getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(get(id).getBody()).containsEntry("status", "available");

        UUID client = createClient("נועה ב.");
        UUID tattoo = createCompletedTattoo(client, "דובדבנים");
        jdbc.update("update tattoo set sketch_id = ? where id = ?", id, tattoo);

        assertThat(get(id).getBody()).as("a completed tattoo makes the sketch done").containsEntry("status", "done");
    }

    @Test
    void doneOverridesAStoredReservedStatus() {
        UUID client = createClient("תמר");
        UUID id = UUID.randomUUID();
        assertThat(put(id, reserved("עלה", client)).getStatusCode()).isEqualTo(HttpStatus.OK);

        UUID tattoo = createCompletedTattoo(client, "עלה");
        jdbc.update("update tattoo set sketch_id = ? where id = ?", id, tattoo);

        assertThat(get(id).getBody()).containsEntry("status", "done");
    }

    @Test
    void getUnknownOrSoftDeletedIs404() {
        UUID id = UUID.randomUUID();
        assertThat(put(id, available("שמש")).getStatusCode()).isEqualTo(HttpStatus.OK);

        assertThat(get(UUID.randomUUID()).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        jdbc.update("update sketch set deleted_at = now() where id = ?", id);
        assertThat(get(id).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
    }

    // ---- AC5: list filtering + search ----------------------------------------------------------

    @Test
    void listFiltersByEffectiveStatusAndSearchesTitleAndTags() {
        String tag = "it-" + UUID.randomUUID();
        UUID client = createClient("גל");

        UUID avail = UUID.randomUUID();
        Map<String, Object> a = available("ורד " + tag);
        a.put("tags", tag);
        put(avail, a);

        UUID res = UUID.randomUUID();
        Map<String, Object> r = reserved("אריה " + tag, client);
        r.put("tags", tag);
        put(res, r);

        UUID doneSketch = UUID.randomUUID();
        Map<String, Object> d = available("נמר " + tag);
        d.put("tags", tag);
        put(doneSketch, d);
        UUID tattoo = createCompletedTattoo(client, "נמר");
        jdbc.update("update tattoo set sketch_id = ? where id = ?", doneSketch, tattoo);

        // q narrows to this test's three sketches (shared DB); status filters by effective status.
        assertThat(listIds(Map.of("q", tag)))
                .contains(avail.toString(), res.toString(), doneSketch.toString());
        assertThat(listIds(Map.of("q", tag, "status", "available")))
                .containsExactly(avail.toString());
        assertThat(listIds(Map.of("q", tag, "status", "reserved")))
                .containsExactly(res.toString());
        assertThat(listIds(Map.of("q", tag, "status", "done")))
                .containsExactly(doneSketch.toString());
    }

    @Test
    void listIsNewestFirstAndExcludesSoftDeleted() {
        String tag = "order-" + UUID.randomUUID();
        UUID older = UUID.randomUUID();
        Map<String, Object> o = available("ישן");
        o.put("tags", tag);
        put(older, o);
        UUID newer = UUID.randomUUID();
        Map<String, Object> n = available("חדש");
        n.put("tags", tag);
        put(newer, n);
        // make `older` genuinely older than `newer` regardless of insert timing
        jdbc.update("update sketch set created_at = now() - interval '1 hour' where id = ?", older);

        assertThat(listIds(Map.of("q", tag))).containsExactly(newer.toString(), older.toString());

        delete(newer);
        assertThat(listIds(Map.of("q", tag))).containsExactly(older.toString());
    }

    // ---- AC6: soft delete ----------------------------------------------------------------------

    @Test
    void deleteIsSoftAndIdempotent() {
        UUID id = UUID.randomUUID();
        put(id, available("חץ"));

        assertThat(delete(id).getStatusCode()).isEqualTo(HttpStatus.NO_CONTENT);
        assertThat(jdbc.queryForObject(
                "select deleted_at is not null from sketch where id = ?", Boolean.class, id)).isTrue();
        assertThat(get(id).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);

        assertThat(delete(id).getStatusCode()).as("repeat").isEqualTo(HttpStatus.NO_CONTENT);
        assertThat(delete(UUID.randomUUID()).getStatusCode()).as("unknown").isEqualTo(HttpStatus.NO_CONTENT);
    }

    // ---- AC8: auth -----------------------------------------------------------------------------

    @Test
    void everySketchEndpointRequiresTheOwnerToken() {
        HttpEntity<Object> anonymous = new HttpEntity<>(headers(null));
        UUID id = UUID.randomUUID();

        assertThat(rest.exchange("/sketches", HttpMethod.GET, anonymous, Object.class).getStatusCode())
                .isEqualTo(HttpStatus.UNAUTHORIZED);
        assertThat(rest.exchange("/sketches/" + id, HttpMethod.GET, anonymous, Object.class).getStatusCode())
                .isEqualTo(HttpStatus.UNAUTHORIZED);
        ResponseEntity<Map<String, Object>> putRes = rest.exchange("/sketches/" + id, HttpMethod.PUT,
                new HttpEntity<>(available("x"), headers(null)), JSON_OBJECT);
        assertThat(putRes.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
        assertThat(rest.exchange("/sketches/" + id, HttpMethod.DELETE, anonymous, Object.class).getStatusCode())
                .isEqualTo(HttpStatus.UNAUTHORIZED);
    }
}
