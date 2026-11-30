// covers appointment-api AC2–AC7 (versioned PUT, read, list-by-client/range, computed `passed`, soft delete)
package app.ink.api.appointment;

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
 * Appointments: {@code PUT /appointments/{id}} create-or-update under the versioned-write rules,
 * {@code GET /appointments/{id}} with the computed {@code passed} flag, {@code GET /appointments} by
 * {@code clientId} or by a {@code from}/{@code to} range, and the idempotent soft {@code DELETE}. Tests share
 * one database, so each creates its own client (and, where needed, quote) with fresh UUIDs and asserts on
 * those ids only.
 *
 * <p>{@code passed} is {@code status == 'scheduled' AND startAt + durationMinutes < now} — an absolute-instant
 * comparison, so it is independent of the viewer's zone. Asia/Jerusalem governs month bucketing (deferred to
 * My Data), not this check; the tests use hour/day offsets so they never straddle a real wall-clock boundary.
 */
@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {
                "app.auth.owner-email=" + AppointmentIT.EMAIL,
                "app.auth.owner-password-hash=" + AppointmentIT.PASSWORD_HASH,
        })
@Testcontainers
class AppointmentIT {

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
        return rest.exchange("/appointments/" + id, HttpMethod.PUT,
                new HttpEntity<>(body, headers(token())), JSON_OBJECT);
    }

    private ResponseEntity<Map<String, Object>> get(UUID id) {
        return rest.exchange("/appointments/" + id, HttpMethod.GET,
                new HttpEntity<>(headers(token())), JSON_OBJECT);
    }

    private ResponseEntity<Map<String, Object>> delete(UUID id) {
        return rest.exchange("/appointments/" + id, HttpMethod.DELETE,
                new HttpEntity<>(headers(token())), JSON_OBJECT);
    }

    @SuppressWarnings("unchecked")
    private List<String> listIds(UriComponentsBuilder uri) {
        ResponseEntity<Object> res = rest.exchange(uri.encode().build().toUri(), HttpMethod.GET,
                new HttpEntity<>(headers(token())), Object.class);
        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(res.getBody()).as("GET /appointments returns a JSON array").isInstanceOf(List.class);
        return ((List<Map<String, Object>>) res.getBody()).stream().map(a -> (String) a.get("id")).toList();
    }

    private List<String> listByClient(UUID clientId) {
        return listIds(UriComponentsBuilder.fromPath("/appointments").queryParam("clientId", clientId));
    }

    private List<String> listByRange(Instant from, Instant to) {
        return listIds(UriComponentsBuilder.fromPath("/appointments")
                .queryParam("from", from.toString()).queryParam("to", to.toString()));
    }

    /** Creates a client via the clients API and returns its id. */
    private UUID createClient(String name) {
        UUID id = UUID.randomUUID();
        ResponseEntity<Map<String, Object>> res = rest.exchange("/clients/" + id, HttpMethod.PUT,
                new HttpEntity<>(Map.of("name", name), headers(token())), JSON_OBJECT);
        assertThat(res.getStatusCode()).as("create client %s", name).isEqualTo(HttpStatus.OK);
        return id;
    }

    /** Creates a minimal live quote for {@code clientId} via the quotes API and returns its id. */
    private UUID createQuote(UUID clientId) {
        UUID id = UUID.randomUUID();
        Map<String, Object> item = new HashMap<>();
        item.put("id", UUID.randomUUID().toString());
        item.put("position", 0);
        item.put("description", "פרח");
        item.put("size", "M");
        item.put("detailLevel", "medium");
        item.put("shading", "none");
        item.put("bodyPlacement", "forearm");
        item.put("designSource", "artist_sketch");
        Map<String, Object> body = new HashMap<>();
        body.put("clientId", clientId.toString());
        body.put("title", "הצעה");
        body.put("discountType", "none");
        body.put("discountValue", 0);
        body.put("extraNeedles", 0);
        body.put("items", List.of(item));
        ResponseEntity<Map<String, Object>> res = rest.exchange("/quotes/" + id, HttpMethod.PUT,
                new HttpEntity<>(body, headers(token())), JSON_OBJECT);
        assertThat(res.getStatusCode()).as("create quote").isEqualTo(HttpStatus.OK);
        return id;
    }

    /** A minimal valid appointment body for {@code clientId} starting at {@code startAt} for {@code minutes}. */
    private static Map<String, Object> appointment(UUID clientId, Instant startAt, int minutes) {
        Map<String, Object> m = new HashMap<>();
        m.put("clientId", clientId.toString());
        m.put("startAt", startAt.toString());
        m.put("durationMinutes", minutes);
        m.put("agreedPriceAgorot", 50000);
        m.put("description", "פגישה");
        return m;
    }

    private UUID createAppointment(Map<String, Object> body) {
        UUID id = UUID.randomUUID();
        assertThat(put(id, body).getStatusCode()).as("create appointment").isEqualTo(HttpStatus.OK);
        return id;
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

    private static final Instant DAY_AGO = Instant.now().minus(1, ChronoUnit.DAYS);
    private static final Instant DAY_AHEAD = Instant.now().plus(1, ChronoUnit.DAYS);

    // ---- AC2: create + versioned-write rules ---------------------------------------------------

    @Test
    void createReturnsTheAppointmentAtVersion0WithScheduledStatus() {
        UUID client = createClient("נועה ברק");
        UUID id = UUID.randomUUID();

        ResponseEntity<Map<String, Object>> res = put(id, appointment(client, DAY_AHEAD, 90));

        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.OK);
        Map<String, Object> a = res.getBody();
        assertThat(a).containsEntry("id", id.toString()).containsEntry("clientId", client.toString())
                .containsEntry("description", "פגישה").containsEntry("status", "scheduled")
                .containsEntry("durationMinutes", 90).containsEntry("agreedPriceAgorot", 50000);
        assertThat(a.get("quoteId")).as("no quote linked").isNull();
        assertThat(version(a)).isZero();
    }

    @Test
    void aLiveQuoteCanBeLinkedAndANullQuoteIsAccepted() {
        UUID client = createClient("מאיה לוי");
        UUID quote = createQuote(client);

        Map<String, Object> body = appointment(client, DAY_AHEAD, 60);
        body.put("quoteId", quote.toString());
        assertThat(put(UUID.randomUUID(), body).getBody()).containsEntry("quoteId", quote.toString());

        // No quote at all is a valid walk-in booking.
        assertThat(put(UUID.randomUUID(), appointment(client, DAY_AHEAD, 60)).getStatusCode())
                .isEqualTo(HttpStatus.OK);
    }

    @Test
    void identicalCreateRetryReturnsTheSameRecordWithoutADuplicate() {
        UUID client = createClient("ליה מור");
        UUID id = UUID.randomUUID();
        Map<String, Object> body = appointment(client, DAY_AHEAD, 60);
        assertThat(put(id, body).getStatusCode()).isEqualTo(HttpStatus.OK);

        ResponseEntity<Map<String, Object>> retry = put(id, body);

        assertThat(retry.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(version(retry.getBody())).isZero();
        assertThat(jdbc.queryForObject("select count(*) from appointment where id = ?", Integer.class, id))
                .isEqualTo(1);
    }

    @Test
    void updateWithTheCurrentVersionSavesAndBumpsIt() {
        UUID client = createClient("נטע ברזילי");
        UUID id = createAppointment(appointment(client, DAY_AHEAD, 60));

        Map<String, Object> edit = appointment(client, DAY_AHEAD, 120);
        edit.put("description", "פגישה מעודכנת");
        edit.put("version", 0);
        ResponseEntity<Map<String, Object>> res = put(id, edit);

        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(version(res.getBody())).isEqualTo(1);
        assertThat(get(id).getBody()).containsEntry("description", "פגישה מעודכנת")
                .containsEntry("durationMinutes", 120);
    }

    @Test
    @SuppressWarnings("unchecked")
    void aStaleVersionIs409WithTheCurrentRecord() {
        UUID client = createClient("אורי");
        UUID id = createAppointment(appointment(client, DAY_AHEAD, 60));

        Map<String, Object> iPad = appointment(client, DAY_AHEAD, 60);
        iPad.put("description", "מהאייפד");
        iPad.put("version", 0);
        assertThat(put(id, iPad).getStatusCode()).isEqualTo(HttpStatus.OK);

        Map<String, Object> iPhone = appointment(client, DAY_AHEAD, 60);
        iPhone.put("description", "מהאייפון");
        iPhone.put("version", 0); // the iPhone still holds version 0
        ResponseEntity<Map<String, Object>> res = put(id, iPhone);

        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        Map<String, Object> error = error(res);
        assertThat(error).containsEntry("code", "version_conflict");
        Map<String, Object> current =
                (Map<String, Object>) ((Map<String, Object>) error.get("details")).get("current");
        assertThat(current).containsEntry("description", "מהאייפד");
        assertThat(version(current)).isEqualTo(1);
    }

    @Test
    void puttingToASoftDeletedAppointmentIs404() {
        UUID client = createClient("מיכל");
        UUID id = createAppointment(appointment(client, DAY_AHEAD, 60));
        jdbc.update("update appointment set deleted_at = now() where id = ?", id);

        Map<String, Object> edit = appointment(client, DAY_AHEAD, 60);
        edit.put("version", 0);

        assertThat(put(id, edit).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
    }

    // ---- AC2: validation -----------------------------------------------------------------------

    @Test
    void aMissingClientIsValidationFailed() {
        Map<String, Object> body = appointment(UUID.randomUUID(), DAY_AHEAD, 60);
        body.remove("clientId");

        ResponseEntity<Map<String, Object>> res = put(UUID.randomUUID(), body);

        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(fields(res)).containsKey("clientId");
    }

    @Test
    void aNonPositiveDurationOrBlankDescriptionIsValidationFailed() {
        UUID client = createClient("שירה");

        Map<String, Object> zeroDuration = appointment(client, DAY_AHEAD, 0);
        assertThat(fields(put(UUID.randomUUID(), zeroDuration))).containsKey("durationMinutes");

        Map<String, Object> blank = appointment(client, DAY_AHEAD, 60);
        blank.put("description", "");
        assertThat(fields(put(UUID.randomUUID(), blank))).containsKey("description");
    }

    @Test
    void anUnknownOrDeletedClientIs404() {
        ResponseEntity<Map<String, Object>> unknown =
                put(UUID.randomUUID(), appointment(UUID.randomUUID(), DAY_AHEAD, 60));
        assertThat(unknown.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(error(unknown)).containsEntry("code", "not_found");

        UUID client = createClient("דור");
        jdbc.update("update client set deleted_at = now() where id = ?", client);
        assertThat(put(UUID.randomUUID(), appointment(client, DAY_AHEAD, 60)).getStatusCode())
                .isEqualTo(HttpStatus.NOT_FOUND);
    }

    @Test
    void anUnknownOrDeletedQuoteIs404() {
        UUID client = createClient("אבי");
        Map<String, Object> body = appointment(client, DAY_AHEAD, 60);
        body.put("quoteId", UUID.randomUUID().toString());
        assertThat(put(UUID.randomUUID(), body).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);

        UUID quote = createQuote(client);
        jdbc.update("update quote set deleted_at = now() where id = ?", quote);
        Map<String, Object> dead = appointment(client, DAY_AHEAD, 60);
        dead.put("quoteId", quote.toString());
        assertThat(put(UUID.randomUUID(), dead).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
    }

    // ---- AC3 + AC6: computed `passed` and status ----------------------------------------------

    @Test
    void passedIsFalseForAFutureAppointmentAndTrueForAFinishedOne() {
        UUID client = createClient("גל");

        UUID future = createAppointment(appointment(client, DAY_AHEAD, 60));
        assertThat(get(future).getBody()).containsEntry("passed", false);

        UUID finished = createAppointment(appointment(client, DAY_AGO, 60));
        assertThat(get(finished).getBody()).containsEntry("passed", true);
    }

    @Test
    void anAppointmentThatHasStartedButNotEndedHasNotPassed() {
        UUID client = createClient("רותם");
        // Started 10 minutes ago, runs 60 → ends 50 minutes from now, so it has not passed yet.
        Instant startedRecently = Instant.now().minus(10, ChronoUnit.MINUTES);
        UUID id = createAppointment(appointment(client, startedRecently, 60));

        assertThat(get(id).getBody()).containsEntry("passed", false);
    }

    @Test
    void statusDefaultsToScheduledAndACancelledAppointmentNeverPasses() {
        UUID client = createClient("יסמין");

        // A finished-by-time appointment is passed while scheduled...
        UUID id = createAppointment(appointment(client, DAY_AGO, 60));
        assertThat(get(id).getBody()).containsEntry("status", "scheduled").containsEntry("passed", true);

        // ...but cancelling it (via PUT) makes passed false even though its time is in the past.
        Map<String, Object> cancel = appointment(client, DAY_AGO, 60);
        cancel.put("status", "cancelled");
        cancel.put("version", 0);
        assertThat(put(id, cancel).getBody()).containsEntry("status", "cancelled").containsEntry("passed", false);
    }

    @Test
    void getUnknownOrSoftDeletedIs404() {
        UUID client = createClient("שקד");
        UUID id = createAppointment(appointment(client, DAY_AHEAD, 60));

        assertThat(get(UUID.randomUUID()).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        jdbc.update("update appointment set deleted_at = now() where id = ?", id);
        assertThat(get(id).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
    }

    // ---- AC4: list by client + by range -------------------------------------------------------

    @Test
    void listByClientReturnsOnlyThatClientsLiveAppointmentsOrderedByStartAt() {
        UUID client = createClient("גלית ורד");
        UUID other = createClient("אחר");
        Instant base = Instant.now().plus(2, ChronoUnit.DAYS);
        UUID earliest = createAppointment(appointment(client, base, 60));
        UUID middle = createAppointment(appointment(client, base.plus(1, ChronoUnit.HOURS), 60));
        UUID latest = createAppointment(appointment(client, base.plus(2, ChronoUnit.HOURS), 60));
        UUID elsewhere = createAppointment(appointment(other, base, 60));

        List<String> ids = listByClient(client);

        assertThat(ids).containsExactly(earliest.toString(), middle.toString(), latest.toString());
        assertThat(ids).doesNotContain(elsewhere.toString());
    }

    @Test
    void listByRangeReturnsOnlyAppointmentsWhoseStartIsInTheHalfOpenRange() {
        UUID client = createClient("ענבר");
        Instant from = Instant.now().plus(10, ChronoUnit.DAYS);
        Instant to = from.plus(2, ChronoUnit.DAYS);
        UUID inside = createAppointment(appointment(client, from.plus(1, ChronoUnit.DAYS), 60));
        UUID atFrom = createAppointment(appointment(client, from, 60)); // inclusive lower bound
        UUID atTo = createAppointment(appointment(client, to, 60)); // exclusive upper bound → excluded
        UUID before = createAppointment(appointment(client, from.minus(1, ChronoUnit.HOURS), 60));

        List<String> ids = listByRange(from, to);

        assertThat(ids).contains(inside.toString(), atFrom.toString());
        assertThat(ids).doesNotContain(atTo.toString(), before.toString());
    }

    @Test
    void listsExcludeSoftDeletedAppointments() {
        UUID client = createClient("תמר");
        UUID kept = createAppointment(appointment(client, DAY_AHEAD, 60));
        UUID gone = createAppointment(appointment(client, DAY_AHEAD, 60));
        jdbc.update("update appointment set deleted_at = now() where id = ?", gone);

        assertThat(listByClient(client)).contains(kept.toString()).doesNotContain(gone.toString());
    }

    // ---- AC5: soft delete ----------------------------------------------------------------------

    @Test
    void deleteIsSoftAndIdempotent() {
        UUID client = createClient("טל");
        UUID id = createAppointment(appointment(client, DAY_AHEAD, 60));

        assertThat(delete(id).getStatusCode()).isEqualTo(HttpStatus.NO_CONTENT);
        assertThat(jdbc.queryForObject(
                "select deleted_at is not null from appointment where id = ?", Boolean.class, id))
                .as("the row stays, marked deleted").isTrue();
        assertThat(get(id).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(listByClient(client)).doesNotContain(id.toString());

        assertThat(delete(id).getStatusCode()).as("repeat").isEqualTo(HttpStatus.NO_CONTENT);
        assertThat(delete(UUID.randomUUID()).getStatusCode()).as("unknown").isEqualTo(HttpStatus.NO_CONTENT);
    }

    // ---- AC7: auth -----------------------------------------------------------------------------

    @Test
    void everyAppointmentEndpointRequiresTheOwnerToken() {
        HttpEntity<Object> anonymous = new HttpEntity<>(headers(null));
        UUID id = UUID.randomUUID();

        assertThat(rest.exchange("/appointments?clientId=" + UUID.randomUUID(), HttpMethod.GET, anonymous,
                Object.class).getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
        assertThat(rest.exchange("/appointments/" + id, HttpMethod.GET, anonymous, Object.class).getStatusCode())
                .isEqualTo(HttpStatus.UNAUTHORIZED);
        ResponseEntity<Map<String, Object>> putRes = rest.exchange("/appointments/" + id, HttpMethod.PUT,
                new HttpEntity<>(appointment(UUID.randomUUID(), DAY_AHEAD, 60), headers(null)), JSON_OBJECT);
        assertThat(putRes.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
        assertThat(rest.exchange("/appointments/" + id, HttpMethod.DELETE, anonymous, Object.class)
                .getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
    }
}
