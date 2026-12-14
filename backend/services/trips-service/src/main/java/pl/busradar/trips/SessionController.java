package pl.busradar.trips;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
class SessionController {
    @GetMapping("/session")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void verifySession() {}
}
