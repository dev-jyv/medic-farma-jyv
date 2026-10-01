# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

FarmaJyV Consultorio: web app for the medical practice attached to the JyV pharmacy — patient roster, clinical records (with file uploads) and appointment calendar. Angular 22 + PrimeNG 22 + Tailwind 4. UI text is Spanish; match that when adding strings.

**Every piece of data comes from the jyv backend** ([../backend-farma-jyv](../backend-farma-jyv), NestJS on a single Cloud Function, global prefix `/v1`). This app never reads Firestore — `firestore.rules` in the backend explicitly denies client access to `patients`, `medicalRecords` and `appointments`, and Storage denies the `clinical/` prefix. Firebase is used **only** for Auth (the ID token the interceptor attaches). That is why there is no `@angular/fire` dependency.

See [GOALS.md](GOALS.md) for product goals and [MEMORY.md](MEMORY.md) for the operational fact sheet (versions, endpoints, pending work) — keep both current when scope or architecture shifts.

## Commands

```bash
npm start          # ng serve, localhost:4200
npm run build      # production build to dist/farma-jyv-clinic
npm run watch      # development build, watch mode
npm test           # Vitest — specs de api.utils y date.utils
```

Working against real data needs the backend running: `npm run dev` in `backend-farma-jyv/functions` (port 3000). `src/environments/environment.ts` points there; `environment.production.ts` points at the deployed Function and is swapped in by `fileReplacements` in `angular.json`. Both files use the Firebase web config of project `farma-jyv`. Production Hosting is `farma-jyv-clinic.web.app` (`npm run deploy`).

## Architecture

### Layout: core / features / shared

Same split as `farma-jyv-admin`, deliberately, so moving between the two repos costs nothing:

- `src/app/core/` — `api/` (response unwrapping + auth interceptor), `auth/` (`AuthService`, guards), `layout/` (shell + nav config), `theme/` (PrimeNG preset).
- `src/app/features/<dominio>/` — one folder per domain (`auth`, `dashboard`, `patients`, `medical-records`, `appointments`, `errors`), each with its `*.routes.ts`, `services/` and `components/`.
- `src/app/shared/` — `models/` (one file per entity + barrel), `utils/`.

### Session and permissions

- `AuthService` initializes the Firebase app, signs in with email/password and, on every `onIdTokenChanged`, loads the profile from `GET /v1/auth/me`. **That response is the source of truth for role and permissions**, not the token's custom claims — claims can lag a role change by one refresh. A user who authenticates in Firebase but has no backend profile (deactivated, no role) is signed straight back out: a session with no profile is not a session.
- `whenReady()` resolves after the first auth callback; every guard awaits it, otherwise a reload would bounce an authenticated user to `/login`.
- `authGuard` / `guestGuard` / `permissionGuard(area, level)` in `core/auth/guards.ts`. `permissionGuard` mirrors the backend's `PermissionsGuard`; it exists to avoid rendering screens that would 403, **never** as the actual access control. Same for `NAV_ITEMS` (`core/layout/nav.config.ts`), which declares the area that reveals each menu entry, and for `ALLOWED_TRANSITIONS` in the appointment model, which only hides buttons the API would reject.
- `authInterceptor` attaches the bearer token **only** to requests whose URL starts with `environment.apiBaseUrl` — sending it elsewhere would leak the credential. A 401 means the backend already expired the session, so it signs out and routes to `/login`.

### API layer

- Every response is the backend envelope `{ data, meta? }`; errors are `{ error: { code, message } }` with Spanish messages. `core/api/api.utils.ts` centralizes `unwrapEntity` / `unwrapList` / `getApiErrorMessage` / `getApiErrorCode` / `toHttpParams`. Reuse them instead of re-parsing per feature.
- `toDate()` normalizes the three shapes a date arrives in: firebase-admin's serialized `Timestamp` (`{ _seconds, _nanoseconds }`), epoch seconds and ISO strings. Each feature service maps its `Raw*` interface into the domain model at the edge, so components never see a serialized timestamp.
- Sending dates: `toYmd()` for civil dates (`YYYY-MM-DD`, what the backend's `isoDate` Zod schema accepts) and `toIsoWithOffset()` for instants — **ISO with the local offset, not UTC**, so the moment the user picked is the one the backend compares against the practice's opening hours.
- Lists paginate server-side: `p-table` runs with `[lazy]="true"` and each page change is a new request; `meta` carries `page`/`limit`/`total`.

### Clinical records and attachments

- A note's files are uploaded **after** the note exists, because the attachment endpoint needs the record id. `RecordFormComponent` queues the `File` objects client-side and, once the save succeeds, uploads them serially (`concatMap`) — the last emission is the document with every attachment listed.
- Upload goes to `POST /v1/medical-records/:id/attachments` as `multipart/form-data` in the `file` field, and `Content-Type` is deliberately **not** set so the browser adds the boundary. Size is checked client-side (10 MB) only to save a doomed round trip; the backend enforces it.
- Download URLs are requested when the user opens a file (`GET .../attachments/:attachmentId/url`), never stored: a persisted URL outlives the permission that granted it, and asking per file on every list render would hit Storage once per attachment. The backend signs them (v4, 15 min) in `getSignedFileUrl`, so a copied link stops working — that requires `roles/iam.serviceAccountTokenCreator` on the Function's service account.
- A `prescription` note prints from `/receta/:id` (`PrescriptionPrintComponent`), a route deliberately outside `ShellComponent` so the print output carries no nav; the record list opens it in a new tab.

### Appointments

- The calendar is FullCalendar 7. Three setup details are load-bearing: `import 'temporal-polyfill/global'` is the **first** line of `main.ts` (v7 runs on the Temporal API), a theme plugin (`@fullcalendar/angular/themes/classic`) must be in `plugins`, and the CSS (`skeleton.css` + theme + palette) is imported globally in `styles.css` because the calendar mounts its own DOM outside component style encapsulation. The Spanish locale comes from `fullcalendar/locales/es` — the `@fullcalendar/angular` subpath has no locale data.
- The opening hours are **not** duplicated in the component: `GET /appointments/settings` returns the backend's `constants/clinic.ts` (time zone, blocks, default duration, slot grid, max range) and the calendar derives `businessHours` and the visible slot window from it. The service caches it with `shareReplay`; if the call fails the calendar renders without shading rather than painting invented hours.
- `datesSet` drives loading: the visible range is what gets fetched from `GET /appointments/calendar`. FullCalendar's `end` is exclusive, so a day is subtracted before building the API range.
- Booking never lets the user type a time: `AppointmentFormComponent` asks the backend for free slots (`GET /appointments/availability`) and renders them as a radio group. On a 409 (someone took the slot first) it reloads the slots instead of just showing the error.
- Status changes go through `POST :id/status` and are limited to the transitions the backend allows; cancelling requires a reason and is confirmed first because it writes to the audit log.

### Styling & theming

Tailwind 4 (via `@tailwindcss/postcss`, config-less, `.postcssrc.json`) alongside PrimeNG 22. They coexist by CSS layers: `cssLayer: { name: 'primeng', order: 'theme, base, primeng' }` in `providePrimeNG` plus `@layer theme, base, primeng;` in `styles.css`, so Tailwind utilities win conflicts. The preset (`core/theme/clinic.preset.ts`) uses a teal palette on purpose — different from the pharmacy POS blue, so staff can tell at a glance which system they are in.

## Angular conventions

Enforced in this codebase (same as `farma-jyv-admin`):

- Standalone components only; do **not** set `standalone: true` (it is the default).
- Signals for state, `computed()` for derived state, `update`/`set` — never `mutate`.
- `input()` / `output()` functions, not decorators. `ChangeDetectionStrategy.OnPush` on every component.
- Native control flow (`@if`/`@for`/`@switch`); never `*ngIf`/`*ngFor`. No `ngClass`/`ngStyle` — use `class`/`style` bindings.
- Reactive forms, `inject()` over constructor injection, services `providedIn: 'root'`.
- Dialogs follow `[visible]` input + `(closed)`/`(saved)` outputs, and the form's `effect()` repopulates on open so editing one record and then creating another doesn't drag the previous values.
- Must pass AXE / WCAG AA: labels tied to controls, visible focus, `aria-*` on non-native widgets.

### PrimeNG 22 gotchas

- `Chips` is gone — use `p-inputtags` (`primeng/inputtags`).
- `p-message` takes its text as content, not `[text]`.
- `TagSeverity` is a closed union (`'success' | 'secondary' | 'info' | 'warn' | 'danger' | 'contrast'`); type severity maps with it, not `string`.
- Inside `fb.nonNullable.group({...})`, controls built with `this.fb.control<T>()` are still nullable. Use `this.fb.nonNullable.control<T>()` wherever the payload demands a value.
- `p-table` hands rows to the template as `any`; resolve typed lookups (e.g. `Record<Union, string>` label maps) through a component method instead of indexing in the template.

## Ambientes (emulador · dev · prod)

| Comando | Configuración | Entorno | API / Auth |
|---|---|---|---|
| `npm start` | `development` (default, puerto 4300) | `environment.ts` | Emuladores: `http://127.0.0.1:5001/demo-farmajyv/us-central1/api/v1`, Auth en `127.0.0.1:9099` (`useEmulators: true`) |
| `npm run start:dev-cloud` / `build:dev-cloud` | `dev-cloud` | `environment.dev-cloud.ts` | Proyecto `farma-jyv-dev` |
| `npm run build` | `production` | `environment.production.ts` | Proyecto `farma-jyv` |

- Local: levantar antes los emuladores del backend (`npm run serve` en `backend-farma-jyv/functions`). El proyecto `demo-farmajyv` es a propósito: con prefijo `demo-` los SDK de Firebase nunca tocan recursos reales. `AuthService` llama a `connectAuthEmulator` solo si `environment.useEmulators`.
- `environment.dev-cloud.ts` usa la app web `famajyvPV-dev` de `farma-jyv-dev` (compartida por admin, clinic y pos).
- Deploy siempre con proyecto explícito: `npm run deploy:dev` (target `clinic` → sitio `farma-jyv-dev-clinic`) y `npm run deploy:prod` (→ `farma-jyv-clinic`). `npm run deploy` queda como alias de `deploy:prod`. Alias y targets en `.firebaserc`.
