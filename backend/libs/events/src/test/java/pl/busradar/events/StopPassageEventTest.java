package pl.busradar.events;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Instant;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

/**
 * Pins the wire format of the event, not Jackson's ability to read a record back. What matters to
 * a consumer is that timestamps are ISO-8601 strings, that a vehicle without a trip keeps its
 * nulls, and that an added field does not break an older reader (ADR-001, section 5).
 */
class StopPassageEventTest {

    private final JsonMapper jsonMapper = JsonMapper.builder().build();

    private static final StopPassageEvent PASSAGE = new StopPassageEvent(
            145989L,
            "122",
            122,
            101,
            Instant.parse("2026-12-08T07:30:00Z"),
            "1234",
            Instant.parse("2026-12-08T07:45:12Z"),
            300,
            18,
            Instant.parse("2026-12-08T07:45:31Z"));

    @Test
    void shouldWriteTimestampsAsIsoStrings() {
        String json = jsonMapper.writeValueAsString(PASSAGE);

        assertTrue(json.contains("\"passedAt\":\"2026-12-08T07:45:12Z\""), json);
        assertTrue(json.contains("\"scheduledTripStart\":\"2026-12-08T07:30:00Z\""), json);
    }

    @Test
    void shouldKeepNullsForAVehicleWithoutATrip() {
        StopPassageEvent withoutTrip = new StopPassageEvent(
                145591L,
                "227",
                227,
                null,
                null,
                "5678",
                Instant.parse("2026-12-08T07:45:12Z"),
                0,
                31,
                Instant.parse("2026-12-08T07:45:31Z"));

        StopPassageEvent read =
                jsonMapper.readValue(jsonMapper.writeValueAsString(withoutTrip), StopPassageEvent.class);

        assertNull(read.tripId());
        assertNull(read.scheduledTripStart());
    }

    @Test
    void shouldIgnoreAFieldAddedByANewerProducer() {
        String json = jsonMapper.writeValueAsString(PASSAGE).replaceFirst("\\{", "{\"platformCode\":\"02\",");

        assertEquals(PASSAGE, jsonMapper.readValue(json, StopPassageEvent.class));
    }

    @Test
    void shouldSurviveARoundTrip() {
        assertEquals(PASSAGE, jsonMapper.readValue(jsonMapper.writeValueAsString(PASSAGE), StopPassageEvent.class));
    }
}
