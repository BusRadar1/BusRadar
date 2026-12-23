package pl.busradar.stats.gtfs;

import java.io.IOException;
import java.nio.file.Path;
import java.util.List;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

@Component
@Profile("gtfs-import")
@RequiredArgsConstructor
@Slf4j
class GtfsStopsImporter implements ApplicationRunner {
    private final GtfsStopRepository repository;

    @Override
    public void run(ApplicationArguments args) throws IOException {
        List<String> paths = args.getNonOptionArgs();
        if (paths.size() != 1 || paths.getFirst().isBlank()) {
            throw new IllegalArgumentException("Expected a single path to the GTFS ZIP archive");
        }

        Path zip = Path.of(paths.getFirst());
        List<GtfsStop> stops = new GtfsStopsReader().read(zip);
        repository.upsertBatch(stops);
        log.info("Imported {} stops from {}", stops.size(), zip);
    }
}
