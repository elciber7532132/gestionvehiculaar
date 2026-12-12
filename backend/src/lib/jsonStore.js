
const fs = require('fs');
const path = require('path');

const SOURCE_DATA = path.join(__dirname, '../data');
const DATA = process.env.DATA_DIR || SOURCE_DATA;

function ensure() {
  fs.mkdirSync(DATA, { recursive: true });

  // Copiar los datos iniciales una sola vez al disco persistente.
  if (DATA !== SOURCE_DATA && fs.existsSync(SOURCE_DATA)) {
    for (const file of fs.readdirSync(SOURCE_DATA)) {
      if (!file.endsWith('.json')) continue;

      const source = path.join(SOURCE_DATA, file);
      const destination = path.join(DATA, file);

      if (!fs.existsSync(destination)) {
        fs.copyFileSync(source, destination);
      }
    }
  }
}

function read(name, fallback = []) {
  ensure();
  const file = path.join(DATA, name);

  if (!fs.existsSync(file)) {
    fs.writeFileSync(file, JSON.stringify(fallback, null, 2));
    return fallback;
  }

  try {
    const result = JSON.parse(fs.readFileSync(file, 'utf8'));
    return Array.isArray(result) ? result : fallback;
  } catch (error) {
    console.error(`Error leyendo ${name}:`, error);
    throw error;
  }
}

function write(name, data) {
  ensure();
  fs.writeFileSync(
    path.join(DATA, name),
    JSON.stringify(data, null, 2),
    'utf8'
  );
  return data;
}

function nextId(rows) {
  return rows.reduce(
    (max, item) => Math.max(max, Number(item.id) || 0),
    0
  ) + 1;
}

module.exports = { read, write, nextId };
