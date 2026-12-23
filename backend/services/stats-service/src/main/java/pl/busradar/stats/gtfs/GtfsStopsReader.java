package pl.busradar.stats.gtfs;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Path;
import java.util.List;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.MappingIterator;
import tools.jackson.databind.ObjectReader;
import tools.jackson.dataformat.csv.CsvMapper;
import tools.jackson.dataformat.csv.CsvSchema;

class GtfsStopsReader {
    private static final ObjectReader READER = CsvMapper.builder()
            .build()
            .readerFor(GtfsStop.class)
            .with(CsvSchema.emptySchema().withHeader())
            .with(DeserializationFeature.FAIL_ON_MISSING_CREATOR_PROPERTIES);

    List<GtfsStop> read(Path gtfsZip) throws IOException {
        try (ZipFile zip = new ZipFile(gtfsZip.toFile())) {
            ZipEntry entry = zip.getEntry("stops.txt");
            if (entry == null || entry.isDirectory()) {
                throw new IOException("Missing stops.txt in GTFS archive: " + gtfsZip);
            }

            try (InputStream input = zip.getInputStream(entry)) {
                return readCsv(input);
            }
        }
    }

    private List<GtfsStop> readCsv(InputStream input) {
        try (MappingIterator<GtfsStop> stops = READER.readValues(input)) {
            return stops.readAll();
        }
    }
}
