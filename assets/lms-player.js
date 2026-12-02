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

function askBox(body, prior){
  if(!body.ask) return null;
  return h(`<div class="block card"><div class="field"><label for="ans">${esc(body.ask)}</label>
    <textarea id="ans" class="input" placeholder="Ide írd a válaszod…">${esc(prior||'')}</textarea></div></div>`);
}

/**
 * Feladat megjelenítése.
 * opts.onDone({score,total,answer}) – amikor a lovas befejezte. opts.preview – oktatói előnézet (nem ment).
 */
export function renderTask(root, task, opts={}){
  root.innerHTML=''; const b=task.body||{};
  const wrap=h(`<div class="player"></div>`); root.appendChild(wrap);
  const finish = async (res) => { try{ await opts.onDone?.(res); }catch(e){ alert(e.message); throw e; } };
  const doneBtn = (label, collect) => { const btn=h(`<button class="btn">${label}</button>`); btn.onclick=async()=>{ btn.disabled=true; try{ await finish(collect()); }catch(e){ btn.disabled=false; } }; return btn; };
  const answerOf = () => wrap.querySelector('#ans')?.value.trim()||null;

  if(task.type==='lesson'){
    for(const bl of (b.blocks||[])){
      if(bl.t==='text') wrap.appendChild(h(`<div class="block card text">${esc(bl.text)}</div>`));
      else if(bl.t==='image') wrap.appendChild(h(`<figure class="block" style="margin:0 0 18px"><img class="media" src="${esc(bl.url)}" alt="${esc(bl.caption||'')}">${bl.caption?`<figcaption class="muted small" style="margin-top:6px">${esc(bl.caption)}</figcaption>`:''}</figure>`));
      else if(bl.t==='video'){ const id=youtubeId(bl.url); wrap.appendChild(h(id?`<div class="block video"><iframe src="https://www.youtube-nocookie.com/embed/${id}" allow="fullscreen; picture-in-picture" allowfullscreen title="Videó"></iframe></div>`:`<div class="block video"><video src="${esc(bl.url)}" controls playsinline preload="metadata"></video></div>`)); }
      else if(bl.t==='pdf') wrap.appendChild(h(`<a class="block pdf" href="${esc(bl.url)}" target="_blank" rel="noopener">📄 ${esc(bl.name||'Letölthető anyag (PDF)')}</a>`));
    }
    const ask=askBox(b,opts.priorAnswer); if(ask) wrap.appendChild(ask);
    wrap.appendChild(doneBtn('Elolvastam ✔', ()=>({answer:answerOf()})));
  }
  else if(task.type==='homework'){
    wrap.appendChild(h(`<div class="block card text" style="font-size:1.08rem">${esc(b.text||'')}</div>`));
    if(b.img) wrap.appendChild(h(`<img class="media block" src="${esc(b.img)}" alt="">`));
    const ask=askBox(b,opts.priorAnswer); if(ask) wrap.appendChild(ask);
    wrap.appendChild(doneBtn('Megcsináltam! ✔', ()=>({answer:answerOf()})));
  }
  else if(task.type==='quiz') quiz(wrap,b,finish,opts);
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

function quiz(wrap,b,finish,opts){
  const qs=b.questions||[]; const picks=new Array(qs.length).fill(null);
  qs.forEach((q,qi)=>{
    const el=h(`<div class="q card"><h3>${qi+1}. ${esc(q.q)}</h3>${q.img?`<img class="media" src="${esc(q.img)}" alt="" style="margin:8px 0">`:''}<div class="opts"></div></div>`);
    const box=el.querySelector('.opts');
    q.options.forEach((o,oi)=>{ const bt=h(`<button class="opt">${esc(o)}</button>`); bt.onclick=()=>{ if(wrap.dataset.locked) return; picks[qi]=oi; box.querySelectorAll('.opt').forEach((x,i)=>x.classList.toggle('sel',i===oi)); }; box.appendChild(bt); });
    wrap.appendChild(el);
  });
  const ask=askBox(b,opts.priorAnswer); if(ask) wrap.appendChild(ask);
  const btn=h('<button class="btn">Beküldöm</button>'); wrap.appendChild(btn);
  btn.onclick=async()=>{
    if(picks.some(p=>p===null) && !confirm('Van még megválaszolatlan kérdés. Így is beküldöd?')) return;
    wrap.dataset.locked='1'; let score=0;
    wrap.querySelectorAll('.q').forEach((el,qi)=>{ const ok=qs[qi].correct; el.querySelectorAll('.opt').forEach((x,i)=>{ if(i===ok) x.classList.add('right'); else if(i===picks[qi]) x.classList.add('wrong'); }); if(picks[qi]===ok) score++; });
    btn.remove(); const total=qs.length;
    if(score===total) confetti();
    wrap.appendChild(resultBox(score,total, score===total?'Hibátlan, ügyes vagy!':score/total>=.6?'Szép munka!':'Gyakoroljunk még!'));
    try{ await finish({score,total,answer:wrap.querySelector('#ans')?.value.trim()||null}); }catch(e){}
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
