package pl.busradar.stats.gtfs;

import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
class GtfsStopRepository {
    private final JdbcTemplate jdbcTemplate;

    void upsertBatch(List<GtfsStop> stops) {
        if (stops.isEmpty()) {
            return;
        }

        String sql = """
                INSERT INTO stats.stops (stop_id, name, lat, lon)
                VALUES (?, ?, ?, ?)
                ON CONFLICT (stop_id) DO UPDATE SET
                    name = EXCLUDED.name,
                    lat = EXCLUDED.lat,
                    lon = EXCLUDED.lon
                """;

        jdbcTemplate.batchUpdate(sql, stops, stops.size(), (ps, stop) -> {
            ps.setString(1, stop.stopId());
            ps.setString(2, stop.name());
            ps.setDouble(3, stop.lat());
            ps.setDouble(4, stop.lon());
        });
    }
}
