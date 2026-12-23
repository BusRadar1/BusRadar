package pl.busradar.stats;

import java.util.List;
import java.util.Objects;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;
import pl.busradar.events.StopPassageEvent;

@Component
@RequiredArgsConstructor
@Slf4j
class StopPassageConsumer {
    private final StopPassageRepository repository;

    @KafkaListener(
            topics = KafkaTopicConfig.STOP_PASSAGES_TOPIC,
            groupId = "stats-stop-passages",
            properties = "spring.json.value.default.type=pl.busradar.events.StopPassageEvent")
    public void consumePassages(List<StopPassageEvent> events) {
        List<StopPassageEvent> validEvents =
                events.stream().filter(Objects::nonNull).toList();
        int dropped = events.size() - validEvents.size();
        if (dropped > 0) {
            log.warn("Dropped {} unparseable stop passages out of {}", dropped, events.size());
        }

        repository.insertBatch(validEvents);
    }
}
