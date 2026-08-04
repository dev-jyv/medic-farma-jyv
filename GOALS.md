# GOALS.md

Objetivos del proyecto **FarmaJyV Consultorio** (`farma-jyv-clinic`). El "cómo" de la arquitectura vive en [CLAUDE.md](CLAUDE.md) y los hechos operativos en [MEMORY.md](MEMORY.md).

## Objetivo principal

Dar al consultorio médico anexo a la farmacia JyV una aplicación web para llevar el expediente clínico de sus pacientes y la agenda de citas. **Todos los datos vienen del backend de jyv** ([backend-farma-jyv](../backend-farma-jyv), Cloud Function `api`, prefijo `/v1`): esta app no habla con Firestore directamente, solo con la API y con Firebase Auth para el token.

## Objetivos funcionales

- **Padrón de pacientes** — alta, edición y búsqueda por nombre, folio (`EXP-000001`), teléfono, correo o CURP. Baja **lógica**, nunca borrado: el expediente se conserva. Alergias y padecimientos crónicos visibles de un golpe en la ficha.
- **Expediente clínico** — línea de tiempo de notas por paciente (consulta, seguimiento, laboratorio, imagenología, receta, nota libre) con motivo, signos vitales (IMC calculado en el servidor), diagnóstico, tratamiento y notas.
- **Subida de estudios y documentos** — adjuntar PDF o imagen (hasta 10 MB) a cada nota; se guardan en Cloud Storage bajo `clinical/<patientId>/<recordId>/` y se abren con URL firmada temporal pedida al momento, no con un enlace público guardado.
- **Agenda de citas** — calendario mensual/semanal/diario/lista, con el horario de atención pintado, colores por estado y filtro por doctor. Agendar ofreciendo únicamente los huecos libres que calcula el backend, reagendar y mover el estado por su flujo (agendada → confirmada → en consulta → atendida; cancelada exige motivo).
- **Cierre de la consulta** — desde la cita en curso se captura la nota clínica y la cita queda enlazada a ella y marcada como atendida.
- **Panel del día** — citas de hoy, pendientes por atender, atendidas y la siguiente cita.
- **Acceso por rol** — el menú y los botones se filtran con las mismas áreas de permiso del backend (`patients`, `medicalRecords`, `appointments`): recepción agenda y ve el padrón pero **no** el expediente; el doctor ve todo lo clínico; el gerente de farmacia no entra al expediente.

## Objetivos no funcionales

- **La API es la autoridad.** El front replica reglas (transiciones de estado, tamaño de archivo, permisos) solo para no ofrecer acciones que terminarían en 400/403/409; nunca como sustituto de la validación del servidor.
- **Datos sensibles fuera del cliente.** Las reglas de Firestore/Storage niegan el acceso directo a `patients` / `medicalRecords` / `appointments` y al prefijo `clinical/`; todo pasa por la API con su permiso por área.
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

## Pendientes

- **Credenciales de Firebase**: `src/environments/environment*.ts` traen valores de relleno (`AIzaSyA-REEMPLAZAR`, `appId` en ceros). Copiar los reales del proyecto `farma-jyv` antes de correr contra el backend.
- **Hosting**: falta `firebase.json` con el target de hosting y el script `deploy` (el admin de farmacia usa `ng build --configuration production && firebase deploy --only hosting`).
- **Pruebas**: el proyecto trae Vitest configurado por el CLI pero sin especificaciones propias. Primeros candidatos: `api.utils.ts` (normalización de fechas del sobre `{ data }`) y `date.utils.ts` (ISO con offset).
- **Impresión de receta** — hoy la receta se captura como nota tipo `prescription`; falta el formato imprimible.
- **Recordatorio de cita** por correo o WhatsApp (el backend ya tiene Resend para reportes).
- **Horario por doctor** — el backend lo tiene fijo en `constants/clinic.ts`; cuando se vuelva configurable, el calendario debe leerlo de la API en vez de repetirlo en `calendarOptions`.

## No-objetivos (por ahora)

- Facturación y cobro de la consulta: eso vive en el POS de la farmacia (`farma-jyv-pos`).
- Receta electrónica con firma digital.
- Acceso del paciente (portal externo). El sistema es para el personal del consultorio.
- Lectura directa de Firestore desde el cliente: la app es 100 % API.
