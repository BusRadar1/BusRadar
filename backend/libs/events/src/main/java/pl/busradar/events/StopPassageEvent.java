package pl.busradar.events;

import java.time.Instant;

/**
 * One passage of a vehicle through a stop, as detected from the vehicle position stream.
 *
 * <p>The detector does not compute punctuality: {@code delaySeconds} is the value the ZTM API
 * already reported, attributed here to a place and a time. Every statistic in the project is
 * computed from these events rather than from raw positions.
 */
public record StopPassageEvent(
        long vehicleId, // the same identifier as in VehiclePositionEvent
        String line, // line as shown to passengers: "122", "M32", "T8"
        int routeId,
        Integer tripId, // nullable, carried over from the reading
        Instant scheduledTripStart, // nullable; in the future means the trip had not started
        String stopId, // GTFS stop_id
        Instant passedAt, // readAt of the reading that came closest to the stop
        int delaySeconds, // that reading's delay; negative means early
        int distanceMeters, // how close the vehicle came; lets statistics drop weak matches
        Instant detectedAt // when the detector produced this event
        ) {}
