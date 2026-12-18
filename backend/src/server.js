const express = require('express');
const cors = require('cors');
const path = require('path');
const { initDatabase } = require('./lib/jsonStore');

const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/health', (_, res) => {
  res.json({
    ok: true,
    servicio: 'Funeraria Martínez',
    version: '2.1',
    modo: 'POSTGRESQL'
  });
});

app.use('/api/auth', require('./routes/auth'));
app.use('/api', require('./routes/api'));

const frontendPath = path.join(__dirname, '../../frontend');
app.use(express.static(frontendPath));
app.get('*', (_, res) => res.sendFile(path.join(frontendPath, 'index.html')));

const port = Number(process.env.PORT) || 3000;

async function start() {
  try {
    // La aplicación no acepta solicitudes hasta que PostgreSQL esté inicializado.
    await initDatabase();

    app.listen(port, '0.0.0.0', () => {
      console.log(`Funeraria Martínez escuchando en el puerto ${port} | POSTGRESQL`);
    });
  } catch (error) {
    console.error('[STARTUP] No se pudo iniciar la aplicación:', error);
    process.exit(1);
  }
}

start();
