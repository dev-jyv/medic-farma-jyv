// FullCalendar 7 trabaja sobre la API Temporal; el polyfill se instala antes de
// que cargue cualquier módulo del calendario.
import 'temporal-polyfill/global';
import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';

bootstrapApplication(App, appConfig).catch((err) => console.error(err));
