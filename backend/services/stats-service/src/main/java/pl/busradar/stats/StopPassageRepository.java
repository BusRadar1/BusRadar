package pl.busradar.stats;

import java.sql.Timestamp;
import java.sql.Types;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import pl.busradar.events.StopPassageEvent;

@Repository
@RequiredArgsConstructor
class StopPassageRepository {
    private final JdbcTemplate jdbcTemplate;

    void insertBatch(List<StopPassageEvent> events) {
        if (events.isEmpty()) {
            return;
        }

        String sql = """
                INSERT INTO stats.stop_passages (
                    vehicle_id, line, route_id, trip_id, scheduled_trip_start,
                    stop_id, passed_at, delay_seconds, distance_meters, detected_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT DO NOTHING
                """;

        jdbcTemplate.batchUpdate(sql, events, events.size(), (ps, event) -> {
            ps.setLong(1, event.vehicleId());
            ps.setString(2, event.line());
            ps.setInt(3, event.routeId());
            ps.setObject(4, event.tripId(), Types.INTEGER);
            ps.setTimestamp(5, event.scheduledTripStart() == null ? null : Timestamp.from(event.scheduledTripStart()));
            ps.setString(6, event.stopId());
            ps.setTimestamp(7, Timestamp.from(event.passedAt()));
            ps.setInt(8, event.delaySeconds());
            ps.setInt(9, event.distanceMeters());
            ps.setTimestamp(10, Timestamp.from(event.detectedAt()));
        });
    }
}
