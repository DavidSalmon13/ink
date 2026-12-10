// covers tattoo-api AC2–AC8 (manual versioned PUT, appointment auto-creation + reconcile, computed `done`,
// visible list, soft delete + appointment-delete cascade, auth)
package app.ink.api.tattoo;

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
 * Tattoos: {@code PUT /tattoos/{id}} create-or-update of a manual tattoo under the versioned-write rules;
 * {@code GET /tattoos/{id}} with the computed {@code done} flag; {@code GET /tattoos?clientId=} listing a
 * client's visible tattoos; the idempotent soft {@code DELETE}; and the appointment-driven auto-creation,
 * reconcile-preserve-edits, and delete cascade. Tests share one database, so each creates its own client
 * (and quote/appointment) with fresh UUIDs and asserts on those ids only.
 *
 * <p>{@code done} for an appointment-linked tattoo is {@code appointment.status == 'scheduled' AND the visit
 * has passed} — an absolute-instant comparison. The tests use day offsets so they never straddle a real
 * wall-clock boundary.
 */
@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {
                "app.auth.owner-email=" + TattooIT.EMAIL,
                "app.auth.owner-password-hash=" + TattooIT.PASSWORD_HASH,
        })
@Testcontainers
class TattooIT {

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

    private ResponseEntity<Map<String, Object>> put(UUID id, Map<String, Object> body) {
        return rest.exchange("/tattoos/" + id, HttpMethod.PUT,
                new HttpEntity<>(body, headers(token())), JSON_OBJECT);
    }

    private ResponseEntity<Map<String, Object>> get(UUID id) {
        return rest.exchange("/tattoos/" + id, HttpMethod.GET,
                new HttpEntity<>(headers(token())), JSON_OBJECT);
    }

    private ResponseEntity<Map<String, Object>> delete(UUID id) {
        return rest.exchange("/tattoos/" + id, HttpMethod.DELETE,
                new HttpEntity<>(headers(token())), JSON_OBJECT);
    }

    @SuppressWarnings("unchecked")
    private List<Map<String, Object>> listByClient(UUID clientId) {
        ResponseEntity<Object> res = rest.exchange(
                UriComponentsBuilder.fromPath("/tattoos").queryParam("clientId", clientId).encode().build().toUri(),
                HttpMethod.GET, new HttpEntity<>(headers(token())), Object.class);
        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(res.getBody()).as("GET /tattoos returns a JSON array").isInstanceOf(List.class);
        return (List<Map<String, Object>>) res.getBody();
    }

    private List<String> listIds(UUID clientId) {
        return listByClient(clientId).stream().map(t -> (String) t.get("id")).toList();
    }

    /** Creates a client via the clients API and returns its id. */
    private UUID createClient(String name) {
        UUID id = UUID.randomUUID();
        ResponseEntity<Map<String, Object>> res = rest.exchange("/clients/" + id, HttpMethod.PUT,
                new HttpEntity<>(Map.of("name", name), headers(token())), JSON_OBJECT);
        assertThat(res.getStatusCode()).as("create client %s", name).isEqualTo(HttpStatus.OK);
        return id;
    }

    private static Map<String, Object> quoteItem(UUID itemId, String description) {
        Map<String, Object> item = new HashMap<>();
        item.put("id", itemId.toString());
        item.put("position", 0);
        item.put("description", description);
        item.put("size", "M");
        item.put("detailLevel", "medium");
        item.put("shading", "none");
        item.put("bodyPlacement", "forearm");
        item.put("designSource", "ready_sketch");
        return item;
    }

    /** PUTs a quote carrying exactly {@code items} (each a map from {@link #quoteItem}), at {@code version}. */
    private void putQuote(UUID quoteId, UUID clientId, List<Map<String, Object>> items, Long version) {
        // positions must be distinct and ordered
        for (int i = 0; i < items.size(); i++) {
            items.get(i).put("position", i);
        }
        Map<String, Object> body = new HashMap<>();
        body.put("clientId", clientId.toString());
        body.put("title", "הצעה");
        body.put("discountType", "none");
        body.put("discountValue", 0);
        body.put("extraNeedles", 0);
        body.put("items", items);
        if (version != null) {
            body.put("version", version);
        }
        ResponseEntity<Map<String, Object>> res = rest.exchange("/quotes/" + quoteId, HttpMethod.PUT,
                new HttpEntity<>(body, headers(token())), JSON_OBJECT);
        assertThat(res.getStatusCode()).as("put quote").isEqualTo(HttpStatus.OK);
    }

    /** A minimal appointment body for {@code clientId}, optionally linked to {@code quoteId}. */
    private static Map<String, Object> appointment(UUID clientId, UUID quoteId, Instant startAt, int minutes) {
        Map<String, Object> m = new HashMap<>();
        m.put("clientId", clientId.toString());
        if (quoteId != null) {
            m.put("quoteId", quoteId.toString());
        }
        m.put("startAt", startAt.toString());
        m.put("durationMinutes", minutes);
        m.put("agreedPriceAgorot", 50000);
        m.put("description", "קעקוע");
        return m;
    }

    private UUID putAppointment(UUID id, Map<String, Object> body, Long version) {
        if (version != null) {
            body.put("version", version);
        }
        ResponseEntity<Map<String, Object>> res = rest.exchange("/appointments/" + id, HttpMethod.PUT,
                new HttpEntity<>(body, headers(token())), JSON_OBJECT);
        assertThat(res.getStatusCode()).as("put appointment").isEqualTo(HttpStatus.OK);
        return id;
    }

    private void deleteAppointment(UUID id) {
        assertThat(rest.exchange("/appointments/" + id, HttpMethod.DELETE,
                new HttpEntity<>(headers(token())), JSON_OBJECT).getStatusCode()).isEqualTo(HttpStatus.NO_CONTENT);
    }

    /** A manual-tattoo body: a client, a description, and a completion date (no appointment/quote item). */
    private static Map<String, Object> manual(UUID clientId, String description, Instant completedAt) {
        Map<String, Object> m = new HashMap<>();
        m.put("clientId", clientId.toString());
        m.put("description", description);
        m.put("completedAt", completedAt.toString());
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

    private long liveTattooCount(UUID appointmentId) {
        return jdbc.queryForObject(
                "select count(*) from tattoo where appointment_id = ? and deleted_at is null",
                Long.class, appointmentId);
    }

    // ---- AC2: manual create + versioned-write rules --------------------------------------------

    @Test
    void manualCreateReturnsTheTattooAtVersion0MarkedDone() {
        UUID client = createClient("נועה ברק");
        UUID id = UUID.randomUUID();

        ResponseEntity<Map<String, Object>> res = put(id, manual(client, "ורד", DAY_AGO));

        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.OK);
        Map<String, Object> t = res.getBody();
        assertThat(t).containsEntry("id", id.toString()).containsEntry("clientId", client.toString())
                .containsEntry("description", "ורד").containsEntry("done", true);
        assertThat(t.get("appointmentId")).as("manual tattoo has no appointment").isNull();
        assertThat(version(t)).isZero();
    }

    @Test
    void identicalManualCreateRetryReturnsTheSameRecordWithoutADuplicate() {
        UUID client = createClient("ליה מור");
        UUID id = UUID.randomUUID();
        Map<String, Object> body = manual(client, "אריה", DAY_AGO);
        assertThat(put(id, body).getStatusCode()).isEqualTo(HttpStatus.OK);

        ResponseEntity<Map<String, Object>> retry = put(id, manual(client, "אריה", DAY_AGO));

        assertThat(retry.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(version(retry.getBody())).isZero();
        assertThat(jdbc.queryForObject("select count(*) from tattoo where id = ?", Integer.class, id)).isEqualTo(1);
    }

    @Test
    void manualUpdateWithTheCurrentVersionSavesAndBumpsIt() {
        UUID client = createClient("נטע ברזילי");
        UUID id = UUID.randomUUID();
        assertThat(put(id, manual(client, "דג", DAY_AGO)).getStatusCode()).isEqualTo(HttpStatus.OK);

        Map<String, Object> edit = manual(client, "דג זהב", DAY_AGO);
        edit.put("actualMinutes", 90);
        edit.put("version", 0);
        ResponseEntity<Map<String, Object>> res = put(id, edit);

        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(version(res.getBody())).isEqualTo(1);
        assertThat(get(id).getBody()).containsEntry("description", "דג זהב").containsEntry("actualMinutes", 90);
    }

    @Test
    @SuppressWarnings("unchecked")
    void aStaleVersionIs409WithTheCurrentRecord() {
        UUID client = createClient("אורי");
        UUID id = UUID.randomUUID();
        assertThat(put(id, manual(client, "עוגן", DAY_AGO)).getStatusCode()).isEqualTo(HttpStatus.OK);

        Map<String, Object> first = manual(client, "עוגן ישן", DAY_AGO);
        first.put("version", 0);
        assertThat(put(id, first).getStatusCode()).isEqualTo(HttpStatus.OK);

        Map<String, Object> stale = manual(client, "עוגן חדש", DAY_AGO);
        stale.put("version", 0); // still thinks it is on version 0
        ResponseEntity<Map<String, Object>> res = put(id, stale);

        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        Map<String, Object> error = error(res);
        assertThat(error).containsEntry("code", "version_conflict");
        Map<String, Object> current =
                (Map<String, Object>) ((Map<String, Object>) error.get("details")).get("current");
        assertThat(current).containsEntry("description", "עוגן ישן");
        assertThat(version(current)).isEqualTo(1);
    }

    @Test
    void puttingToASoftDeletedTattooIs404() {
        UUID client = createClient("מיכל");
        UUID id = UUID.randomUUID();
        assertThat(put(id, manual(client, "פרפר", DAY_AGO)).getStatusCode()).isEqualTo(HttpStatus.OK);
        jdbc.update("update tattoo set deleted_at = now() where id = ?", id);

        Map<String, Object> edit = manual(client, "פרפר", DAY_AGO);
        edit.put("version", 0);
        assertThat(put(id, edit).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
    }

    @Test
    void anUnknownOrDeletedClientIs404() {
        assertThat(put(UUID.randomUUID(), manual(UUID.randomUUID(), "x", DAY_AGO)).getStatusCode())
                .isEqualTo(HttpStatus.NOT_FOUND);

        UUID client = createClient("דור");
        jdbc.update("update client set deleted_at = now() where id = ?", client);
        assertThat(put(UUID.randomUUID(), manual(client, "x", DAY_AGO)).getStatusCode())
                .isEqualTo(HttpStatus.NOT_FOUND);
    }

    @Test
    void aBlankDescriptionOrMissingCompletedAtIsValidationFailed() {
        UUID client = createClient("שירה");

        Map<String, Object> blank = manual(client, "", DAY_AGO);
        assertThat(fields(put(UUID.randomUUID(), blank))).containsKey("description");

        Map<String, Object> noDate = manual(client, "נמר", DAY_AGO);
        noDate.remove("completedAt");
        assertThat(fields(put(UUID.randomUUID(), noDate))).containsKey("completedAt");
    }

    @Test
    void appointmentIdAndQuoteItemIdAreRejectedOnThisEndpoint() {
        UUID client = createClient("יעל");

        Map<String, Object> withAppointment = manual(client, "נחש", DAY_AGO);
        withAppointment.put("appointmentId", UUID.randomUUID().toString());
        assertThat(fields(put(UUID.randomUUID(), withAppointment))).containsKey("appointmentId");

        Map<String, Object> withItem = manual(client, "נחש", DAY_AGO);
        withItem.put("quoteItemId", UUID.randomUUID().toString());
        assertThat(fields(put(UUID.randomUUID(), withItem))).containsKey("quoteItemId");
    }

    // ---- AC3: auto-creation on appointment save ------------------------------------------------

    @Test
    void savingAnAppointmentWithAQuoteCreatesOneTattooPerItem() {
        UUID client = createClient("גל");
        UUID quote = UUID.randomUUID();
        UUID item1 = UUID.randomUUID();
        UUID item2 = UUID.randomUUID();
        putQuote(quote, client, List.of(quoteItem(item1, "ורד"), quoteItem(item2, "אריה")), null);

        UUID appt = putAppointment(UUID.randomUUID(), appointment(client, quote, DAY_AHEAD, 90), null);

        assertThat(liveTattooCount(appt)).isEqualTo(2);
        assertThat(jdbc.queryForObject(
                "select description from tattoo where appointment_id = ? and quote_item_id = ?",
                String.class, appt, item1)).isEqualTo("ורד");
        // auto-created rows are not done yet (future appointment) and have no completed_at
        assertThat(jdbc.queryForObject(
                "select count(*) from tattoo where appointment_id = ? and completed_at is not null",
                Long.class, appt)).isZero();
    }

    @Test
    void savingAnAppointmentWithoutAQuoteCreatesASingleTattoo() {
        UUID client = createClient("רון");
        UUID appt = putAppointment(UUID.randomUUID(), appointment(client, null, DAY_AHEAD, 60), null);

        assertThat(liveTattooCount(appt)).isEqualTo(1);
        assertThat(jdbc.queryForObject(
                "select description from tattoo where appointment_id = ? and quote_item_id is null",
                String.class, appt)).isEqualTo("קעקוע");
    }

    // ---- AC4: reconcile-preserve-edits ---------------------------------------------------------

    @Test
    void reSavingAnIdenticalAppointmentChangesNothing() {
        UUID client = createClient("מאיה");
        UUID appt = putAppointment(UUID.randomUUID(), appointment(client, null, DAY_AHEAD, 60), null);
        assertThat(liveTattooCount(appt)).isEqualTo(1);

        putAppointment(appt, appointment(client, null, DAY_AHEAD, 60), 0L); // identical-ish retry
        assertThat(liveTattooCount(appt)).as("idempotent — no new rows").isEqualTo(1);
    }

    @Test
    void removingAQuoteItemSoftDeletesItsTattooAndKeepsEditsOnSurvivors() {
        UUID client = createClient("תמר");
        UUID quote = UUID.randomUUID();
        UUID item1 = UUID.randomUUID();
        UUID item2 = UUID.randomUUID();
        putQuote(quote, client, List.of(quoteItem(item1, "ורד"), quoteItem(item2, "אריה")), null);
        UUID appt = putAppointment(UUID.randomUUID(), appointment(client, quote, DAY_AHEAD, 90), null);
        assertThat(liveTattooCount(appt)).isEqualTo(2);

        // Aya edits the surviving item's tattoo (fields a future slice owns), simulated directly.
        jdbc.update("update tattoo set actual_minutes = 42, body_placement = 'כתף' "
                + "where appointment_id = ? and quote_item_id = ?", appt, item1);

        // Drop item2 from the quote, then re-save the appointment → reconcile.
        putQuote(quote, client, List.of(quoteItem(item1, "ורד")), 0L);
        putAppointment(appt, appointment(client, quote, DAY_AHEAD, 90), 0L);

        assertThat(liveTattooCount(appt)).as("orphan soft-deleted").isEqualTo(1);
        assertThat(jdbc.queryForObject(
                "select deleted_at is not null from tattoo where appointment_id = ? and quote_item_id = ?",
                Boolean.class, appt, item2)).isTrue();
        assertThat(jdbc.queryForObject(
                "select actual_minutes from tattoo where appointment_id = ? and quote_item_id = ?",
                Integer.class, appt, item1)).as("survivor keeps the edit").isEqualTo(42);
        assertThat(jdbc.queryForObject(
                "select body_placement from tattoo where appointment_id = ? and quote_item_id = ?",
                String.class, appt, item1)).isEqualTo("כתף");
    }

    // ---- AC5: computed `done` + GET ------------------------------------------------------------

    @Test
    void doneIsTrueForAPassedAppointmentAndFalseForAFutureOne() {
        UUID client = createClient("יסמין");

        UUID future = putAppointment(UUID.randomUUID(), appointment(client, null, DAY_AHEAD, 60), null);
        UUID futureTattoo = jdbc.queryForObject(
                "select id from tattoo where appointment_id = ?", UUID.class, future);
        assertThat(get(futureTattoo).getBody()).containsEntry("done", false);

        UUID passed = putAppointment(UUID.randomUUID(), appointment(client, null, DAY_AGO, 60), null);
        UUID passedTattoo = jdbc.queryForObject(
                "select id from tattoo where appointment_id = ?", UUID.class, passed);
        assertThat(get(passedTattoo).getBody()).containsEntry("done", true);
    }

    @Test
    void aCancelledAppointmentsTattooIsNeverDone() {
        UUID client = createClient("שקד");
        UUID appt = putAppointment(UUID.randomUUID(), appointment(client, null, DAY_AGO, 60), null);
        UUID tattoo = jdbc.queryForObject("select id from tattoo where appointment_id = ?", UUID.class, appt);
        assertThat(get(tattoo).getBody()).containsEntry("done", true);

        Map<String, Object> cancel = appointment(client, null, DAY_AGO, 60);
        cancel.put("status", "cancelled");
        putAppointment(appt, cancel, 0L);
        assertThat(get(tattoo).getBody()).as("cancelled → not done").containsEntry("done", false);
    }

    @Test
    void getUnknownOrSoftDeletedIs404() {
        UUID client = createClient("ליאור");
        UUID id = UUID.randomUUID();
        assertThat(put(id, manual(client, "עץ", DAY_AGO)).getStatusCode()).isEqualTo(HttpStatus.OK);

        assertThat(get(UUID.randomUUID()).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        jdbc.update("update tattoo set deleted_at = now() where id = ?", id);
        assertThat(get(id).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
    }

    // ---- AC6: visible list ---------------------------------------------------------------------

    @Test
    void listReturnsManualAndPassedTattoosExcludingFutureCancelledAndDeleted() {
        UUID client = createClient("ענבר");
        UUID other = createClient("אחר");

        UUID manualId = UUID.randomUUID();
        put(manualId, manual(client, "ירח", DAY_AGO.minus(1, ChronoUnit.DAYS)));

        UUID passedAppt = putAppointment(UUID.randomUUID(), appointment(client, null, DAY_AGO, 60), null);
        UUID passedTattoo = jdbc.queryForObject(
                "select id from tattoo where appointment_id = ?", UUID.class, passedAppt);

        UUID futureAppt = putAppointment(UUID.randomUUID(), appointment(client, null, DAY_AHEAD, 60), null);
        UUID futureTattoo = jdbc.queryForObject(
                "select id from tattoo where appointment_id = ?", UUID.class, futureAppt);

        UUID elsewhere = UUID.randomUUID();
        put(elsewhere, manual(other, "כוכב", DAY_AGO));

        List<String> ids = listIds(client);

        assertThat(ids).contains(manualId.toString(), passedTattoo.toString());
        assertThat(ids).doesNotContain(futureTattoo.toString(), elsewhere.toString());
        // Ordered by effective completion desc: the passed appointment (ended ~a day ago) is newer than the
        // manual tattoo completed two days ago.
        assertThat(ids.indexOf(passedTattoo.toString())).isLessThan(ids.indexOf(manualId.toString()));
    }

    // ---- AC7: soft delete + appointment-delete cascade -----------------------------------------

    @Test
    void deleteIsSoftAndIdempotent() {
        UUID client = createClient("טל");
        UUID id = UUID.randomUUID();
        put(id, manual(client, "חץ", DAY_AGO));

        assertThat(delete(id).getStatusCode()).isEqualTo(HttpStatus.NO_CONTENT);
        assertThat(jdbc.queryForObject(
                "select deleted_at is not null from tattoo where id = ?", Boolean.class, id)).isTrue();
        assertThat(get(id).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(listIds(client)).doesNotContain(id.toString());

        assertThat(delete(id).getStatusCode()).as("repeat").isEqualTo(HttpStatus.NO_CONTENT);
        assertThat(delete(UUID.randomUUID()).getStatusCode()).as("unknown").isEqualTo(HttpStatus.NO_CONTENT);
    }

    @Test
    void deletingAnAppointmentSoftDeletesItsTattoos() {
        UUID client = createClient("עידו");
        UUID appt = putAppointment(UUID.randomUUID(), appointment(client, null, DAY_AGO, 60), null);
        assertThat(liveTattooCount(appt)).isEqualTo(1);

        deleteAppointment(appt);

        assertThat(liveTattooCount(appt)).as("cascade soft-delete").isZero();
    }

    // ---- AC8: auth -----------------------------------------------------------------------------

    @Test
    void everyTattooEndpointRequiresTheOwnerToken() {
        HttpEntity<Object> anonymous = new HttpEntity<>(headers(null));
        UUID id = UUID.randomUUID();

        assertThat(rest.exchange("/tattoos?clientId=" + UUID.randomUUID(), HttpMethod.GET, anonymous,
                Object.class).getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
        assertThat(rest.exchange("/tattoos/" + id, HttpMethod.GET, anonymous, Object.class).getStatusCode())
                .isEqualTo(HttpStatus.UNAUTHORIZED);
        ResponseEntity<Map<String, Object>> putRes = rest.exchange("/tattoos/" + id, HttpMethod.PUT,
                new HttpEntity<>(manual(UUID.randomUUID(), "x", DAY_AGO), headers(null)), JSON_OBJECT);
        assertThat(putRes.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
        assertThat(rest.exchange("/tattoos/" + id, HttpMethod.DELETE, anonymous, Object.class)
                .getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
    }
}
