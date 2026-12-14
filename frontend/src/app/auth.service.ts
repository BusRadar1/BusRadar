import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly keycloak = import('keycloak-js').then(
    ({ default: Keycloak }) => new Keycloak('/keycloak.json'),
  );
  private readonly redirectUri = new URL('/', window.location.origin).href;
  private readonly ready = signal(false);
  private readonly signedIn = signal(false);
  private readonly authError = signal('');

  readonly initialized = this.ready.asReadonly();
  readonly authenticated = this.signedIn.asReadonly();
  readonly error = this.authError.asReadonly();

  async initialize(): Promise<void> {
    try {
      const keycloak = await this.keycloak;
      keycloak.onAuthLogout = () => this.signedIn.set(false);
      keycloak.onTokenExpired = () => {
        void keycloak.updateToken(0).catch(() => keycloak.clearToken());
      };
      const authenticated = await keycloak.init({
        onLoad: 'check-sso',
        pkceMethod: 'S256',
        redirectUri: this.redirectUri,
        silentCheckSsoRedirectUri: new URL('silent-check-sso.html', this.redirectUri).href,
        silentCheckSsoFallback: false,
      });
      this.signedIn.set(authenticated);
    } catch {
      this.authError.set('Nie udało się sprawdzić sesji logowania.');
    } finally {
      this.ready.set(true);
    }
  }

  async login(): Promise<void> {
    this.authError.set('');
    try {
      const keycloak = await this.keycloak;
      await keycloak.login({ redirectUri: this.redirectUri });
    } catch {
      this.authError.set('Nie udało się rozpocząć logowania.');
    }
  }

  async logout(): Promise<void> {
    this.authError.set('');
    try {
      const keycloak = await this.keycloak;
      await keycloak.logout({ redirectUri: this.redirectUri });
    } catch {
      this.authError.set('Nie udało się wylogować.');
    }
  }
}
