import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { PasswordModule } from 'primeng/password';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, ButtonModule, InputTextModule, PasswordModule, MessageModule],
  template: `
    <div class="flex min-h-screen items-center justify-center bg-surface-100 p-4">
      <div class="w-full max-w-sm rounded-2xl bg-white p-8 shadow-sm">
        <div class="mb-6 text-center">
          <i class="pi pi-heart-fill mb-2 text-3xl text-primary-500" aria-hidden="true"></i>
          <h1 class="text-xl font-semibold">Consultorio JyV</h1>
          <p class="text-sm text-surface-500">Expediente clínico y agenda de citas</p>
        </div>

        <form class="flex flex-col gap-4" [formGroup]="form" (ngSubmit)="submit()">
          <div class="flex flex-col gap-2">
            <label class="text-sm font-medium" for="email">Correo</label>
            <input
              pInputText
              id="email"
              type="email"
              autocomplete="username"
              formControlName="email"
              [attr.aria-invalid]="isInvalid('email')"
            />
            @if (isInvalid('email')) {
              <small class="text-red-600">Escribe un correo válido</small>
            }
          </div>

          <div class="flex flex-col gap-2">
            <label class="text-sm font-medium" for="password">Contraseña</label>
            <p-password
              inputId="password"
              formControlName="password"
              styleClass="w-full"
              [inputStyleClass]="'w-full'"
              [feedback]="false"
              [toggleMask]="true"
              autocomplete="current-password"
            />
            @if (isInvalid('password')) {
              <small class="text-red-600">La contraseña es requerida</small>
            }
          </div>

          @if (error()) {
            <p-message severity="error">{{ error() }}</p-message>
          }

          <p-button
            type="submit"
            label="Entrar"
            styleClass="w-full"
            [loading]="loading()"
            [disabled]="loading()"
          />
        </form>
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);

  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  isInvalid(control: 'email' | 'password'): boolean {
    const field = this.form.controls[control];
    return field.invalid && (field.dirty || field.touched);
  }

  async submit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    this.error.set(null);
    const { email, password } = this.form.getRawValue();

    try {
      await this.auth.signIn(email, password);
      if (!this.auth.isAuthenticated()) {
        // Autenticó en Firebase pero el backend no reconoce al usuario.
        this.error.set('Tu usuario no tiene acceso al consultorio');
        return;
      }
      await this.router.navigateByUrl('/');
    } catch {
      this.error.set('Correo o contraseña incorrectos');
    } finally {
      this.loading.set(false);
    }
  }
}
