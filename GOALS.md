# GOALS.md

Objetivos del proyecto **FarmaJyV Consultorio** (`farma-jyv-clinic`). El "cómo" de la arquitectura vive en [CLAUDE.md](CLAUDE.md) y los hechos operativos en [MEMORY.md](MEMORY.md).

## Objetivo principal

Dar al consultorio médico anexo a la farmacia JyV una aplicación web para llevar el expediente clínico de sus pacientes y la agenda de citas. **Todos los datos vienen del backend de jyv** ([backend-farma-jyv](../backend-farma-jyv), Cloud Function `api`, prefijo `/v1`): esta app no habla con Firestore directamente, solo con la API y con Firebase Auth para el token.

## Objetivos funcionales

- **Padrón de pacientes** — alta, edición y búsqueda por nombre, folio (`EXP-000001`), teléfono, correo o CURP. Baja **lógica** (`PATCH` con `isActive: false`, y la lista los recupera con `includeInactive`), nunca borrado: el expediente se conserva. Alergias y padecimientos crónicos visibles de un golpe en la ficha, junto con tipo de sangre, contacto de emergencia y CURP (validada contra el formato de RENAPO).
- **Expediente clínico** — línea de tiempo de notas por paciente (consulta, seguimiento, laboratorio, imagenología, receta, nota libre) con motivo, signos vitales (IMC calculado en el servidor), diagnóstico, tratamiento y notas.
- **Subida de estudios y documentos** — adjuntar PDF o imagen (hasta 10 MB) a cada nota; tipos aceptados: PDF, JPEG, PNG y WebP (`ALLOWED_UPLOAD_MIME_TYPES`). Se guardan en Cloud Storage bajo `clinical/<patientId>/<recordId>/` y la URL de descarga se pide al momento de abrir el archivo (`GET .../attachments/:attachmentId/url`), no se persiste en el documento.

  > **Pendiente de seguridad.** Esa URL **no es firmada ni temporal**: `utils/storage.ts` devuelve un enlace de Firebase Storage con `firebaseStorageDownloadTokens`, que es público, no caduca y sigue sirviendo el archivo aunque al usuario se le quite el permiso `medicalRecords`. Para que la promesa de "acceso temporal" se cumpla hay que cambiarlo por `getSignedUrl({ action: 'read', expires })` en el backend.
- **Agenda de citas** — calendario mensual/semanal/diario/lista, con el horario de atención pintado, colores por estado y filtro por doctor. Agendar ofreciendo únicamente los huecos libres que calcula el backend, reagendar y mover el estado por su flujo (agendada → confirmada → en consulta → atendida; cancelada exige motivo; *no asistió* también es final). El horario y la rejilla los define el backend (`constants/clinic.ts`): zona `America/Mexico_City`, lunes a viernes 9:00–14:00 y 16:00–20:00, sábado 9:00–13:00, domingo cerrado, consulta de 30 min por defecto sobre rejilla de 15 min, y el calendario no puede pedir un rango mayor a 92 días por llamada.
- **Cierre de la consulta** — desde la cita en curso se captura la nota clínica y la cita queda enlazada a ella y marcada como atendida.
- **Panel del día** — citas de hoy, pendientes por atender, atendidas y la siguiente cita.
- **Acceso por rol** — el menú y los botones se filtran con las mismas áreas de permiso del backend (`patients`, `medicalRecords`, `appointments`, más `dashboard`, `uploads` y `doctor`): recepción agenda y ve el padrón pero **no** el expediente; el doctor ve todo lo clínico; el gerente de farmacia no entra al expediente. El corte fino lo marca el backend por endpoint, no por pantalla: `GET /v1/patients/:id/records` exige `medicalRecords:read` aunque la ficha del paciente vaya con `patients:read`.

## Objetivos no funcionales

- **La API es la autoridad.** El front replica reglas (transiciones de estado, tamaño y tipo de archivo, permisos, rangos de signos vitales) solo para no ofrecer acciones que terminarían en 400/403/409; nunca como sustituto de la validación del servidor. El backend valida con Zod y con multer (`limits: { fileSize: 10 MB, files: 1 }`) del lado del servidor.
- **Datos sensibles fuera del cliente.** `firestore.rules` niega lectura **y** escritura a `patients` / `medicalRecords` / `appointments` (no solo escritura: así un token de cajero no baja el expediente esquivando `medicalRecords:read`), y `storage.rules` niega el bucket completo, no solo `clinical/`. Todo pasa por la API con su permiso por área.
- **Zonas horarias explícitas.** Las horas viajan en ISO **con offset local**, no en UTC, para que el instante que eligió el usuario sea el que el backend compara contra el horario del consultorio.
- **Accesibilidad** — etiquetas asociadas, foco visible, `aria-*` en controles no nativos; objetivo WCAG AA como en el admin de la farmacia.
- **Español** — toda la interfaz y los mensajes; los errores que ya vienen traducidos del backend se muestran tal cual.

## Estado

Entregado 2026-08-04 (primera versión):

- Login con Firebase Auth + perfil desde `GET /v1/auth/me`; guards por sesión y por área de permiso.
- Pacientes: lista paginada en servidor con búsqueda, alta/edición, ficha con conteos, pestañas de expediente / citas / datos.
- Expediente: línea de tiempo, alta y edición de notas con signos vitales, subida y baja de adjuntos, vista global filtrable por tipo y periodo.
- Agenda: calendario FullCalendar 7 con selector de doctor, alta por clic en el día, huecos libres, reagendar, cambio de estado y captura de nota desde la cita.
- Panel del día.
- Credenciales reales del proyecto `farma-jyv` en `src/environments/environment*.ts`.
- Hosting: `firebase.json` (site `farma-jyv-clinic`, `public: dist/farma-jyv-clinic/browser`, rewrite SPA), `.firebaserc` con el target `clinic` y el script `npm run deploy`.

Entregado después (2026-08-04, segunda tanda):

- **Pruebas**: 32 casos de Vitest sobre `api.utils.ts` (sobre `{ data, meta }`, normalización de las tres formas de fecha, mensajes de error del backend, `toHttpParams`) y `date.utils.ts` (`YYYY-MM-DD` local, ISO con offset, `addDays`, `combineDateAndTime`). `npm test` pasa.
- **URL firmada para los adjuntos**: `utils/storage.ts` expone `getSignedFileUrl` (v4, `action: 'read'`, 15 min) y `getAttachmentUrl` la usa. El resto del backend (facturas, productos) sigue con `getFileUrl`, que no cambió. **Requiere que la cuenta de servicio de la Function tenga `roles/iam.serviceAccountTokenCreator`**; sin ese permiso `getSignedUrl` falla con `SigningError`.
- **Horario desde la API**: `GET /v1/appointments/settings` publica zona horaria, bloques de atención, duración por defecto, rejilla y tope de rango. El calendario arma `businessHours` y la franja visible con esa respuesta (cacheada con `shareReplay`), y el formulario de cita toma de ahí su duración por defecto. Ya no hay copia del horario en el front.
- **Impresión de receta**: ruta `/receta/:id` fuera del shell (`PrescriptionPrintComponent`), con botón *Imprimir* en cada nota tipo `prescription` de la línea de tiempo. Imprime paciente, folio, edad, alergias, diagnóstico, indicaciones y línea de firma del médico.

## Pendientes

- **Encabezado de la receta**: el nombre del consultorio va escrito a mano en `prescription-print.component.html`. Falta dirección, teléfono y cédula profesional del médico — el backend no los guarda todavía (no hay `clinicSettings` ni cédula en el perfil de usuario).
- **Vínculo con el cliente de la farmacia** — el backend guarda `customerId` en el paciente (`createPatientSchema`) y el modelo del front ya lo declara, pero ninguna pantalla lo captura ni lo muestra. Falta el buscador de cliente en el alta/edición y el enlace al historial de compras del POS.
- **Adjuntos por `POST /v1/uploads`** — el backend acepta también notas creadas con `attachments: [{ storagePath, fileName }]` ya subidos a Storage (área de permiso `uploads`). Hoy el front solo usa `POST /v1/medical-records/:id/attachments`; el otro camino serviría para adjuntar en el mismo guardado, sin la segunda ronda serial.
- **Área `doctor`** — existe como permiso y el backend expone `GET /v1/doctor` devolviendo `{ status: 'pending' }`: es un módulo aún sin construir del lado del servidor. No hay pantalla que dependa de él hasta que se defina.
- **Recordatorio de cita** por correo o WhatsApp. El backend ya trae `resend` y `services/email.service.ts`, pero sus plantillas (`emails/sales-report`, `emails/inventory-alerts`) y su único cron (`schedules/sales-reports.schedule.ts`) son de la farmacia: del consultorio no sale ningún correo todavía.
- **Horario por doctor** — el horario ya se sirve por API, pero sigue siendo uno solo para todo el consultorio y fijo en `constants/clinic.ts`. Para tenerlo por doctor hay que moverlo a una colección `clinicSettings` y darle a `getClinicSettings` (y a `getAvailability`) el `doctorId`; el front no cambia, ya lee lo que le devuelvan.

## No-objetivos (por ahora)

- Facturación y cobro de la consulta: eso vive en el POS de la farmacia (`farma-jyv-pos`).
- Receta electrónica con firma digital.
- Acceso del paciente (portal externo). El sistema es para el personal del consultorio.
- Lectura directa de Firestore desde el cliente: la app es 100 % API.
