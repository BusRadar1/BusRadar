package pl.busradar.stats.gtfs;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.nio.file.FileSystems;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.boot.SpringApplication;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.jdbc.core.JdbcTemplate;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;
import pl.busradar.stats.StatsApplication;

@Testcontainers
class GtfsStopsImporterIT {
    @Container
    @SuppressWarnings("resource") // closed by @Testcontainers after the test
    static PostgreSQLContainer postgres =
            new PostgreSQLContainer("postgres:17").withInitScript("init-stats-schema.sql");

    @Test
    void importsOnlyOnDemandAndUpdatesStopsWithoutDuplicates(@TempDir Path directory) throws IOException {
        Path zip = directory.resolve("gtfs.zip");
        try (var archive = FileSystems.newFileSystem(zip, Map.of("create", "true"))) {
            // Three rows from the ZTM stops.txt file.
            Files.writeString(archive.getPath("/stops.txt"), """
                    stop_id,stop_name,stop_lat,stop_lon,stop_code
                    100,Targ Rybny 01,54.353580636037,18.657885946024,100
                    2001,Dworzec Główny 01,54.355509269859,18.645663339105,2001
                    2102,Brama Wyżynna 01,54.350620380436,18.646204573545,2102
                    """);
        }

        try (var app = startStats("default", zip)) {
            assertThat(storedStops(app.getBean(JdbcTemplate.class))).isEmpty();
        }

        try (var app = startStats("gtfs-import", zip)) {
            JdbcTemplate jdbc = app.getBean(JdbcTemplate.class);
            List<GtfsStop> expected = List.of(
                    new GtfsStop("100", "Targ Rybny 01", 54.353580636037, 18.657885946024),
                    new GtfsStop("2001", "Dworzec Główny 01", 54.355509269859, 18.645663339105),
                    new GtfsStop("2102", "Brama Wyżynna 01", 54.350620380436, 18.646204573545));
            assertThat(storedStops(jdbc)).containsExactlyInAnyOrderElementsOf(expected);

            int changed =
                    jdbc.update("UPDATE stats.stops SET name = 'Old name', lat = 0, lon = 0 WHERE stop_id = '100'");
            assertThat(changed).isOne();

            app.getBean(GtfsStopsImporter.class).run(new DefaultApplicationArguments(zip.toString()));
            assertThat(storedStops(jdbc)).containsExactlyInAnyOrderElementsOf(expected);
        }
    }

    private ConfigurableApplicationContext startStats(String profile, Path zip) {
        return SpringApplication.run(
                StatsApplication.class,
                "--spring.profiles.active=" + profile,
                "--spring.main.web-application-type=none",
                "--spring.kafka.listener.auto-startup=false",
                "--spring.datasource.url=" + postgres.getJdbcUrl(),
                "--spring.datasource.username=" + postgres.getUsername(),
                "--spring.datasource.password=" + postgres.getPassword(),
                zip.toString());
    }

    private List<GtfsStop> storedStops(JdbcTemplate jdbc) {
        return jdbc.query(
                "SELECT stop_id, name, lat, lon FROM stats.stops",
                (rs, row) -> new GtfsStop(
                        rs.getString("stop_id"), rs.getString("name"), rs.getDouble("lat"), rs.getDouble("lon")));
    }
}
