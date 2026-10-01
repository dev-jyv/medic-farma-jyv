# MEMORY.md

Contexto persistente de **FarmaJyV Consultorio** (`farma-jyv-clinic`) para retomar trabajo rápido. Hechos derivados del código; actualízalo cuando cambien. Arquitectura en [CLAUDE.md](CLAUDE.md), objetivos en [GOALS.md](GOALS.md).

## Datos clave

- **Stack:** Angular **22.1** (standalone, signals, control flow nativo), PrimeNG **22** + preset propio sobre Aura (`@primeuix/themes` 3), Tailwind CSS **4** vía `@tailwindcss/postcss`, FullCalendar **7**, Firebase JS SDK **12** (solo `app` + `auth`).
- **Backend:** [backend-farma-jyv](../backend-farma-jyv) — NestJS sobre Cloud Function `api`, prefijo `/v1`. Proyecto Firebase `farma-jyv` (compartido con `farma-jyv-admin` y `farma-jyv-pos`).
- **`@angular/fire` no se usa**: su última estable soporta Angular 20 y esta app no lee Firestore. Se usa el SDK web directo para autenticar.
- **URLs de API:** dev `http://localhost:3000/v1` (`npm run dev` del backend), producción `https://us-central1-farma-jyv.cloudfunctions.net/api/v1`. Se cambian por `fileReplacements` de `angular.json`.
- **Hosting:** sitio `farma-jyv-clinic` → https://farma-jyv-clinic.web.app (`firebase.json` + `.firebaserc` → proyecto `farma-jyv`). Build a `dist/farma-jyv-clinic/browser`.
- **Auth SDK:** misma web app del proyecto `farma-jyv` que admin/POS (credenciales reales en `src/environments/*`).

## Comandos

```bash
npm start          # ng serve en localhost:4200
npm run build      # build de producción a dist/farma-jyv-clinic
npm run watch      # build de desarrollo en watch
npm test           # Vitest (sin especificaciones propias todavía)
npm run deploy     # build + deploy Hosting → farma-jyv-clinic.web.app
```

Para trabajar con datos reales hace falta el backend arriba: en `backend-farma-jyv/functions`, `npm run dev` (puerto 3000) o `npm run serve` (emuladores).

## Estructura

```
src/app/
  core/
    api/      api.utils.ts (unwrap + normalización de fechas), auth.interceptor.ts
    auth/     auth.service.ts (Firebase Auth + GET /auth/me), guards.ts
    layout/   shell.component.*, nav.config.ts
    theme/    clinic.preset.ts (paleta teal, distinta del POS)
  features/
    auth/            login.component.ts
    dashboard/       panel del día
    patients/        patient-list, patient-detail, components/patient-form, services/
    medical-records/ record-search, components/record-form + record-list, services/
    appointments/    calendar, components/appointment-form, services/
    errors/          forbidden.component.ts
  shared/
    models/   patient, medical-record, appointment, user, api (+ barrel)
    utils/    date.utils.ts (toYmd, toIsoWithOffset, combineDateAndTime)
```

## Rutas

| Ruta | Guard | Contenido |
|---|---|---|
| `/login` | `guestGuard` | Correo + contraseña |
| `/inicio` | `authGuard` | Panel del día |
| `/agenda` | `appointments:read` | Calendario |
| `/pacientes`, `/pacientes/:id` | `patients:read` | Padrón y ficha |
| `/expediente` | `medicalRecords:read` | Notas de todos los pacientes |
| `/sin-acceso` | `authGuard` | Pantalla de permiso insuficiente |

## Endpoints que consume

- `GET /auth/me` — perfil, rol y permisos (fuente de verdad, no los claims del token).
- `GET|POST /patients`, `GET|PATCH /patients/:id`, `GET /patients/:id/overview`, `GET /patients/:id/records`.
- `GET|POST /medical-records`, `GET|PATCH /medical-records/:id`, `POST /medical-records/:id/attachments` (multipart, campo `file`), `GET /medical-records/:id/attachments/:attachmentId/url`, `DELETE /medical-records/:id/attachments/:attachmentId`.
- `GET|POST /appointments`, `GET /appointments/calendar`, `GET /appointments/availability`, `GET /appointments/doctors`, `GET /appointments/:id`, `PATCH /appointments/:id`, `POST /appointments/:id/reschedule`, `POST /appointments/:id/status`.

## Convenciones que hay que recordar

- **Sobre de respuesta `{ data, meta? }`** y errores `{ error: { code, message } }`. Se desenvuelven en `core/api/api.utils.ts` (`unwrapEntity`, `unwrapList`, `getApiErrorMessage`); no reparsear por feature.
- **Fechas:** el backend serializa `Timestamp` como `{ _seconds, _nanoseconds }`; `toDate()` cubre eso, epoch y string ISO. Al enviar, `toYmd()` para fechas civiles (`YYYY-MM-DD`, lo que valida `isoDate` en Zod) y `toIsoWithOffset()` para instantes.
- **Componentes standalone, `ChangeDetectionStrategy.OnPush`, señales para estado, `input()`/`output()`, `inject()`**; control de flujo `@if`/`@for`, nunca `*ngIf`/`*ngFor`; sin `ngClass`/`ngStyle`. Formularios reactivos.
- **Diálogos:** patrón `[visible]` + `(closed)`/`(saved)`; el `effect()` del formulario repuebla al abrirse para no arrastrar datos del registro anterior.
- **PrimeNG 22:** `Chips` ya no existe → `p-inputtags`; `p-message` recibe el texto por contenido, no por `[text]`; `TagSeverity` es una unión cerrada (`'success' | 'secondary' | 'info' | 'warn' | 'danger' | 'contrast'`), así que los mapas de severidad se tipan con ella.
- **Controles no nulos:** dentro de `fb.nonNullable.group({...})` los controles creados con `this.fb.control<T>()` **sí** admiten `null`. Usar `this.fb.nonNullable.control<T>()` donde el payload exige valor.
- **FullCalendar 7** necesita `import 'temporal-polyfill/global'` antes que cualquier módulo del calendario (está al inicio de `main.ts`), un plugin de tema (`@fullcalendar/angular/themes/classic`) en `plugins`, y sus CSS globales en `styles.css`. El locale se importa de `fullcalendar/locales/es` (el subpath de `@fullcalendar/angular` no trae los datos).
- **Tailwind y PrimeNG conviven** por capas: `cssLayer: { name: 'primeng', order: 'theme, base, primeng' }` en `providePrimeNG` + `@layer theme, base, primeng` en `styles.css`, así las utilidades de Tailwind ganan.
- **La tabla de PrimeNG entrega filas como `any`**: los accesos tipados (mapas `Record<Union, string>`) se resuelven con un método del componente, no indexando en la plantilla.

## Permisos (espejo del backend)

`hasPermission()` en `shared/models/user.model.ts`: `write` implica `read` y el slug `admin` pasa por encima de todo. Roles del sistema: `admin` (todo), `doctor` (`patients`/`medicalRecords`/`appointments` write), `cashier` (`appointments` write + `patients` read), `manager` (todo lo operativo **menos** `medicalRecords`).

## Pendientes conocidos

- Sin pruebas propias (Vitest configurado). Empezar por `api.utils.ts` y `date.utils.ts`.
- El horario del consultorio está duplicado en `calendar.component.ts` (`businessHours`) y en `constants/clinic.ts` del backend. Si allá se vuelve configurable, exponerlo por API y consumirlo aquí.
- `sizeBytes` de un adjunto llega en `0` si la nota se creó apuntando a un archivo ya subido por `/v1/uploads`; la subida directa a la nota sí lo trae.
- El buscador de pacientes del formulario de cita consulta en cada tecleo (`completeMethod`); si el padrón crece, agregar debounce.
