const { read, write, nextId } = require('../lib/jsonStore');

const norm = (s) => String(s || '').trim().toUpperCase();

function stamp(row) {
  return `${String(row.fecha || '').slice(0, 10)}T${String(row.hora || '00:00:00').slice(0, 8)}`;
}

function ordered(rows) {
  return [...rows].sort((a, b) => stamp(a).localeCompare(stamp(b)) || Number(a.id) - Number(b.id));
}

function daysBetween(a, b) {
  const d1 = new Date(`${a}T00:00:00`);
  const d2 = new Date(`${b}T00:00:00`);
  const diff = Math.round((d2 - d1) / 86400000);
  return Math.max(1, diff || 1);
}

function recalcVehicle(rows, vehiculoId) {
  const same = ordered(rows.filter(r => Number(r.vehiculo_id) === Number(vehiculoId)));
  let prev = null;

  for (const r of same) {
    const km = Number(r.km_actual);
    const gal = Number(r.galones);
    const price = Number(r.precio_galon);

    r.km_anterior = prev ? Number(prev.km_actual) : null;
    const delta = prev ? Number((km - Number(prev.km_actual)).toFixed(2)) : 0;
    const odometerIssue = Boolean(prev && delta < 0);
    r.recorrido = prev ? (odometerIssue ? null : delta) : 0;
    r.dias_desde_anterior = prev ? daysBetween(String(prev.fecha).slice(0, 10), String(r.fecha).slice(0, 10)) : null;
    r.km_por_dia = prev && r.recorrido > 0 ? Number((r.recorrido / r.dias_desde_anterior).toFixed(2)) : null;
    r.consumo = r.recorrido > 0 && gal > 0 ? Number((r.recorrido / gal).toFixed(2)) : null;
    r.galones_por_km = r.recorrido > 0 && gal > 0 ? Number((gal / r.recorrido).toFixed(5)) : null;
    const totalPagado = Number(r.importe ?? (gal * price));
    r.costo_km = r.recorrido > 0 && totalPagado > 0 ? Number((totalPagado / r.recorrido).toFixed(4)) : null;
    r.estado = odometerIssue ? 'Revisar kilometraje' : (r.recorrido > 0 ? 'Calculado' : 'Sin recorrido');
    prev = r;
  }
  return rows;
}

function recalcAll(rows) {
  const ids = [...new Set(rows.map(r => Number(r.vehiculo_id)).filter(Number.isFinite))];
  for (const id of ids) recalcVehicle(rows, id);
  return rows;
}

function catalog() {
  return {
    vehiculos: read('vehiculos.json'),
    conductores: read('conductores.json')
  };
}

function enrich(rows) {
  const { vehiculos, conductores } = catalog();
  return ordered(rows).reverse().map(r => {
    const v = vehiculos.find(x => Number(x.id) === Number(r.vehiculo_id));
    const c = conductores.find(x => Number(x.id) === Number(r.conductor_id));
    return {
      ...r,
      placa: v?.placa || '—',
      marca: v?.marca || '',
      modelo: v?.modelo || '',
      vehiculo_combustibles: v?.combustibles || (v?.combustible ? [v.combustible] : []),
      conductor: c?.nombre || '—'
    };
  });
}

exports.list = (req, res) => {
  try {
    const rows = recalcAll(read('abastecimientos.json'));
    write('abastecimientos.json', rows);
    res.json(enrich(rows));
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

function build(reqBody, rows, id) {
  const b = reqBody;
  const km = Number(b.km_actual);
  const g = Number(b.galones);
  const fuel = norm(b.combustible);

  if (!b.vehiculo_id || !b.conductor_id || !b.fecha || !fuel || !Number.isFinite(km) || km < 0 || !Number.isFinite(g) || g <= 0) {
    throw Error('Completa correctamente vehículo, conductor, fecha, KM, combustible y galones.');
  }

  const vehiculos = read('vehiculos.json');
  const v = vehiculos.find(x => Number(x.id) === Number(b.vehiculo_id) && x.activo !== false);
  if (!v) throw Error('Vehículo no válido.');

  const allowed = (Array.isArray(v.combustibles) && v.combustibles.length ? v.combustibles : [v.combustible])
    .filter(Boolean).map(norm);
  if (allowed.length && !allowed.includes(fuel)) {
    throw Error(`El vehículo ${v.placa} no tiene autorizado ${fuel}.`);
  }

  const fuels = read('combustibles.json');
  const f = fuels.find(x => x.activo !== false && norm(x.codigo) === fuel);
  let price = Number(b.precio_galon);
  if (!Number.isFinite(price) || price <= 0) price = Number(f?.precio_referencia || 0);
  if (price <= 0) throw Error('El precio por galón debe ser mayor que 0.');

  const currentId = id ? Number(id) : null;
  const sameVehicle = rows.filter(x => Number(x.vehiculo_id) === Number(b.vehiculo_id) && Number(x.id) !== currentId);
  const target = { fecha: String(b.fecha).slice(0, 10), hora: b.hora || '00:00:00', id: currentId || Number.MAX_SAFE_INTEGER };
  const chronological = ordered(sameVehicle);
  const prev = chronological.filter(x => stamp(x) < stamp(target)).pop() || null;
  const next = chronological.find(x => stamp(x) > stamp(target)) || null;
  const prevKm = prev ? Number(prev.km_actual) : null;
  const nextKm = next ? Number(next.km_actual) : null;

  if (prevKm !== null && km < prevKm) {
    throw Error(`El KM actual (${km}) no puede ser menor que el KM anterior (${prevKm}) del ${String(prev.fecha).slice(0, 10)}.`);
  }
  if (nextKm !== null && km > nextKm) {
    throw Error(`El KM actual (${km}) no puede superar los ${nextKm} km del siguiente registro (${String(next.fecha).slice(0, 10)}). Revisa la fecha o el kilometraje de la boleta.`);
  }

  const importe_combustible = Number((g * price).toFixed(2));
  const monto_adicional = Number(b.monto_adicional ?? 0);
  if (!Number.isFinite(monto_adicional) || monto_adicional < 0) throw Error('El monto adicional no puede ser negativo.');
  const importe = Number((importe_combustible + monto_adicional).toFixed(2));
  const old = currentId ? rows.find(x => Number(x.id) === currentId) || {} : {};

  return {
    ...old,
    id: currentId || nextId(rows),
    vehiculo_id: Number(b.vehiculo_id),
    conductor_id: Number(b.conductor_id),
    fecha: String(b.fecha).slice(0, 10),
    hora: String(b.hora || '').slice(0, 8),
    km_actual: km,
    combustible: fuel,
    galones: g,
    precio_galon: price,
    importe_combustible,
    monto_adicional: Number(monto_adicional.toFixed(2)),
    importe,
    n_factura: b.n_factura || '',
    n_ticket: b.n_ticket || '',
    n_boleta: b.n_boleta || '',
    descripcion: b.descripcion || '',
    creado_por: b.creado_por || null
  };
}

exports.create = (req, res) => {
  try {
    let rows = read('abastecimientos.json');
    if (req.body.n_ticket && rows.some(x => x.n_ticket && String(x.n_ticket).toLowerCase() === String(req.body.n_ticket).toLowerCase())) {
      throw Error('El N° de ticket ya existe.');
    }
    const item = build(req.body, rows);
    rows.push(item);
    rows = recalcAll(rows);
    write('abastecimientos.json', rows);
    res.status(201).json(enrich(rows).find(x => Number(x.id) === item.id));
  } catch (e) {
    res.status(400).json({ message: e.message });
  }
};

exports.update = (req, res) => {
  try {
    let rows = read('abastecimientos.json');
    const id = Number(req.params.id);
    const old = rows.find(x => Number(x.id) === id);
    if (!old) return res.status(404).json({ message: 'Registro no encontrado.' });

    if (req.body.n_ticket && rows.some(x => Number(x.id) !== id && x.n_ticket && String(x.n_ticket).toLowerCase() === String(req.body.n_ticket).toLowerCase())) {
      throw Error('El N° de ticket ya existe.');
    }

    const item = build(req.body, rows, id);
    rows = rows.filter(x => Number(x.id) !== id);
    rows.push(item);
    rows = recalcAll(rows);
    write('abastecimientos.json', rows);
    res.json(enrich(rows).find(x => Number(x.id) === id));
  } catch (e) {
    res.status(400).json({ message: e.message });
  }
};

exports.remove = (req, res) => {
  try {
    const rows = read('abastecimientos.json');
    const id = Number(req.params.id);
    if (!rows.some(x => Number(x.id) === id)) return res.status(404).json({ message: 'Registro no encontrado.' });
    const next = recalcAll(rows.filter(x => Number(x.id) !== id));
    write('abastecimientos.json', next);
    res.json({ ok: true });
  } catch (e) {
    res.status(400).json({ message: e.message });
  }
};
