const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

const DATA = path.join(__dirname, '../data');
const KEYS = [
  'usuarios.json',
  'vehiculos.json',
  'conductores.json',
  'combustibles.json',
  'abastecimientos.json',
  'flota_eventos.json'
];
const cache = new Map();
const pending = new Map();
let pool;

function ensure() {
  fs.mkdirSync(DATA, { recursive: true });
}

function localRead(name, fallback = []) {
  ensure();
  const file = path.join(DATA, name);
  if (!fs.existsSync(file)) {
    fs.writeFileSync(file, JSON.stringify(fallback, null, 2));
    return fallback;
  }
  try {
    const value = JSON.parse(fs.readFileSync(file, 'utf8'));
    return Array.isArray(value) ? value : fallback;
  } catch {
    return fallback;
  }
}

async function initDatabase() {
  if (!process.env.DATABASE_URL) {
    throw new Error('Falta configurar DATABASE_URL en las variables de entorno de Render.');
  }

  pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
    max: 5,
    connectionTimeoutMillis: 15000,
    idleTimeoutMillis: 30000
  });

  await pool.query(`
    CREATE TABLE IF NOT EXISTS app_store (
      store_key TEXT PRIMARY KEY,
      store_value JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  // First deployment: migrate each existing JSON collection only if it is not
  // already present in PostgreSQL. Later deployments never overwrite cloud data.
  for (const key of KEYS) {
    const result = await pool.query('SELECT store_value FROM app_store WHERE store_key = $1', [key]);
    if (result.rowCount) {
      cache.set(key, result.rows[0].store_value);
    } else {
      const initialData = localRead(key, []);
      await pool.query(
        `INSERT INTO app_store (store_key, store_value) VALUES ($1, $2::jsonb)
         ON CONFLICT (store_key) DO NOTHING`,
        [key, JSON.stringify(initialData)]
      );
      const inserted = await pool.query('SELECT store_value FROM app_store WHERE store_key = $1', [key]);
      cache.set(key, inserted.rows[0]?.store_value ?? initialData);
      console.log(`[DB] Migrado ${key}: ${initialData.length} registros iniciales.`);
    }
  }

  console.log('[DB] PostgreSQL conectado y colecciones cargadas.');
}

function read(name, fallback = []) {
  if (cache.has(name)) return cache.get(name);
  // Local fallback is used only during development before DB initialization.
  if (!process.env.DATABASE_URL) return localRead(name, fallback);
  throw new Error(`La colección ${name} aún no está inicializada desde PostgreSQL.`);
}

function write(name, data) {
  cache.set(name, data);
  if (pool) {
    const previous = pending.get(name) || Promise.resolve();
    const current = previous
      .catch(() => {})
      .then(() => pool.query(
        `INSERT INTO app_store (store_key, store_value, updated_at)
         VALUES ($1, $2::jsonb, NOW())
         ON CONFLICT (store_key) DO UPDATE
         SET store_value = EXCLUDED.store_value, updated_at = NOW()`,
        [name, JSON.stringify(data)]
      ))
      .catch(error => console.error(`[DB] Error guardando ${name}:`, error.message));
    pending.set(name, current);
  } else if (!process.env.DATABASE_URL) {
    ensure();
    fs.writeFileSync(path.join(DATA, name), JSON.stringify(data, null, 2), 'utf8');
  }
  return data;
}

async function flushWrites() {
  await Promise.all([...pending.values()]);
}

function nextId(rows) {
  return rows.reduce((max, row) => Math.max(max, Number(row.id) || 0), 0) + 1;
}

module.exports = { read, write, nextId, initDatabase, flushWrites };
