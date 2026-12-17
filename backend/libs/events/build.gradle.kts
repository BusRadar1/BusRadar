import org.springframework.boot.gradle.plugin.SpringBootPlugin

plugins {
    id("busradar.java-library")
}

dependencies {
    // Jackson only on the test classpath: the records carry no annotations, and the services
    // bring their own mapper. The tests are here to pin the wire format the services produce.
    testImplementation(platform(SpringBootPlugin.BOM_COORDINATES))
    testImplementation(libs.jackson.databind)
}
