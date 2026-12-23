CREATE TABLE stats.stop_passages (
    vehicle_id BIGINT NOT NULL,
    line TEXT NOT NULL,
    route_id INTEGER NOT NULL,
    trip_id INTEGER,
    scheduled_trip_start TIMESTAMPTZ,
    stop_id TEXT NOT NULL,
    passed_at TIMESTAMPTZ NOT NULL,
    delay_seconds INTEGER NOT NULL,
    distance_meters INTEGER NOT NULL,
    detected_at TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (vehicle_id, stop_id, passed_at)
);

CREATE INDEX idx_stop_passages_line_stop_passed_at
    ON stats.stop_passages (line, stop_id, passed_at);
