package pl.busradar.stats.gtfs;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.IOException;
import java.nio.file.FileSystems;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class GtfsStopsReaderTest {
    private final GtfsStopsReader reader = new GtfsStopsReader();

    @Test
    void readsOnlyStopsAndMapsColumnsByHeader(@TempDir Path directory) throws IOException {
        Path zip = directory.resolve("gtfs.zip");
        try (var archive = FileSystems.newFileSystem(zip, Map.of("create", "true"))) {
            Files.writeString(archive.getPath("/stop_times.txt"), "trip_id,stop_id\n1,001");
            Files.writeString(archive.getPath("/stops.txt"), """
                    stop_code,stop_lon,stop_id,stop_name,stop_lat
                    42,18.65,001,"Gdańsk, Dworzec",54.35
                    43,18.66,002,Brama Wyżynna,54.36
                    """);
        }

        assertThat(reader.read(zip))
                .containsExactly(
                        new GtfsStop("001", "Gdańsk, Dworzec", 54.35, 18.65),
                        new GtfsStop("002", "Brama Wyżynna", 54.36, 18.66));
    }

    @Test
    void rejectsArchiveWithoutStopsFile(@TempDir Path directory) throws IOException {
        Path zip = directory.resolve("gtfs.zip");
        try (var archive = FileSystems.newFileSystem(zip, Map.of("create", "true"))) {
            Files.writeString(archive.getPath("/stop_times.txt"), "trip_id,stop_id\n1,001");
        }

        assertThatThrownBy(() -> reader.read(zip))
                .isInstanceOf(IOException.class)
                .hasMessageContaining("Missing stops.txt");
    }
}
