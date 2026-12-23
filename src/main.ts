import { App } from './app';

const app = new App();
(window as unknown as { permesso: App }).permesso = app;
addEventListener('error', (e) => app.errors.push(String(e.message)));
addEventListener('unhandledrejection', (e) => app.errors.push(String(e.reason)));
void app.boot();
