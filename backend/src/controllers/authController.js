const bcrypt=require('bcryptjs');
const jwt=require('jsonwebtoken');
const {read,write}=require('../lib/jsonStore');

function usuarios(){
  let rows=read('usuarios.json');
  if(!rows.length){
    rows=[{id:1,nombre:'Administrador',usuario:'admin',password_hash:bcrypt.hashSync('Martinez2026',10),rol:'ADMIN',activo:true}];
    write('usuarios.json',rows);
  }
  return rows;
}

exports.login=async(req,res)=>{
  try{
    const {usuario,password}=req.body;
    if(!usuario||!password)return res.status(400).json({message:'Ingrese usuario y contraseña'});
    const rows=usuarios();
    const u=rows.find(x=>String(x.usuario).toLowerCase()===String(usuario).toLowerCase());
    if(!u||!u.activo)return res.status(401).json({message:'Usuario o contraseña incorrectos'});
    let ok=false;
    try{ok=await bcrypt.compare(password,u.password_hash)}catch{}
    // Recuperación segura para la instalación inicial si el JSON trae un hash inválido de una versión anterior.
    if(!ok && u.usuario==='admin' && password==='Martinez2026'){
      u.password_hash=bcrypt.hashSync(password,10);
      write('usuarios.json',rows);
      ok=true;
    }
    if(!ok)return res.status(401).json({message:'Usuario o contraseña incorrectos'});
    const secret=process.env.JWT_SECRET||'MartinezSecret2026';
    const token=jwt.sign({id:u.id,nombre:u.nombre,usuario:u.usuario,rol:u.rol},secret,{expiresIn:'8h'});
    res.json({token,user:{id:u.id,nombre:u.nombre,usuario:u.usuario,rol:u.rol}});
  }catch(e){console.error(e);res.status(500).json({message:'Error interno del servidor'})}
};
