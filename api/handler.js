// Lazy startup allows configuration/connection errors to return JSON instead of a platform error page.
let backend;
export default async function handler(req,res){
  try{
    backend ||= import('../server.mjs');
    const {default:handle}=await backend;
    return await handle(req,res);
  }catch(error){
    backend=undefined;
    console.error('Sports HQ initialization failed:',error.code||error.name, /^Missing environment variable:|^Missing DB_HOST|^DATA_ENCRYPTION_KEY|^Invalid DB_PORT|^Set ADMIN_PASSWORD/.test(error.message)?error.message:'Check connection, TLS and database permissions');
    if(!res.headersSent){res.statusCode=503;res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');res.end(JSON.stringify({error:'Database or server configuration unavailable. Check the Vercel runtime logs.'}));}
  }
}
