package pl.busradar.stats;

import org.apache.kafka.clients.admin.NewTopic;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.kafka.config.TopicBuilder;

@Configuration
@ConditionalOnProperty(name = "spring.kafka.listener.auto-startup", havingValue = "true", matchIfMissing = true)
class KafkaTopicConfig {
    static final String STOP_PASSAGES_TOPIC = "stop-passages";

    @Bean
    NewTopic stopPassagesTopic() {
        return TopicBuilder.name(STOP_PASSAGES_TOPIC).partitions(3).replicas(1).build();
    }
}
