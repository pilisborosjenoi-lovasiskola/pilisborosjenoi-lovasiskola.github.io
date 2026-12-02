// Feladat-lejátszó: tananyag, kvíz, játékok (párosítás, választás, sorrend), házi feladat.
export const TYPES = {
  lesson:{label:'Tananyag',ico:'📖'}, quiz:{label:'Kvíz',ico:'❓'},
  game:{label:'Játék',ico:'🧩'}, homework:{label:'Gyakorlat',ico:'🏇'}
};
export const GAME_KINDS = { match:'Párosítás', pick:'Válaszd ki!', order:'Rakd sorba!' };
export const esc = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const h = (html) => { const t=document.createElement('template'); t.innerHTML=html.trim(); return t.content.firstElementChild; };
const shuffle = a => { a=[...a]; for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]];} return a; };
const isEmojiOnly = s => /^\p{Extended_Pictographic}[\p{Extended_Pictographic}‍️\s]*$/u.test(String(s||'').trim());

function itemHTML(it){
  let out='';
  if(it?.img) out+=`<img src="${esc(it.img)}" alt="${esc(it.text||'')}">`;
  if(it?.text){
    const t=String(it.text).trim(); const m=t.match(/^((?:\p{Extended_Pictographic}[\u200d\ufe0f]?)+)\s+(.+)$/u);
    if(!it.img && isEmojiOnly(t)) out+=`<span class="emoji">${esc(t)}</span>`;
    else if(!it.img && m) out+=`<span class="emoji">${esc(m[1])}</span><span>${esc(m[2])}</span>`;
    else out+=`<span>${esc(t)}</span>`; }
  return out||'<span>?</span>';
}
function youtubeId(u){ const m=String(u).match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/); return m?m[1]:null; }

export function confetti(){
  const box=h('<div class="confetti"></div>'); const cols=['#9A5A1C','#E0A14F','#2E7D4F','#1F4536','#C96F5B'];
  for(let i=0;i<60;i++){ const p=document.createElement('i'); p.style.left=Math.random()*100+'vw'; p.style.background=cols[i%cols.length]; p.style.animationDelay=(Math.random()*.5)+'s'; p.style.animationDuration=(1.2+Math.random())+'s'; box.appendChild(p); }
  document.body.appendChild(box); setTimeout(()=>box.remove(),2600);
}

/* ---------- Médiablokkok (tananyag, házi feladat) ---------- */
export function blockEl(bl){
  if(bl.t==='text') return h(`<div class="block card text">${esc(bl.text)}</div>`);
  if(bl.t==='image') return h(`<figure class="block" style="margin:0 0 18px"><img class="media" src="${esc(bl.url)}" alt="${esc(bl.caption||'')}" loading="lazy">${bl.caption?`<figcaption class="muted small" style="margin-top:6px">${esc(bl.caption)}</figcaption>`:''}</figure>`);
  if(bl.t==='video'){ const id=youtubeId(bl.url); return h(id?`<div class="block video"><iframe src="https://www.youtube-nocookie.com/embed/${id}" allow="fullscreen; picture-in-picture" allowfullscreen title="Videó"></iframe></div>`:`<div class="block video"><video src="${esc(bl.url)}" controls playsinline preload="metadata"></video></div>`); }
  if(bl.t==='audio') return h(`<div class="block card audio"><div class="audio-title">🎧 ${esc(bl.name||'Hallgasd meg!')}</div><audio src="${esc(bl.url)}" controls preload="metadata"></audio></div>`);
  if(bl.t==='pdf') return h(`<a class="block pdf" href="${esc(bl.url)}" target="_blank" rel="noopener">📄 ${esc(bl.name||'Letölthető anyag (PDF)')}</a>`);
  return document.createTextNode('');
}

/* ---------- Hangfelvevő (telefonon is) ---------- */
export function canRecord(){ return !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder); }
/** Felugró hangfelvevő. Visszaad egy File-t, vagy null-t, ha mégsem. */
export function recordAudio(title='Hangfelvétel'){
  return new Promise(resolve=>{
    const d=h(`<dialog class="rec-dlg"><div class="dlg" style="text-align:center">
      <h2>${esc(title)}</h2><div class="rec-time">0:00</div><p class="muted small rec-msg">Nyomd meg a gombot, és beszélj!</p>
      <button class="rec-btn" aria-label="Felvétel indítása">🎤</button><audio controls hidden style="width:100%;margin-top:14px"></audio>
      <div class="row" style="justify-content:center;margin-top:18px"><button class="btn ghost" data-x>Mégse</button><button class="btn" data-ok disabled>Kész, mehet</button></div></div></dialog>`);
    document.body.appendChild(d); d.showModal();
    const btn=d.querySelector('.rec-btn'), time=d.querySelector('.rec-time'), msg=d.querySelector('.rec-msg'), au=d.querySelector('audio'), ok=d.querySelector('[data-ok]');
    let rec=null, stream=null, chunks=[], t0=0, tick=null, file=null;
    const stopAll=()=>{ clearInterval(tick); stream?.getTracks().forEach(t=>t.stop()); };
    const close=v=>{ stopAll(); try{ if(rec&&rec.state!=='inactive') rec.stop(); }catch(e){} d.close(); d.remove(); resolve(v); };
    btn.onclick=async()=>{
      if(rec && rec.state==='recording'){ rec.stop(); return; }
      try{ stream=await navigator.mediaDevices.getUserMedia({audio:true}); }
      catch(e){ msg.textContent='A mikrofont nem sikerült elérni. Engedélyezd a böngészőben, és próbáld újra.'; return; }
      const mime=['audio/mp4','audio/webm;codecs=opus','audio/webm','audio/ogg'].find(m=>MediaRecorder.isTypeSupported?.(m))||'';
      rec=new MediaRecorder(stream, mime?{mimeType:mime}:undefined); chunks=[];
      rec.ondataavailable=e=>{ if(e.data.size) chunks.push(e.data); };
      rec.onstop=()=>{ stopAll(); const type=(rec.mimeType||mime||'audio/webm').split(';')[0]; const blob=new Blob(chunks,{type});
        const ext=type.includes('mp4')?'m4a':type.includes('ogg')?'ogg':'webm';
        file=new File([blob],`hangfelvetel-${new Date().toISOString().slice(0,16).replace(/[:T]/g,'-')}.${ext}`,{type});
        au.src=URL.createObjectURL(blob); au.hidden=false; ok.disabled=false; btn.classList.remove('on'); btn.textContent='🎤'; msg.textContent='Meghallgathatod. Ha nem tetszik, vedd fel újra!'; };
      rec.start(); t0=Date.now(); btn.classList.add('on'); btn.textContent='⏹'; au.hidden=true; ok.disabled=true; msg.textContent='Felvétel… Ha végeztél, nyomd meg újra.';
      tick=setInterval(()=>{ const s=Math.floor((Date.now()-t0)/1000); time.textContent=`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`; if(s>=600) rec.stop(); },250);
    };
    d.querySelector('[data-x]').onclick=()=>close(null); d.addEventListener('cancel',e=>{ e.preventDefault(); close(null); });
    ok.onclick=()=>close(file);
  });
}

/* ---------- Csatolt fájlok megjelenítése ---------- */
export function filesHTML(files){
  return (files||[]).filter(f=>f.url).map(f=>{
    const u=esc(f.url), n=esc(f.name||'fájl');
    if((f.type||'').startsWith('image/')) return `<a class="att img" href="${u}" target="_blank" rel="noopener"><img src="${u}" alt="${n}" loading="lazy"></a>`;
    if((f.type||'').startsWith('video/')) return `<div class="att"><video src="${u}" controls playsinline preload="metadata"></video></div>`;
    if((f.type||'').startsWith('audio/')) return `<div class="att"><audio src="${u}" controls preload="metadata"></audio></div>`;
    return `<a class="att file" href="${u}" target="_blank" rel="noopener">📎 ${n}</a>`;
  }).join('');
}

/* ---------- Válasz: szöveg + feltöltés ---------- */
function extrasBox(body, opts){
  const box=h('<div class="extras"></div>'); let files=[...(opts.priorFiles||[])]; let busy=0;
  if(body.ask) box.appendChild(h(`<div class="block card"><div class="field" style="margin:0"><label for="ans">${esc(body.ask)}</label>
    <textarea id="ans" class="input" placeholder="Ide írd a válaszod…">${esc(opts.priorAnswer||'')}</textarea></div></div>`));
  if(body.upload){
    const up=h(`<div class="block card upload"><div class="up-title">📎 ${esc(typeof body.upload==='string'?body.upload:'Küldj fotót, videót vagy hangfelvételt!')}</div>
      <div class="up-list"></div>
      <div class="up-btns"><button type="button" class="btn ghost" data-k="cam">📷 Fotó / videó</button>${canRecord()?'<button type="button" class="btn ghost" data-k="rec">🎤 Hangfelvétel</button>':''}<button type="button" class="btn ghost" data-k="file">📁 Fájl választása</button></div>
      <p class="small muted" style="margin:8px 0 0">Legfeljebb 50 MB fájlonként (kb. 1 perc videó).</p></div>`);
    const list=up.querySelector('.up-list');
    const draw=()=>{ list.innerHTML=''; files.forEach((f,i)=>{ const row=h(`<div class="up-item"><div class="up-prev">${f.url?filesHTML([f]):'<span class="spin"></span>'}</div><div class="up-meta"><div class="up-name">${esc(f.name||'fájl')}</div><div class="small muted">${f.err?`<span style="color:var(--bad)">${esc(f.err)}</span>`:f.url?'Feltöltve ✔':'Feltöltés…'}</div></div><button type="button" class="btn ghost small" aria-label="Eltávolítás">✕</button></div>`);
      row.querySelector('button').onclick=()=>{ files.splice(i,1); draw(); }; list.appendChild(row); }); };
    const add=async(file)=>{ if(!file) return; if(files.length>=10) return alert('Legfeljebb 10 fájlt csatolhatsz.');
      const f={name:file.name,type:file.type,size:file.size}; files.push(f); busy++; draw();
      try{ Object.assign(f, opts.uploadFile ? await opts.uploadFile(file) : {url:URL.createObjectURL(file),path:'preview'}); }
      catch(e){ f.err=e.message; } finally{ busy--; draw(); } };
    const pick=(accept,capture)=>{ const i=document.createElement('input'); i.type='file'; i.accept=accept; i.multiple=!capture; if(capture) i.setAttribute('capture',''); i.onchange=()=>[...i.files].forEach(add); i.click(); };
    up.querySelector('[data-k=cam]').onclick=()=>pick('image/*,video/*');
    up.querySelector('[data-k=file]').onclick=()=>pick('image/*,video/*,audio/*');
    const r=up.querySelector('[data-k=rec]'); if(r) r.onclick=async()=>add(await recordAudio('Mondd el hangban!'));
    draw(); box.appendChild(up);
  }
  return { el:box,
    collect:()=>({ answer: box.querySelector('#ans')?.value.trim()||null, files: files.filter(f=>f.url&&!f.err) }),
    check:()=>{ if(busy) { alert('Várj egy kicsit, még tart a feltöltés…'); return false; }
      if(body.upload && !files.some(f=>f.url&&!f.err) && !confirm('Még nem csatoltál semmit. Így is beküldöd?')) return false; return true; } };
}

/**
 * Feladat megjelenítése.
 * opts.onDone({score,total,answer}) – amikor a lovas befejezte. opts.preview – oktatói előnézet (nem ment).
 */
export function renderTask(root, task, opts={}){ // opts: onDone, priorAnswer, priorFiles, uploadFile(file)→{path,url,…}
  root.innerHTML=''; const b=task.body||{};
  const wrap=h(`<div class="player"></div>`); root.appendChild(wrap);
  const finish = async (res) => { try{ await opts.onDone?.(res); }catch(e){ alert(e.message); throw e; } };
  const ex = task.type==='game' ? null : extrasBox(b, opts);
  const doneBtn = (label) => { const btn=h(`<button class="btn big-done">${label}</button>`); btn.onclick=async()=>{ if(!ex.check()) return; btn.disabled=true; try{ await finish(ex.collect()); }catch(e){ btn.disabled=false; } }; return btn; };

  if(task.type==='lesson'){
    for(const bl of (b.blocks||[])) wrap.appendChild(blockEl(bl));
    wrap.appendChild(ex.el); wrap.appendChild(doneBtn(b.upload?'Beküldöm ✔':'Elolvastam ✔'));
  }
  else if(task.type==='homework'){
    wrap.appendChild(h(`<div class="block card text" style="font-size:1.08rem">${esc(b.text||'')}</div>`));
    if(b.img) wrap.appendChild(h(`<img class="media block" src="${esc(b.img)}" alt="">`));
    for(const bl of (b.blocks||[])) wrap.appendChild(blockEl(bl));
    wrap.appendChild(ex.el); wrap.appendChild(doneBtn('Megcsináltam! ✔'));
  }
  else if(task.type==='quiz') quiz(wrap,b,finish,ex);
  else if(task.type==='game'){
    if(b.kind==='match') gameMatch(wrap,b,finish,opts);
    else if(b.kind==='pick') gamePick(wrap,b,finish,opts);
    else if(b.kind==='order') gameOrder(wrap,b,finish,opts);
  }
}

function resultBox(score,total,text){
  const ratio = total? score/total : 1; const stars = ratio>=.99?3: ratio>=.6?2:1;
  return h(`<div class="card result"><div class="big">${stars===3?'🏆':stars===2?'🐴':'🌱'}</div>
    <div class="stars">${'⭐'.repeat(stars)}${'☆'.repeat(3-stars)}</div>
    <h2 style="margin-top:10px">${esc(text)}</h2>${total?`<p class="muted">${score} / ${total} pont</p>`:''}</div>`);
}

function quiz(wrap,b,finish,ex){
  const qs=b.questions||[]; const picks=new Array(qs.length).fill(null);
  qs.forEach((q,qi)=>{
    const el=h(`<div class="q card"><h3>${qi+1}. ${esc(q.q)}</h3>${q.img?`<img class="media" src="${esc(q.img)}" alt="" style="margin:8px 0">`:''}<div class="opts"></div></div>`);
    const box=el.querySelector('.opts');
    q.options.forEach((o,oi)=>{ const bt=h(`<button class="opt">${esc(o)}</button>`); bt.onclick=()=>{ if(wrap.dataset.locked) return; picks[qi]=oi; box.querySelectorAll('.opt').forEach((x,i)=>x.classList.toggle('sel',i===oi)); }; box.appendChild(bt); });
    wrap.appendChild(el);
  });
  wrap.appendChild(ex.el);
  const btn=h('<button class="btn big-done">Beküldöm</button>'); wrap.appendChild(btn);
  btn.onclick=async()=>{
    if(picks.some(p=>p===null) && !confirm('Van még megválaszolatlan kérdés. Így is beküldöd?')) return;
    if(!ex.check()) return;
    wrap.dataset.locked='1'; let score=0;
    wrap.querySelectorAll('.q').forEach((el,qi)=>{ const ok=qs[qi].correct; el.querySelectorAll('.opt').forEach((x,i)=>{ if(i===ok) x.classList.add('right'); else if(i===picks[qi]) x.classList.add('wrong'); }); if(picks[qi]===ok) score++; });
    btn.remove(); const total=qs.length;
    if(score===total) confetti();
    wrap.appendChild(resultBox(score,total, score===total?'Hibátlan, ügyes vagy!':score/total>=.6?'Szép munka!':'Gyakoroljunk még!'));
    try{ await finish({score,total,...ex.collect()}); }catch(e){}
  };
}

function gameMatch(wrap,b,finish){
  const pairs=b.pairs||[]; let mistakes=0, solved=0, selA=null;
  wrap.appendChild(h(`<div class="game"><div class="prompt">${esc(b.prompt||'Párosítsd!')}</div><div class="match"><div class="col a"></div><div class="col b"></div></div></div>`));
  const colA=wrap.querySelector('.col.a'), colB=wrap.querySelector('.col.b');
  shuffle(pairs.map((p,i)=>({i,it:p.a}))).forEach(({i,it})=>{ const t=h(`<button class="tile" data-i="${i}">${itemHTML(it)}</button>`); t.onclick=()=>{ if(t.classList.contains('ok')) return; colA.querySelectorAll('.tile').forEach(x=>x.classList.remove('sel')); t.classList.add('sel'); selA=i; }; colA.appendChild(t); });
  shuffle(pairs.map((p,i)=>({i,it:p.b}))).forEach(({i,it})=>{ const t=h(`<button class="tile" data-i="${i}">${itemHTML(it)}</button>`); t.onclick=async()=>{ if(t.classList.contains('ok')||selA===null) return;
    const a=colA.querySelector(`.tile[data-i="${selA}"]`);
    if(selA===i){ a.classList.remove('sel'); a.classList.add('ok'); t.classList.add('ok'); selA=null; solved++; if(solved===pairs.length) await win(); }
    else { mistakes++; t.classList.remove('no'); void t.offsetWidth; t.classList.add('no'); } }; colB.appendChild(t); });
  async function win(){ confetti(); const total=pairs.length, score=Math.max(0,total-mistakes); wrap.appendChild(resultBox(score,total,'Mindet megtaláltad! 🎉')); try{ await finish({score,total}); }catch(e){} }
}

function gamePick(wrap,b,finish){
  const rounds=b.rounds||[]; let r=0, score=0;
  const g=h('<div class="game"></div>'); wrap.appendChild(g);
  const show=()=>{
    const rd=rounds[r]; let first=true;
    g.innerHTML=`<p class="muted small" style="text-align:center">${r+1} / ${rounds.length}</p><div class="prompt">${esc(rd.prompt)}</div><div class="tiles"></div>`;
    const tiles=g.querySelector('.tiles');
    rd.options.forEach((o,oi)=>{ const t=h(`<button class="tile">${itemHTML(o)}</button>`); t.onclick=async()=>{
      if(oi===rd.correct){ if(first) score++; t.classList.add('ok'); tiles.querySelectorAll('.tile').forEach(x=>x.disabled=true);
        setTimeout(async()=>{ r++; if(r<rounds.length) show(); else { confetti(); g.innerHTML=''; wrap.appendChild(resultBox(score,rounds.length,'Ügyes vagy! 🎉')); try{ await finish({score,total:rounds.length}); }catch(e){} } },700); }
      else { first=false; t.classList.remove('no'); void t.offsetWidth; t.classList.add('no'); } }; tiles.appendChild(t); });
  };
  if(rounds.length) show();
}

function gameOrder(wrap,b,finish){
  const items=b.items||[]; let next=0, mistakes=0;
  wrap.appendChild(h(`<div class="game"><div class="prompt">${esc(b.prompt||'Rakd sorba!')}</div><p class="muted small" style="text-align:center">Koppints rájuk a helyes sorrendben!</p><div class="order-target"></div><div class="tiles"></div></div>`));
  const target=wrap.querySelector('.order-target'), pool=wrap.querySelector('.tiles');
  shuffle(items.map((it,i)=>({it,i}))).forEach(({it,i})=>{ const t=h(`<button class="tile">${itemHTML(it)}</button>`); t.onclick=async()=>{
    if(i===next){ const c=h(`<div class="tile ok">${next+1}. ${itemHTML(it)}</div>`); target.appendChild(c); t.classList.add('gone'); next++;
      if(next===items.length){ confetti(); const total=items.length, score=Math.max(0,total-mistakes); wrap.appendChild(resultBox(score,total,'Tökéletes sorrend! 🎉')); try{ await finish({score,total}); }catch(e){} } }
    else { mistakes++; t.classList.remove('no'); void t.offsetWidth; t.classList.add('no'); } }; pool.appendChild(t); });
}
