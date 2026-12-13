plugins {
    id("busradar.spring-service")
}

dependencies {
    implementation(libs.spring.boot.webmvc)
    implementation(libs.spring.boot.actuator)
    implementation(libs.spring.boot.oauth2.resource.server)
    testImplementation(libs.spring.boot.test)
}