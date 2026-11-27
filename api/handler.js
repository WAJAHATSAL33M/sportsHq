// Lazy startup exposes safe diagnostic categories in runtime logs, not credentials.
let backend;
function safeDiagnostic(error){
  const message=String(error?.message||'');
  const code=String(error?.code||'').replace(/[^a-zA-Z0-9_]/g,'').slice(0,80)||'NO_ERROR_CODE';
  const stage=String(error?.startupStage||'configuration or module initialization').replace(/[^a-zA-Z0-9 _-]/g,'').slice(0,100);
  let detail='Unknown startup failure; inspect the categorized stage.';
  if(/^Missing environment variable:|^Missing DB_HOST|^DATA_ENCRYPTION_KEY|^Invalid DB_PORT|^Set ADMIN_PASSWORD/.test(message))detail=message;
  else if(code==='ER_ACCESS_DENIED_ERROR')detail='MySQL rejected username, password or source host.';
  else if(code==='ER_DBACCESS_DENIED_ERROR'||code==='ER_TABLEACCESS_DENIED_ERROR')detail='Database user lacks required privileges.';
  else if(code==='ER_BAD_DB_ERROR')detail='Database name was not found.';
  else if(/does not support secure connection|no ssl support/i.test(message)||code==='HANDSHAKE_NO_SSL_SUPPORT')detail='Database server does not advertise TLS support. Do not disable TLS for sensitive data.';
  else if(/self.signed|unable to verify|unable to get local issuer|certificate chain/i.test(message))detail='Untrusted TLS certificate chain. Configure the database provider CA.';
  else if(/certificate.*expired|cert_has_expired/i.test(message))detail='Database TLS certificate has expired.';
  else if(/hostname|altname|does not match certificate/i.test(message)||code==='ERR_TLS_CERT_ALTNAME_INVALID')detail='TLS hostname mismatch. Use the hostname matching the provider certificate.';
  else if(/ssl|tls|certificate|secure context/i.test(message)||code==='HANDSHAKE_SSL_ERROR')detail='TLS negotiation failed. Verify provider TLS support, hostname and trusted CA.';
  else if(['ECONNREFUSED','ETIMEDOUT','ENOTFOUND','EHOSTUNREACH'].includes(code))detail='Database network connection failed. Verify remote host, port, allowlist and firewall.';
  else if(code==='ER_PARSE_ERROR')detail='Database rejected schema SQL. Check MySQL/MariaDB version and schema compatibility.';
  else if(/pool is closed|connection lost|connection.*closed/i.test(message))detail='Database connection was closed unexpectedly.';
  else if(/cannot find (package|module)|module not found/i.test(message))detail='A required module is missing from the deployment.';
  else if(/unsupported|not supported/i.test(message))detail='An unsupported database or runtime feature was encountered.';
  return {stage,code,detail};
}
export default async function handler(req,res){
  try{
    backend ||= import('../server.mjs');
    const {default:handle}=await backend;
    return await handle(req,res);
  }catch(error){
    backend=undefined;
    const diagnostic=safeDiagnostic(error);
    console.error('Sports HQ initialization failed:',JSON.stringify(diagnostic));
    if(!res.headersSent){res.statusCode=503;res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');res.end(JSON.stringify({error:'Database or server configuration unavailable. Check the Vercel runtime logs.'}));}
  }
}
