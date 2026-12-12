# ADR-003: Stop passage detection rules

* **Status:** Proposed
* **Date:** 2026-12-08
* **Author:** Jakub (streaming)
* **Deciders:** team, to be accepted at the Wednesday meeting

## Context

The ZTM API reports where a vehicle is and how late it is, never which stop that is. Every
question the product answers is asked per stop, so positions have to be turned into facts of
the form *line 122 passed Brama Wyżynna at 07:45, +5 min*. Statistics, rankings and "my trips"
are all defined over those facts, so nothing else in stage 3 can start first.

* Readings arrive every ~20 s, so at 50 km/h a vehicle moves ~280 m between them.
* Stop coordinates come from GTFS `stops.txt` (~2000 stops).

## Decision

**1. The detector lives in stats-service.** This overrides the rule from `system-flow.md`, which places it
in tracking-service — a service with no datasource, while stats-service already has one, already
consumes `vehicle-positions`, and owns the archive the backfill reads.

**2. Matching is against the segment between two consecutive readings**, radius **50 m**.
Measuring from single points would lose vehicles that skip the circle between readings — the
fast, punctual ones — so the loss would not be random and would skew every statistic. The 50 m
is the charter's figure, not a measurement; `distanceMeters` in the event makes it reviewable
after the first backfill.

**3. One passage per visit, emitted on leaving the radius**, carrying the reading that came
closest as `passedAt`, with its `delaySeconds`. A bus standing at a stop produces several
readings inside the radius; that is one passage.

**4. Per-vehicle state is held in memory**, not persisted. A restart loses visits in progress,
so a few passages around it may carry a worse `distanceMeters` or be missed. Redis would add a
dependency stats-service does not otherwise have, to protect against something that happens
once per deployment.

**5. The nearest stop wins.** Known errors: the opposite-direction platform, and stops on a
crossing street. Noise that averages out over thousands of passages.

**6. The detector does not filter.** Readings with `delay = 0` and a future
`scheduledTripStart` belong to trips that have not started, and counting them makes every line
look punctual — but the event carries `scheduledTripStart`, so statistics exclude them at query
time. Same reasoning as ADR-001 keeping filtering out of ingest: a passage dropped here is gone,
one stored can always be ignored.

**7. Event and topic.** `StopPassageEvent` carries `vehicleId`, `line`, `routeId`, `tripId?`,
`scheduledTripStart?`, `stopId`, `passedAt`, `delaySeconds`, `distanceMeters`, `detectedAt`.
Topic `stop-passages`, keyed by `vehicleId`, 3 partitions, 7-day retention. Keyed by vehicle
rather than stop, because stop would make a hot partition of the busiest interchanges. Retention
can be short since passages live permanently in PostgreSQL; volume is around 10⁵ a day, two
orders of magnitude below raw positions. Natural key for storage: (`vehicleId`, `stopId`,
`passedAt`).

## Considered Options

### Option A: distance from the segment between readings (chosen)

* **Pros:** finds stops passed between readings; needs only `stops.txt`; one implementation
  serves the live stream and the backfill.
* **Cons:** matches any nearby stop; the radius is a guess until there is data.

### Option B: distance from each reading to the stop

Rejected. Silently drops passages whenever a vehicle covers more than the radius between two
readings, and those are the punctual runs — so the loss biases the statistics the project exists
to produce.

### Option C: match against the trip's stop sequence from GTFS `stop_times`

Rejected **for now, not on merit** — this is the correct answer and removes the
opposite-platform error entirely. It needs `stop_times.txt` and a mapping from the live `tripId`
to a GTFS `trip_id` that nobody has verified; the live values are small integers that repeat
across routes. Natural refinement once the simple version works.

## Consequences

* **Positive:** needs only `stops.txt`, so it ships this week. The same function runs over the
  archive, so the 2.5M positions already collected become history.
* **Negative:** false matches on opposite platforms and crossing streets are accepted. A restart
  loses visits in progress. The radius is inherited, not measured. Every statistic has to
  remember to exclude trips that have not started.
* **Follow-up:** #61, #63, #64, #65. Separate issues for Option C once the `tripId` mapping is
  checked, and for revisiting the radius after the first backfill.

## References

* Issue [#59](https://github.com/BusRadar1/BusRadar/issues/59)
* [ADR-001](001-kafka-topics-and-event-format.md) — topic and event conventions
* [system-flow.md](../system-flow.md) — superseded on where the detector runs
* [how-it-works.md](../how-it-works.md) — worked example of a passage
