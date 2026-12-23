package pl.busradar.stats.gtfs;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;

@JsonIgnoreProperties(ignoreUnknown = true)
record GtfsStop(
        @JsonProperty("stop_id") String stopId,
        @JsonProperty("stop_name") String name,
        @JsonProperty("stop_lat") double lat,
        @JsonProperty("stop_lon") double lon) {}
