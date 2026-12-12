const { read, write, nextId } = require('../lib/jsonStore');
const norm = s => String(s || '').trim().toUpperCase();

function stamp(r){ return `${String(r.fecha||'').slice(0,10)}T${String(r.hora||'00:00:00').slice(0,8)}`; }
function ordered(rows){ return [...rows].sort((a,b)=>stamp(a).localeCompare(stamp(b)) || Number(a.id)-Number(b.id)); }
function calculate(rows){
  const byVehicle = new Map();
  for(const r of ordered(rows)){
    const id=Number(r.vehiculo_id);
    if(!byVehicle.has(id)) byVehicle.set(id,null);
    const prev=byVehicle.get(id);
    r.recorrido=prev ? Math.max(0,Number((Number(r.km_actual)-Number(prev.km_actual)).toFixed(2))) : 0;
    r.consumo=r.recorrido>0&&Number(r.galones)>0?Number((r.recorrido/Number(r.galones)).toFixed(2)):null;
    byVehicle.set(id,r);
  }
  return rows;
}

exports.summary = (_,res) => {
  try{
    const vehiculos=read('vehiculos.json').filter(v=>v.activo!==false);
    const rows=calculate(read('abastecimientos.json'));
    const monthlyMap={}; const totals={}; const months=new Set();
    const vehicleMap=new Map(vehiculos.map(v=>[Number(v.id),v]));
    for(const r of rows){
      const v=vehicleMap.get(Number(r.vehiculo_id)); if(!v) continue;
      const plate=v.placa; const month=String(r.fecha||'').slice(0,7); if(!month) continue;
      months.add(month);
      const key=`${plate}|${month}`;
      monthlyMap[key]??={placa:plate,vehiculo_id:v.id,mes:month,km:0,galones:0,gasto:0,registros:0,combustibles:{}};
      const x=monthlyMap[key]; const gal=Number(r.galones)||0, gasto=Number(r.importe)||0, km=Number(r.recorrido)||0;
      x.km+=km; x.galones+=gal; x.gasto+=gasto; x.registros++;
      const fuel=norm(r.combustible)||'SIN DEFINIR'; x.combustibles[fuel]=(x.combustibles[fuel]||0)+gal;
      totals[plate]??={placa:plate,vehiculo_id:v.id,marca:v.marca||'',modelo:v.modelo||'',km:0,galones:0,gasto:0,registros:0,combustibles:{}};
      const t=totals[plate]; t.km+=km; t.galones+=gal; t.gasto+=gasto; t.registros++; t.combustibles[fuel]=(t.combustibles[fuel]||0)+gal;
    }
    const monthly=Object.values(monthlyMap).map(x=>({...x,consumo:x.galones>0?Number((x.km/x.galones).toFixed(2)):null,costoKm:x.km>0?Number((x.gasto/x.km).toFixed(4)):null})).sort((a,b)=>a.mes.localeCompare(b.mes)||a.placa.localeCompare(b.placa));
    const vehicleTotals=Object.values(totals).map(x=>({...x,consumo:x.galones>0?Number((x.km/x.galones).toFixed(2)):null,costoKm:x.km>0?Number((x.gasto/x.km).toFixed(4)):null,galonesPorKm:x.km>0?Number((x.galones/x.km).toFixed(5)):null}));
    const withData=vehicleTotals.filter(x=>x.registros>0);
    const byKm=[...withData].sort((a,b)=>a.km-b.km);
    const byGal=[...withData].sort((a,b)=>b.galones-a.galones);
    const byEfficiency=[...withData].filter(x=>x.km>0&&x.galones>0).sort((a,b)=>b.consumo-a.consumo);
    const byGuzzler=[...withData].filter(x=>x.km>0&&x.galones>0).sort((a,b)=>a.consumo-b.consumo);
    res.json({months:[...months].sort(),monthly,vehicleTotals,rankings:{leastKm:byKm[0]||null,mostGallons:byGal[0]||null,optimal:byEfficiency[0]||null,guzzler:byGuzzler[0]||null},events:read('flota_eventos.json').sort((a,b)=>String(b.fecha).localeCompare(String(a.fecha))||Number(b.id)-Number(a.id))});
  }catch(e){res.status(500).json({message:e.message})}
};

exports.events = (_,res) => { try { res.json(read('flota_eventos.json').sort((a,b)=>String(b.fecha).localeCompare(String(a.fecha))||Number(b.id)-Number(a.id))); } catch(e){res.status(500).json({message:e.message})} };
exports.addEvent = (req,res) => {
  try{
    const b=req.body; if(!b.vehiculo_id||!b.tipo||!b.fecha||!String(b.descripcion||'').trim()) throw Error('Completa vehículo, tipo, fecha y descripción.');
    const rows=read('flota_eventos.json'); const item={id:nextId(rows),vehiculo_id:Number(b.vehiculo_id),tipo:norm(b.tipo),fecha:String(b.fecha).slice(0,10),kilometraje:b.kilometraje?Number(b.kilometraje):null,descripcion:String(b.descripcion).trim(),taller:String(b.taller||'').trim(),costo:b.costo?Number(b.costo):0,estado:String(b.estado||'Pendiente').trim(),vencimiento:String(b.vencimiento||'').slice(0,10),documento:String(b.documento||'').trim()}; rows.push(item);write('flota_eventos.json',rows);res.status(201).json(item);
  }catch(e){res.status(400).json({message:e.message})}
};
exports.removeEvent=(req,res)=>{try{const rows=read('flota_eventos.json'),id=Number(req.params.id);if(!rows.some(x=>Number(x.id)===id))return res.status(404).json({message:'Registro no encontrado.'});write('flota_eventos.json',rows.filter(x=>Number(x.id)!==id));res.json({ok:true})}catch(e){res.status(400).json({message:e.message})}};
