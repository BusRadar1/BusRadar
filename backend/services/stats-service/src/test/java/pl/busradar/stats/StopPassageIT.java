package pl.busradar.stats;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeUnit;
import org.apache.kafka.clients.admin.Admin;
import org.apache.kafka.clients.admin.AdminClientConfig;
import org.apache.kafka.common.TopicPartition;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.DataClassRowMapper;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.kafka.KafkaContainer;
import org.testcontainers.postgresql.PostgreSQLContainer;
import pl.busradar.events.StopPassageEvent;

@SpringBootTest(
        properties = {
            "spring.kafka.producer.value-serializer=org.springframework.kafka.support.serializer.JacksonJsonSerializer",
            "spring.kafka.producer.properties[spring.json.add.type.headers]=false"
        })
@Testcontainers
@DirtiesContext
class StopPassageIT {
    @Container
    @SuppressWarnings("resource") // closed by @Testcontainers
    static PostgreSQLContainer postgres =
            new PostgreSQLContainer("postgres:17").withInitScript("init-stats-schema.sql");

    @Container
    @SuppressWarnings("resource") // closed by @Testcontainers
    static KafkaContainer kafka =
            new KafkaContainer("apache/kafka:4.3.0").withEnv("KAFKA_AUTO_CREATE_TOPICS_ENABLE", "false");

    @DynamicPropertySource
    static void connectionProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);
        registry.add("spring.kafka.bootstrap-servers", kafka::getBootstrapServers);
    }

    @Autowired
    private KafkaTemplate<String, StopPassageEvent> kafkaTemplate;

    @Autowired
    private JdbcTemplate jdbc;

    @Test
    void storesAllFieldsAndIgnoresRedelivery() throws Exception {
        var passage = new StopPassageEvent(
                145989L,
                "122",
                122,
                101,
                Instant.parse("2026-12-08T07:30:00Z"),
                "2001",
                Instant.parse("2026-12-08T07:45:12Z"),
                -35,
                18,
                Instant.parse("2026-12-08T07:45:31Z"));

        publishAndAwaitCommit(passage);
        assertThat(storedPassages(passage.vehicleId())).containsExactly(passage);

        publishAndAwaitCommit(passage);
        assertThat(storedPassages(passage.vehicleId())).containsExactly(passage);
    }

    @Test
    void keepsFirstDetectionWhenBackfillReplaysPassageWithoutTrip() throws Exception {
        Instant passedAt = Instant.parse("2026-12-08T08:00:00Z");
        var original =
                new StopPassageEvent(468L, "N3", 3, null, null, "001", passedAt, 0, 10, passedAt.plusSeconds(20));
        var replay =
                new StopPassageEvent(468L, "N3", 3, null, null, "001", passedAt, 0, 10, passedAt.plusSeconds(3600));

        publishAndAwaitCommit(original);
        publishAndAwaitCommit(replay);

        assertThat(storedPassages(original.vehicleId())).containsExactly(original);
    }

    private List<StopPassageEvent> storedPassages(long vehicleId) {
        return jdbc.query(
                "SELECT * FROM stats.stop_passages WHERE vehicle_id = ?",
                DataClassRowMapper.newInstance(StopPassageEvent.class),
                vehicleId);
    }

    private void publishAndAwaitCommit(StopPassageEvent event) throws Exception {
        var metadata = kafkaTemplate
                .send("stop-passages", String.valueOf(event.vehicleId()), event)
                .get(10, TimeUnit.SECONDS)
                .getRecordMetadata();
        var partition = new TopicPartition(metadata.topic(), metadata.partition());

        // A row count of one alone could pass before the duplicate reaches the consumer.
        try (var admin =
                Admin.create(Map.of(AdminClientConfig.BOOTSTRAP_SERVERS_CONFIG, kafka.getBootstrapServers()))) {
            await().atMost(Duration.ofSeconds(20)).untilAsserted(() -> {
                var offsets = admin.listConsumerGroupOffsets("stats-stop-passages")
                        .partitionsToOffsetAndMetadata()
                        .get(10, TimeUnit.SECONDS);
                assertThat(offsets).containsKey(partition);
                assertThat(offsets.get(partition).offset()).isGreaterThan(metadata.offset());
            });
        }
    }
}
