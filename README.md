# BusRadar
BusRadar Gdańsk: punktualność komunikacji miejskiej w czasie rzeczywistym na otwartych danych ZTM w Gdańsku


# How to start the environment

From the main folder of the app do:
```sh
cd infra
cp .env.example .env
docker compose --profile apps up -d --build
```
( Make sure that before starting you have .env file copied in the infra folder )

Open http://localhost:8080 to view the map.

Without the `apps` profile, only PostgreSQL, Redis, Kafka and Keycloak start:

```sh
docker compose up -d
```

Check container status:

```sh
docker compose --profile apps ps
```

Check all backend services through nginx:
( Use `curl.exe` in PowerShell )

```sh
curl http://localhost:8080/api/ingest/actuator/health
curl http://localhost:8080/api/tracking/actuator/health
curl http://localhost:8080/api/stats/actuator/health
curl http://localhost:8080/api/trips/actuator/health
```

Each endpoint should return `"status":"UP"`.


Make sure that in `infra/postgres/init/01-create-databases.sh` 
uses LF convention instead of CRLF.

## Logowanie przez Keycloak w środowisku lokalnym

1. W katalogu `infra` utwórz plik `.env` z `.env.example` i uzupełnij lokalne hasła. Uruchom `docker compose up -d --wait --wait-timeout 600 keycloak`. Keycloak przy pierwszym uruchomieniu zaimportuje realm `busradar` z klientem `busradar-frontend`. Jeżeli realm już istnieje, import startowy go nie nadpisze.
2. Jeżeli realm został zaimportowany przed włączeniem samodzielnej rejestracji, otwórz [panel Keycloak](http://localhost:8081/admin/), wybierz realm **BusRadar** i włącz **Realm settings → Login → User registration**. Zapisz zmianę.
3. W katalogu `frontend` uruchom `npm ci` i `npm start`. W katalogu `backend` uruchom `./gradlew :services:trips-service:bootRun` (w PowerShell użyj `.\gradlew.bat`). Jeżeli korzystasz z profilu Compose `apps`, możesz zamiast tego uruchomić cały stos poleceniem `docker compose --profile apps up -d --build --wait --wait-timeout 600` z katalogu `infra`.
4. Otwórz [frontend Angulara](http://localhost:4200/) lub [frontend z Compose](http://localhost:8080/). Używaj adresu `localhost`, zgodnego z listą adresów powrotu w Keycloak. Sprawdź dostęp do mapy przed zalogowaniem, następnie kliknij **Zaloguj**. Na ekranie Keycloak wybierz **Register**, wprowadź nazwę użytkownika i ustaw hasło. Po utworzeniu konta wrócisz do mapy z przyciskiem **Wyloguj**. Kliknij go i sprawdź, czy kolejna próba logowania ponownie wyświetla formularz Keycloak.

Aby sprawdzić chroniony endpoint, wykonaj poniższe polecenia w PowerShell. Dla pełnego stosu Compose użyj adresu `http://localhost:8080/api/trips/session`.

```powershell
$sessionUrl = 'http://localhost:8085/session'
curl.exe -s -o NUL -w '%{http_code}\n' $sessionUrl
curl.exe -s -o NUL -w '%{http_code}\n' -H 'Authorization: Bearer invalid' $sessionUrl
```

W obu przypadkach oczekiwany kod to `401`. Aby sprawdzić odpowiedź `204`, przed zalogowaniem otwórz kartę **Network** w narzędziach deweloperskich i włącz zachowywanie żądań po nawigacji. Po zalogowaniu odczytaj `access_token` z odpowiedzi na żądanie `POST …/openid-connect/token` i użyj go w poniższym poleceniu w PowerShell 7.

```powershell
$accessToken = Read-Host 'Access token' -MaskInput
curl.exe -s -o NUL -w '%{http_code}\n' -H "Authorization: Bearer $accessToken" $sessionUrl
Remove-Variable accessToken
```
