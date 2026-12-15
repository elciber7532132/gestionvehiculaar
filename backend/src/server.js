const cors = require('cors');
const express = require('express');
const cors = require('cors');
const path = require('path');
const { initDatabase, flushWrites } = require('./lib/jsonStore');

const app = express();
app.use(cors({
    origin: [
        'https://gestionvehiculaar-frontend-jay7.vercel.app'
    ],
    credentials: true
}));

app.use(express.json({ limit: '10mb' }));

app.get('/api/health', async (_, res) => {
  res.json({
    ok: true,
    servicio: 'Funeraria Martínez',
    version: '2.2',
    modo: process.env.DATABASE_URL ? 'POSTGRESQL' : 'LOCAL JSON'
  });
});

app.use('/api/auth', require('./routes/auth'));
app.use('/api', require('./routes/api'));

const frontendPath = path.join(__dirname, '../../frontend');
app.use(express.static(frontendPath));
app.get('*', (_, res) => res.sendFile(path.join(frontendPath, 'index.html')));

const port = Number(process.env.PORT) || 3000;

async function start() {
  if (process.env.DATABASE_URL) {
    await initDatabase();
  } else {
    console.warn('[DB] DATABASE_URL no configurada. Se utilizarán archivos JSON locales.');
  }
  app.listen(port, '0.0.0.0', () => {
    console.log(`Funeraria Martínez escuchando en puerto ${port}`);
  });
}

async function shutdown(signal) {
  console.log(`${signal}: guardando operaciones pendientes...`);
  try { await flushWrites(); } catch (error) { console.error(error); }
  process.exit(0);
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

start().catch(error => {
  console.error('[STARTUP] No se pudo iniciar el servidor:', error);
  process.exit(1);
});
