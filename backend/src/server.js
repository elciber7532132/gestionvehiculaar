
const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();

app.use(cors());
app.use(express.json());

app.get('/api/health', (_, res) => {
  res.json({
    ok: true,
    servicio: 'Funeraria Martínez',
    version: '2.1',
    modo: 'SIN BASE DE DATOS'
  });
});

app.use('/api/auth', require('./routes/auth'));
app.use('/api', require('./routes/api'));

const frontendPath = path.join(__dirname, '../../frontend');

app.use(express.static(frontendPath));

app.get('*', (_, res) => {
  res.sendFile(path.join(frontendPath, 'index.html'));
});

const port = process.env.PORT || 3000;

app.listen(port, '0.0.0.0', () => {
  console.log(`Funeraria Martínez funcionando en puerto ${port}`);
});
