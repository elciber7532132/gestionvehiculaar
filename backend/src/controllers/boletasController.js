const { v2: cloudinary } = require('cloudinary');
const { Readable } = require('stream');
const { read, write, flushWrites } = require('../lib/jsonStore');
function configured() {
  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) { const e = new Error('Configura CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY y CLOUDINARY_API_SECRET en Render.'); e.status=503; throw e; }
  cloudinary.config({cloud_name:CLOUDINARY_CLOUD_NAME,api_key:CLOUDINARY_API_KEY,api_secret:CLOUDINARY_API_SECRET,secure:true});
}
function uploadBuffer(file,id){return new Promise((resolve,reject)=>{const resource_type=file.mimetype==='application/pdf'?'raw':'image';const ext=file.originalname.split('.').pop().toLowerCase().replace(/[^a-z0-9]/g,'')||'bin';const stream=cloudinary.uploader.upload_stream({folder:'gestion-vehicular/boletas',resource_type,public_id:`abast-${id}-${Date.now()}-${Math.random().toString(36).slice(2,8)}.${ext}`,unique_filename:false,overwrite:false},(err,result)=>{if(err)return reject(err);resolve({id:result.public_id,nombre:file.originalname,url:result.secure_url,tipo:file.mimetype,bytes:file.size,subido_en:new Date().toISOString()});});Readable.from(file.buffer).pipe(stream);});}
exports.upload=async(req,res)=>{try{configured();const id=Number(req.params.id),rows=read('abastecimientos.json'),row=rows.find(x=>Number(x.id)===id);if(!row)return res.status(404).json({message:'Abastecimiento no encontrado.'});if(!req.files||!req.files.length)return res.status(400).json({message:'Selecciona al menos una foto o PDF.'});const files=[];for(const file of req.files)files.push(await uploadBuffer(file,id));row.boletas=[...(Array.isArray(row.boletas)?row.boletas:[]),...files];write('abastecimientos.json',rows);await flushWrites();res.json({ok:true,boletas:row.boletas});}catch(e){res.status(e.status||500).json({message:e.message||'No se pudieron subir los archivos.'});}};

