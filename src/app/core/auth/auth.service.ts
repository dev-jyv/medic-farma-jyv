import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { initializeApp } from 'firebase/app';
import {
  Auth,
  browserLocalPersistence,
  connectAuthEmulator,
  getAuth,
  onIdTokenChanged,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
  User,
} from 'firebase/auth';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  ApiEnvelope,
  AuthProfile,
  hasPermission,
  PermissionArea,
  PermissionLevel,
} from '../../shared/models';

/**
 * Sesión del consultorio. Firebase Auth emite el token; el perfil (rol y
 * permisos) lo resuelve `GET /v1/auth/me`, que es la única fuente de verdad —
 * los claims del token pueden ir un ciclo atrás tras un cambio de rol.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly auth: Auth;

  private readonly firebaseUser = signal<User | null>(null);
  private readonly profileState = signal<AuthProfile | null>(null);
  private readonly loadingState = signal(true);

  readonly profile = this.profileState.asReadonly();
  readonly loading = this.loadingState.asReadonly();
  readonly isAuthenticated = computed(() => this.profileState() !== null);
  readonly displayName = computed(
    () => this.profileState()?.displayName ?? this.profileState()?.email ?? '',
  );
  readonly roleName = computed(() => this.profileState()?.role.name ?? '');

  /** Resuelve cuando el primer `onIdTokenChanged` ya corrió: lo esperan los guards. */
  private readonly ready: Promise<void>;

  constructor() {
    const app = initializeApp(environment.firebase);
    this.auth = getAuth(app);
    if (environment.useEmulators) {
      connectAuthEmulator(this.auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    }

    let resolveReady!: () => void;
    this.ready = new Promise<void>((resolve) => {
      resolveReady = resolve;
    });

    void setPersistence(this.auth, browserLocalPersistence);

    let first = true;
    onIdTokenChanged(this.auth, async (user) => {
      this.firebaseUser.set(user);
      if (user) {
        await this.loadProfile();
      } else {
        this.profileState.set(null);
      }
      this.loadingState.set(false);
      if (first) {
        first = false;
        resolveReady();
      }
    });
  }

  whenReady(): Promise<void> {
    return this.ready;
  }

  /** Token para el interceptor. `getIdToken()` refresca solo si está por expirar. */
  async getToken(): Promise<string | null> {
    const user = this.firebaseUser();
    return user ? user.getIdToken() : null;
  }

  async signIn(email: string, password: string): Promise<void> {
    await signInWithEmailAndPassword(this.auth, email.trim(), password);
    await this.loadProfile();
  }

  async signOut(): Promise<void> {
    await signOut(this.auth);
    this.profileState.set(null);
  }

  can(area: PermissionArea, level: PermissionLevel = 'write'): boolean {
    return hasPermission(this.profileState(), area, level);
  }

  /**
   * Un usuario autenticado en Firebase pero sin perfil en el backend (dado de
   * baja, o sin rol asignado) no es una sesión válida: se cierra en vez de
   * dejarlo dentro con la interfaz vacía.
   */
  private async loadProfile(): Promise<void> {
    try {
      const response = await firstValueFrom(
        this.http.get<ApiEnvelope<AuthProfile>>(`${environment.apiBaseUrl}/auth/me`),
      );
      this.profileState.set(response.data);
    } catch {
      this.profileState.set(null);
      await signOut(this.auth).catch(() => undefined);
    }
  }
}
