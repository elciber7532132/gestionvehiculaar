const {read,write,nextId}=require('../lib/jsonStore');
const norm=s=>String(s||'').trim().toUpperCase();
function veh(){return read('vehiculos.json')};function cond(){return read('conductores.json')};function fuels(){return read('combustibles.json')};
exports.vehiculos=(_,res)=>{try{res.json(veh().filter(x=>x.activo!==false).sort((a,b)=>String(a.placa).localeCompare(String(b.placa))))}catch(e){res.status(500).json({message:e.message})}};
exports.conductores=(_,res)=>res.json(cond().filter(x=>x.activo!==false).sort((a,b)=>String(a.nombre).localeCompare(String(b.nombre))));
exports.combustibles=(_,res)=>res.json(fuels().filter(x=>x.activo!==false).sort((a,b)=>Number(a.id)-Number(b.id)));
exports.addVehiculo=(req,res)=>{try{const b=req.body,placa=norm(b.placa);if(!placa)return res.status(400).json({message:'La placa es obligatoria.'});let rows=veh();if(rows.some(x=>x.activo!==false&&norm(x.placa)===placa))return res.status(400).json({message:'La placa ya existe.'});let permitidos=Array.isArray(b.combustibles)?b.combustibles.map(norm).filter(Boolean):[];if(!permitidos.length&&b.combustible)permitidos=[norm(b.combustible)];const fset=new Set(fuels().filter(x=>x.activo!==false).map(x=>norm(x.codigo)));permitidos=permitidos.filter(x=>fset.has(x));const item={id:nextId(rows),placa,marca:b.marca||'',modelo:b.modelo||'',anio:b.anio?Number(b.anio):null,tipo:b.tipo||'Vehículo',combustibles:permitidos,combustible:permitidos[0]||null,activo:true};rows.push(item);write('vehiculos.json',rows);res.status(201).json(item)}catch(e){res.status(400).json({message:e.message})}};
exports.updateVehiculo=(req,res)=>{try{let rows=veh(),i=rows.findIndex(x=>Number(x.id)===Number(req.params.id));if(i<0)return res.status(404).json({message:'Vehículo no encontrado.'});const b=req.body,permitidos=Array.isArray(b.combustibles)?b.combustibles.map(norm).filter(Boolean):(b.combustible?[norm(b.combustible)]:rows[i].combustibles||[]);rows[i]={...rows[i],placa:norm(b.placa||rows[i].placa),marca:b.marca??rows[i].marca,modelo:b.modelo??rows[i].modelo,anio:b.anio?Number(b.anio):rows[i].anio,tipo:b.tipo??rows[i].tipo,combustibles:[...new Set(permitidos)],combustible:permitidos[0]||null};write('vehiculos.json',rows);res.json(rows[i])}catch(e){res.status(400).json({message:e.message})}};
exports.removeVehiculo=(req,res)=>{let rows=veh(),i=rows.findIndex(x=>Number(x.id)===Number(req.params.id));if(i<0)return res.status(404).json({message:'Vehículo no encontrado.'});rows[i].activo=false;write('vehiculos.json',rows);res.json({ok:true})};
exports.addConductor=(req,res)=>{let rows=cond(),nombre=String(req.body.nombre||'').trim();if(!nombre)return res.status(400).json({message:'El nombre es obligatorio.'});if(rows.some(x=>x.activo!==false&&String(x.nombre).toLowerCase()===nombre.toLowerCase()))return res.status(400).json({message:'El conductor ya existe.'});const item={id:nextId(rows),nombre,documento:req.body.documento||'',telefono:req.body.telefono||'',activo:true};rows.push(item);write('conductores.json',rows);res.status(201).json(item)};
exports.removeConductor=(req,res)=>{let rows=cond(),i=rows.findIndex(x=>Number(x.id)===Number(req.params.id));if(i<0)return res.status(404).json({message:'Conductor no encontrado.'});rows[i].activo=false;write('conductores.json',rows);res.json({ok:true})};
exports.addCombustible=(req,res)=>{let rows=fuels(),codigo=norm(req.body.codigo),nombre=String(req.body.nombre||'').trim();if(!codigo||!nombre)return res.status(400).json({message:'Código y nombre son obligatorios.'});if(rows.some(x=>x.activo!==false&&norm(x.codigo)===codigo))return res.status(400).json({message:'El combustible ya existe.'});const item={id:nextId(rows),codigo,nombre,precio_referencia:Number(req.body.precio_referencia||0),unidad:req.body.unidad||'GALÓN',activo:true};rows.push(item);write('combustibles.json',rows);res.status(201).json(item)};
exports.removeCombustible=(req,res)=>{let rows=fuels(),i=rows.findIndex(x=>Number(x.id)===Number(req.params.id));if(i<0)return res.status(404).json({message:'Combustible no encontrado.'});rows[i].activo=false;write('combustibles.json',rows);res.json({ok:true})};
exports.updateCombustible=(req,res)=>{try{let rows=fuels(),i=rows.findIndex(x=>Number(x.id)===Number(req.params.id));if(i<0)return res.status(404).json({message:'Combustible no encontrado.'});const b=req.body,codigo=norm(b.codigo||rows[i].codigo),nombre=String(b.nombre??rows[i].nombre).trim();if(!codigo||!nombre)return res.status(400).json({message:'Código y nombre son obligatorios.'});if(rows.some((x,j)=>j!==i&&x.activo!==false&&norm(x.codigo)===codigo))return res.status(400).json({message:'El código ya existe.'});rows[i]={...rows[i],codigo,nombre,precio_referencia:Number(b.precio_referencia??rows[i].precio_referencia),unidad:b.unidad||rows[i].unidad||'GALÓN'};write('combustibles.json',rows);res.json(rows[i])}catch(e){res.status(400).json({message:e.message})}};
exports.dashboard=(_,res)=>{
  try{
    const abastecimientos=read('abastecimientos.json');
    const vehiculos=veh().filter(x=>x.activo!==false);
    const monthlyMap={};
    const byFuelMap={};
    const byVehicleMap={};
    const dailyMap={};
    let totalGal=0,totalGasto=0,totalKm=0;
    const vehicleById=new Map(veh().map(v=>[Number(v.id),v]));

    for(const r of abastecimientos){
      const gal=Number(r.galones)||0, gasto=Number(r.importe)||0, km=Number(r.recorrido)||0;
      totalGal+=gal; totalGasto+=gasto; totalKm+=km;
      const mes=String(r.fecha||'').slice(0,7);
      if(mes){ monthlyMap[mes]??={mes,gasto:0,galones:0,km:0,registros:0}; monthlyMap[mes].gasto+=gasto; monthlyMap[mes].galones+=gal; monthlyMap[mes].km+=km; monthlyMap[mes].registros++; }
      const fuel=norm(r.combustible)||'SIN DEFINIR';
      byFuelMap[fuel]??={combustible:fuel,galones:0,gasto:0,km:0,registros:0}; byFuelMap[fuel].galones+=gal; byFuelMap[fuel].gasto+=gasto; byFuelMap[fuel].km+=km; byFuelMap[fuel].registros++;
      const v=vehicleById.get(Number(r.vehiculo_id)); const plate=v?.placa||'SIN PLACA';
      byVehicleMap[plate]??={placa:plate,galones:0,gasto:0,km:0,registros:0,consumo:null}; byVehicleMap[plate].galones+=gal; byVehicleMap[plate].gasto+=gasto; byVehicleMap[plate].km+=km; byVehicleMap[plate].registros++;
      const day=String(r.fecha||'').slice(0,10);
      if(day){ dailyMap[day]??={fecha:day,gasto:0,galones:0,km:0,registros:0}; dailyMap[day].gasto+=gasto; dailyMap[day].galones+=gal; dailyMap[day].km+=km; dailyMap[day].registros++; }
    }
    const monthly=Object.values(monthlyMap).sort((a,b)=>a.mes.localeCompare(b.mes)).map(x=>({...x,consumo:x.galones>0?Number((x.km/x.galones).toFixed(2)):null,galonesPorKm:x.km>0?Number((x.galones/x.km).toFixed(5)):null}));
    const byFuel=Object.values(byFuelMap).sort((a,b)=>b.gasto-a.gasto).map(x=>({...x,consumo:x.galones>0?Number((x.km/x.galones).toFixed(2)):null}));
    const byVehicle=Object.values(byVehicleMap).sort((a,b)=>b.km-a.km).map(x=>({...x,consumo:x.galones>0?Number((x.km/x.galones).toFixed(2)):null,galonesPorKm:x.km>0?Number((x.galones/x.km).toFixed(5)):null,costoKm:x.km>0?Number((x.gasto/x.km).toFixed(4)):null}));
    const daily=Object.values(dailyMap).sort((a,b)=>a.fecha.localeCompare(b.fecha)).map(x=>({...x,consumo:x.galones>0?Number((x.km/x.galones).toFixed(2)):null,galonesPorKm:x.km>0?Number((x.galones/x.km).toFixed(5)):null}));
    const now=new Date(),ym=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
    const gastoMes=monthlyMap[ym]?.gasto||0;
    res.json({registros:abastecimientos.length,vehiculos:vehiculos.length,galones:Number(totalGal.toFixed(3)),gastoTotal:Number(totalGasto.toFixed(2)),kmRecorridos:Number(totalKm.toFixed(2)),gastoMes:Number(gastoMes.toFixed(2)),monthly,byFuel,byVehicle,daily});
  }catch(e){res.status(500).json({message:e.message})}
};
