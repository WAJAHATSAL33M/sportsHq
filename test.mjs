import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
test('Registration, role isolation, duplicate checks, issue resolution, replacement and card issuance',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'sports-test-')),port=17143,base='http://127.0.0.1:'+port;
 const env={...process.env,DATA_DIR:dir,PORT:String(port),ADMIN_PASSWORD:'Test-Only-Strong-Password'};for(const k of ['DB_HOST','DB_PORT','DB_NAME','DB_USER','DB_PASSWORD','DB_SSL_CA','VERCEL'])delete env[k];
 const proc=spawn(process.execPath,['server.mjs'],{env,stdio:'ignore'});
 const pic='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2Z8AAAAASUVORK5CYII=';
 const call=async(path,body,cookie='')=>{let r=await fetch(base+'/api/'+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json',Cookie:cookie},body:body===undefined?undefined:JSON.stringify(body)});return {status:r.status,data:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]}};
 try{
  for(let i=0;i<50;i++){try{await call('sports');break}catch{await delay(100)}}
  const {data:sports}=await call('sports');assert.equal(sports.length,12);assert.equal(sports.find(x=>x.name==='Snooker').active,0);
  let admin=(await call('login',{username:'admin',password:'Test-Only-Strong-Password'})).cookie;assert.ok(admin);
  for(const [username,role] of [['finance','FINANCE_OFFICER'],['verify','VERIFICATION_OFFICER'],['issue','CARD_ISSUANCE_OFFICER']])assert.equal((await call('users',{username,role,password:'Test-Only-Staff-Password'},admin)).status,200);
  const login=async username=>(await call('login',{username,password:'Test-Only-Staff-Password'})).cookie;
  let finance=await login('finance'),verify=await login('verify'),issue=await login('issue');
  let payload={university:'Example University',team:'Falcons',ambassador:'',sport:sports.find(s=>s.name==='Ludo').id,transaction:'TX123',receipt:pic,consent:true,players:[{name:'Test One',cnic:'11111-1111111-1',phone:'03000000000',photo:pic},{name:'Test Two',cnic:'22222-2222222-2',phone:'03000000001',photo:pic}]};
  let r=await call('register',payload);assert.equal(r.status,201,JSON.stringify(r));let reg=r.data;
  assert.equal((await call('register',payload)).status,400);
  assert.equal((await call('registrations')).status,401);
  let records=(await call('registrations',undefined,verify)).data,p=records[0].players[0].id;
  assert.equal(records[0].players[0].cnic,'1111111111111');
  const photo=await fetch(base+'/api/file/'+records[0].players[0].photo_id,{headers:{Cookie:verify}});assert.equal(photo.status,200);assert.deepEqual(Buffer.from(await photo.arrayBuffer()),Buffer.from(pic.split(',')[1],'base64'));
  assert.equal((await call('registrations',undefined,issue)).data[0].players[0].cnic,undefined);
  assert.equal((await call('card',{id:p,serial:'C001'},issue)).status,400);
  assert.equal((await call('payment',{id:reg.id,status:'Verified'},verify)).status,403);
  assert.equal((await call('payment',{id:reg.id,status:'Verified'},finance)).status,200);
  assert.equal((await call('issue',{reg_id:reg.id,player_id:p,category:'CNIC mismatch',description:'Needs review'},verify)).status,200);
  assert.equal((await call('verify',{id:p,checklist:true},verify)).status,400);
  let q=(await call('issues',undefined,admin)).data[0];
  assert.equal((await call('resolve',{id:q.id,note:'Identity checked'},admin)).status,200);
  assert.equal((await call('verify',{id:p,checklist:true},issue)).status,403);
  assert.equal((await call('verify',{id:p,checklist:true},verify)).status,200);
  assert.equal((await call('card',{id:p,serial:'C001'},verify)).status,403);
  const claims=await Promise.all([call('card',{id:p,serial:'C001'},issue),call('card',{id:p,serial:'C002'},issue)]);assert.deepEqual(claims.map(x=>x.status).sort(),[200,400]);
  let tracked=(await call('track',reg)).data;assert.equal(tracked.players[0].issued,true);assert.equal(tracked.players[0].cnic,undefined);
  assert.equal((await call('track',{id:reg.id,token:'wrong'})).status,404);
  assert.equal((await call('replacement/request',{...reg,player:p,reason:'Unavailable',newPlayer:{name:'Replacement',cnic:'3333333333333',phone:'03000000002',photo:pic}})).status,200);
  let repl=(await call('replacements',undefined,admin)).data[0];assert.equal((await call('replacement/decision',{id:repl.id,status:'Approved'},admin)).status,200);
  tracked=(await call('track',reg)).data;assert.equal(tracked.players.length,2);assert.equal(tracked.players.find(x=>x.name==='Replacement').status,'Pending');assert.equal(tracked.players.find(x=>x.name==='Replacement').issued,false);
  assert.ok((await call('audit',undefined,admin)).data.length>=8)
 }finally{proc.kill();await new Promise(r=>proc.on('exit',r));rmSync(dir,{recursive:true,force:true})}
})
