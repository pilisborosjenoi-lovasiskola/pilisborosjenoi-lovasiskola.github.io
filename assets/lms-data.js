// Adatréteg: Supabase (éles) vagy localStorage (demó), ugyanazzal a felülettel.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './lms-config.js?v=202612021413';

const LIVE = !!(SUPABASE_URL && SUPABASE_ANON_KEY);
export const MODE = LIVE ? 'live' : 'demo';
const EMAIL_DOMAIN = 'lovas.pilisborosjenoilovasiskola.hu';
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function normCode(s){ return String(s||'').trim().toUpperCase().replace(/\s+/g,'').replace(/[–—]/g,'-'); }
function deaccent(s){ return s.normalize('NFD').replace(/[̀-ͯ]/g,''); }
export function makeCode(name){
  const parts = String(name||'LOVAS').trim().split(/\s+/); const base = deaccent(parts[parts.length-1]).toUpperCase().replace(/[^A-Z]/g,'').slice(0,8) || 'LOVAS';
  const rnd = crypto.getRandomValues(new Uint32Array(5));
  let tail=''; for(const n of rnd) tail += ALPHABET[n % ALPHABET.length];
  return base + '-' + tail;
}
const codeEmail = c => normCode(c).toLowerCase().replace(/[^a-z0-9-]/g,'') + '@' + EMAIL_DOMAIN;
const codePass = c => normCode(c) + '#pbj';
const uid = () => crypto.randomUUID();

/* ---------------- Supabase ---------------- */
let sb = null, createClient = null;
async function client(){
  if(sb) return sb;
  ({ createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm'));
  const KEY = location.pathname.startsWith('/oktato') ? 'pbj-lms-admin' : 'pbj-lms-rider';
  try { // korábbi közös kulcs átvétele az oktatói oldalon
    const legacy = localStorage.getItem('pbj-lms-auth');
    if (legacy && KEY === 'pbj-lms-admin') {
      if (!localStorage.getItem(KEY)) localStorage.setItem(KEY, legacy);
      localStorage.removeItem('pbj-lms-auth');
    }
  } catch {}
  sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth:{ persistSession:true, storageKey: KEY } });
  return sb;
}
function check({ data, error }){ if(error) throw new Error(error.message); return data; }

/* ---------------- Demó tároló ---------------- */
const DKEY = 'pbj-lms-demo-v1';
function dload(){
  try{ const s = JSON.parse(localStorage.getItem(DKEY)); if(s && s.v===1) return s; }catch(e){}
  const s = seed(); dsave(s); return s;
}
function dsave(s){ try{ localStorage.setItem(DKEY, JSON.stringify(s)); }catch(e){ throw new Error('A böngésző tárhelye megtelt (demó mód). Kisebb képet használj.'); } }
export function resetDemo(){ localStorage.removeItem(DKEY); sessionStorage.removeItem('pbj-demo-rider'); }

function seed(){
  const r1={id:uid(),name:'Bence (demó)',grp:'Kicsik',code:'BENCE-DEMO'};
  const r2={id:uid(),name:'Lili (demó)',grp:'Haladók',code:'LILI-DEMO'};
  const t1={id:uid(),type:'lesson',title:'A ló testrészei',created_at:new Date().toISOString(),body:{
    blocks:[{t:'text',text:'Mielőtt felülünk a lóra, ismerjük meg a testét!\n\n• Mar: a nyak és a hát találkozása, itt mérjük a ló magasságát.\n• Sörény: a ló nyakán lévő hosszú szőr.\n• Pata: a ló „cipője”, minden nap kitisztítjuk.\n• Far: a ló hátsó része, a farok fölött.'},
      {t:'image',url:'/img/m/18.jpg',caption:'Póni a lovaspályán'}],
    ask:'Melyik testrészt tisztítjuk ki minden lovaglás előtt?'}};
  const t2={id:uid(),type:'quiz',title:'Kvíz: lószerszámok',created_at:new Date().toISOString(),body:{questions:[
    {q:'Mire ülünk lovagláskor?',options:['Nyereg','Kantár','Patkó'],correct:0},
    {q:'Mivel irányítjuk a lovat?',options:['Kengyel','Szár','Pokróc'],correct:1},
    {q:'Mi védi a fejünket?',options:['Kesztyű','Csizma','Lovas sisak'],correct:2}]}};
  const t3={id:uid(),type:'game',title:'Párosítsd! – Ki mit eszik?',created_at:new Date().toISOString(),body:{kind:'match',prompt:'Kösd össze, ami összetartozik!',pairs:[
    {a:{text:'🐴 Ló'},b:{text:'🥕 Répa'}},{a:{text:'🐰 Nyuszi'},b:{text:'🥬 Saláta'}},{a:{text:'🐶 Kutya'},b:{text:'🦴 Csont'}}]}};
  const t4={id:uid(),type:'game',title:'Rakd sorba! – Felnyergelés',created_at:new Date().toISOString(),body:{kind:'order',prompt:'Milyen sorrendben készítjük fel a lovat?',items:[
    {text:'Lecsutakolás'},{text:'Pataápolás'},{text:'Nyereg felrakása'},{text:'Kantár felrakása'}]}};
  const t5={id:uid(),type:'homework',title:'Otthoni gyakorlat: egyensúly',created_at:new Date().toISOString(),body:{text:'Állj fél lábon 3×20 másodpercig mindkét lábadon, minden este a következő óráig. Ez segít, hogy a nyeregben is stabilan ülj!',ask:'Hány másodpercig sikerült a leghosszabb?'}};
  const t6={id:uid(),type:'game',title:'Válaszd ki! – Melyik a póni?',created_at:new Date().toISOString(),body:{kind:'pick',rounds:[
    {prompt:'Melyik a póni?',options:[{text:'🐄',},{text:'🐴'},{text:'🐑'}],correct:1},
    {prompt:'Melyik a répa?',options:[{text:'🥕'},{text:'🍎'},{text:'🍌'}],correct:0}]}};
  const tasks=[t1,t2,t3,t4,t5,t6];
  const a=(t,r)=>({id:uid(),task_id:t.id,rider_id:r.id,status:'new',score:null,total:null,answer:null,feedback:null,completed_at:null,created_at:new Date().toISOString()});
  return {v:1,riders:[r1,r2],tasks,assignments:[a(t3,r1),a(t6,r1),a(t1,r1),a(t1,r2),a(t2,r2),a(t4,r2),a(t5,r2)]};
}

/* ================= LOVAS ================= */
export async function riderLogin(code){
  code = normCode(code);
  if(!code) throw new Error('Írd be a kódodat.');
  if(!LIVE){
    const s=dload(); const r=s.riders.find(x=>x.code===code);
    if(!r) throw new Error('Ez a kód nem stimmel. Nézd meg újra, vagy kérdezd meg az oktatót.');
    sessionStorage.setItem('pbj-demo-rider', r.id); return {id:r.id,name:r.name};
  }
  const c=await client();
  const { error } = await c.auth.signInWithPassword({ email:codeEmail(code), password:codePass(code) });
  if(error) throw new Error('Ez a kód nem stimmel. Nézd meg újra, vagy kérdezd meg az oktatót.');
  const me = await riderSession(); if(!me) { await c.auth.signOut(); throw new Error('Ehhez a kódhoz nem tartozik lovas.'); }
  return me;
}
export async function riderSession(){
  if(!LIVE){ const id=sessionStorage.getItem('pbj-demo-rider'); if(!id) return null; const r=dload().riders.find(x=>x.id===id); return r?{id:r.id,name:r.name}:null; }
  const c=await client(); const { data:{ session } } = await c.auth.getSession(); if(!session) return null;
  const rows = check(await c.from('riders').select('id,name').eq('auth_uid', session.user.id).limit(1));
  return rows[0]||null;
}
export async function riderLogout(){ if(!LIVE){ sessionStorage.removeItem('pbj-demo-rider'); return; } await (await client()).auth.signOut(); }
export async function myAssignments(){
  if(!LIVE){ const s=dload(); const id=sessionStorage.getItem('pbj-demo-rider');
    return s.assignments.filter(a=>a.rider_id===id).map(a=>({...a,task:s.tasks.find(t=>t.id===a.task_id)})).filter(a=>a.task).sort((x,y)=>(x.status==='done')-(y.status==='done')||y.created_at.localeCompare(x.created_at)); }
  const c=await client();
  const rows=check(await c.from('assignments').select('id,status,score,total,answer,files,feedback,completed_at,created_at,task:tasks(id,type,title,body)').order('created_at',{ascending:false}));
  return rows.filter(a=>a.task).sort((x,y)=>(x.status==='done')-(y.status==='done'));
}
export async function submitAssignment(id,{score=null,total=null,answer=null,files=[]}){
  files=(files||[]).map(({path,name,type,size,url})=>LIVE?{path,name,type,size}:{path,name,type,size,url});
  if(!LIVE){ const s=dload(); const a=s.assignments.find(x=>x.id===id); Object.assign(a,{status:'done',score,total,answer,files,completed_at:new Date().toISOString()}); dsave(s); return; }
  check(await (await client()).rpc('submit_assignment',{ p_id:id, p_score:score, p_total:total, p_answer:answer, p_files:files }));
}

/* A lovas saját feltöltése (fotó, videó, hang) – privát tárhely, saját mappa */
export const MAX_MB = 50;
export async function uploadAnswerFile(file){
  if(file.size > MAX_MB*1e6) throw new Error(`Ez a fájl túl nagy (${Math.round(file.size/1e6)} MB). Legfeljebb ${MAX_MB} MB lehet – egy rövidebb videó jó lesz!`);
  const type=file.type||'application/octet-stream';
  if(!/^(image|video|audio)\//.test(type)) throw new Error('Csak fotót, videót vagy hangfelvételt tölthetsz fel.');
  if(!LIVE){
    if(type.startsWith('image/')) return {path:'demo', name:file.name, type:'image/jpeg', size:file.size, url:await shrinkToDataURL(file)};
    if(file.size>1.5e6) throw new Error('Bemutató módban csak kis fájl mehet. Élesben 50 MB-ig bármi.');
    return {path:'demo', name:file.name, type, size:file.size, url:await new Promise(r=>{ const fr=new FileReader(); fr.onload=()=>r(fr.result); fr.readAsDataURL(file); })};
  }
  const c=await client(); const { data:{ session } } = await c.auth.getSession(); if(!session) throw new Error('Lejárt a belépés, lépj be újra.');
  let body=file; if(type.startsWith('image/') && file.size>600e3){ try{ body=await shrinkToBlob(file); }catch(e){} }
  const ext=extOf(file, body.type||type);
  const path=`${session.user.id}/${new Date().toISOString().slice(0,7)}/${uid()}.${ext}`;
  check(await c.storage.from('answers').upload(path, body, { contentType: body.type||type, upsert:false }));
  const url = check(await c.storage.from('answers').createSignedUrl(path, 3600)).signedUrl;
  return {path, name:file.name, type:body.type||type, size:body.size, url};
}
function extOf(file,type){ const e=(file.name||'').split('.').pop(); if(e && e!==file.name && e.length<6) return e.toLowerCase().replace(/[^a-z0-9]/g,'')||'bin';
  return ({'image/jpeg':'jpg','image/png':'png','audio/webm':'webm','audio/mp4':'m4a','audio/mpeg':'mp3','audio/ogg':'ogg','video/mp4':'mp4','video/quicktime':'mov','video/webm':'webm'})[type.split(';')[0]]||'bin'; }
/* Aláírt (1 órás) linkek a privát fájlokhoz – lovasnak és oktatónak is */
export async function signFiles(list){
  const all=(list||[]).flatMap(a=>a.files||[]).filter(f=>f.path&&f.path!=='demo'&&!f.url);
  if(!LIVE || !all.length) return list;
  const res=check(await (await client()).storage.from('answers').createSignedUrls([...new Set(all.map(f=>f.path))], 3600));
  const m=new Map(res.filter(r=>r.signedUrl).map(r=>[r.path,r.signedUrl]));
  for(const f of all) f.url=m.get(f.path)||null;
  return list;
}

/* ================= OKTATÓ ================= */
export async function adminSession(){
  if(!LIVE) return { email:'demó' };
  const c=await client(); const { data:{ session } } = await c.auth.getSession(); if(!session) return null;
  const ok = check(await c.rpc('is_admin')); if(!ok) return null; return { email:session.user.email };
}
export async function adminLogin(email,pw){
  const c=await client(); const { error } = await c.auth.signInWithPassword({ email, password:pw });
  if(error) throw new Error('Hibás e-mail-cím vagy jelszó.');
  const me=await adminSession(); if(!me){ await c.auth.signOut(); throw new Error('Ez a fiók nem oktatói fiók.'); } return me;
}
export async function adminLogout(){ if(LIVE) await (await client()).auth.signOut(); }

export async function listRiders(){
  if(!LIVE) return [...dload().riders].sort((a,b)=>a.name.localeCompare(b.name,'hu'));
  return check(await (await client()).from('riders').select('id,name,grp,code,created_at').order('name'));
}
async function newAuthUser(code){
  const tmp = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth:{ persistSession:false, autoRefreshToken:false, storageKey:'pbj-lms-tmp' } });
  const { data, error } = await tmp.auth.signUp({ email:codeEmail(code), password:codePass(code) });
  if(error) throw new Error('A lovas fiókját nem sikerült létrehozni: '+error.message);
  return data.user.id;
}
export async function createRider({name,grp}){
  name=String(name||'').trim(); if(!name) throw new Error('Add meg a lovas nevét.');
  const code=makeCode(name);
  if(!LIVE){ const s=dload(); const r={id:uid(),name,grp:grp||'',code}; s.riders.push(r); dsave(s); return r; }
  const c=await client(); const auth_uid=await newAuthUser(code);
  return check(await c.from('riders').insert({name,grp:grp||null,code,auth_uid}).select('id,name,grp,code').single());
}
export async function updateRider(id,{name,grp}){
  if(!LIVE){ const s=dload(); Object.assign(s.riders.find(r=>r.id===id),{name,grp}); dsave(s); return; }
  check(await (await client()).from('riders').update({name,grp:grp||null}).eq('id',id));
}
export async function regenCode(id){
  if(!LIVE){ const s=dload(); const r=s.riders.find(x=>x.id===id); r.code=makeCode(r.name); dsave(s); return r.code; }
  const c=await client(); const r=check(await c.from('riders').select('name').eq('id',id).single());
  const code=makeCode(r.name); const auth_uid=await newAuthUser(code);
  check(await c.from('riders').update({code,auth_uid}).eq('id',id)); return code;
}
export async function deleteRider(id){
  if(!LIVE){ const s=dload(); s.riders=s.riders.filter(r=>r.id!==id); s.assignments=s.assignments.filter(a=>a.rider_id!==id); dsave(s); return; }
  check(await (await client()).from('riders').delete().eq('id',id));
}

export async function listTasks(){
  if(!LIVE) return [...dload().tasks].sort((a,b)=>b.created_at.localeCompare(a.created_at));
  return check(await (await client()).from('tasks').select('id,type,title,body,created_at').order('created_at',{ascending:false}));
}
export async function saveTask(t){
  const row={type:t.type,title:t.title,body:t.body};
  if(!LIVE){ const s=dload(); if(t.id){ Object.assign(s.tasks.find(x=>x.id===t.id),row); } else { t.id=uid(); s.tasks.push({id:t.id,...row,created_at:new Date().toISOString()}); } dsave(s); return t.id; }
  const c=await client();
  if(t.id){ check(await c.from('tasks').update(row).eq('id',t.id)); return t.id; }
  return check(await c.from('tasks').insert(row).select('id').single()).id;
}
export async function deleteTask(id){
  if(!LIVE){ const s=dload(); s.tasks=s.tasks.filter(t=>t.id!==id); s.assignments=s.assignments.filter(a=>a.task_id!==id); dsave(s); return; }
  check(await (await client()).from('tasks').delete().eq('id',id));
}
export async function assign(taskId,riderIds){
  if(!LIVE){ const s=dload(); let n=0; for(const rid of riderIds){ if(s.assignments.some(a=>a.task_id===taskId&&a.rider_id===rid)) continue; s.assignments.push({id:uid(),task_id:taskId,rider_id:rid,status:'new',score:null,total:null,answer:null,feedback:null,completed_at:null,created_at:new Date().toISOString()}); n++; } dsave(s); return n; }
  const rows=riderIds.map(rid=>({task_id:taskId,rider_id:rid}));
  const data=check(await (await client()).from('assignments').upsert(rows,{onConflict:'task_id,rider_id',ignoreDuplicates:true}).select('id'));
  return data.length;
}
export async function listAssignments(){
  if(!LIVE){ const s=dload(); return s.assignments.map(a=>({...a,rider:s.riders.find(r=>r.id===a.rider_id),task:s.tasks.find(t=>t.id===a.task_id)})).filter(a=>a.rider&&a.task).sort((x,y)=>(y.completed_at||y.created_at).localeCompare(x.completed_at||x.created_at)); }
  return check(await (await client()).from('assignments').select('id,status,score,total,answer,files,feedback,completed_at,created_at,rider:riders(id,name,grp),task:tasks(id,title,type)').order('created_at',{ascending:false}));
}
export async function setFeedback(id,text){
  if(!LIVE){ const s=dload(); s.assignments.find(a=>a.id===id).feedback=text; dsave(s); return; }
  check(await (await client()).from('assignments').update({feedback:text}).eq('id',id));
}
export async function unassign(id){
  if(!LIVE){ const s=dload(); s.assignments=s.assignments.filter(a=>a.id!==id); dsave(s); return; }
  check(await (await client()).from('assignments').delete().eq('id',id));
}
export async function reopen(id){
  if(!LIVE){ const s=dload(); Object.assign(s.assignments.find(a=>a.id===id),{status:'new',completed_at:null}); dsave(s); return; }
  check(await (await client()).from('assignments').update({status:'new',completed_at:null}).eq('id',id));
}

/* Képek, PDF-ek, videók feltöltése */
export async function uploadMedia(file){
  if(file.size > MAX_MB*1e6) throw new Error(`A fájl túl nagy (${Math.round(file.size/1e6)} MB). Legfeljebb ${MAX_MB} MB lehet. Hosszabb videót tölts fel YouTube-ra (akár „nem nyilvános” módban), és a linkjét add meg.`);
  if(!LIVE){
    if(file.type.startsWith('audio/') && file.size<=1.5e6) return await new Promise(r=>{ const fr=new FileReader(); fr.onload=()=>r(fr.result); fr.readAsDataURL(file); });
    if(file.size>1.5e6 && !file.type.startsWith('image/')) throw new Error('Demó módban csak képet lehet feltölteni. Élesben PDF és videó is mehet.');
    return await shrinkToDataURL(file);
  }
  const c=await client(); const ext=extOf(file, file.type||'');
  const path=new Date().toISOString().slice(0,7)+'/'+uid()+'.'+ext;
  let body=file; if(file.type.startsWith('image/') && file.size>600e3){ body=await shrinkToBlob(file); }
  check(await c.storage.from('media').upload(path, body, { contentType: body.type||file.type, upsert:false }));
  return c.storage.from('media').getPublicUrl(path).data.publicUrl;
}
async function drawScaled(file,max=1400){
  const img=await createImageBitmap(file); const k=Math.min(1,max/Math.max(img.width,img.height));
  const cv=document.createElement('canvas'); cv.width=Math.round(img.width*k); cv.height=Math.round(img.height*k);
  cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height); return cv;
}
async function shrinkToDataURL(file){ const cv=await drawScaled(file,900); return cv.toDataURL('image/jpeg',.8); }
async function shrinkToBlob(file){ const cv=await drawScaled(file,1600); return await new Promise(r=>cv.toBlob(r,'image/jpeg',.85)); }
