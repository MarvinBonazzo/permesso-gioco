import { App } from './app';
import { PROVE } from './prove';

const app = new App();
if (PROVE) (window as unknown as { permesso: App }).permesso = app;
addEventListener('error', (e) => app.errors.push(String(e.message)));
addEventListener('unhandledrejection', (e) => app.errors.push(String(e.reason)));
void app.boot();
