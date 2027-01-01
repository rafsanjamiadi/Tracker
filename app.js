'use strict';
const P=['Fajr','Dhuhr','Asr','Maghrib','Isha'];
const min=['min','Minutes','number'],notes=['notes','Notes','area'];
const H=[['prayer','Five daily prayers',[]],
['ex','Exercise / walking',[min]],
['hsc','HSC study',[]],
['ielts','IELTS study',[]],
['read','Read 5 pages (non-academic book)',[['book','Book name'],['pages','Pages read','number']]],
['sleep','Adequate sleep',[['bed','Bedtime','time'],['wake','Wake-up time','time']]],
['commit','My personal commitment',[]],
['quran','Quran and Zikr',[['min','Quran minutes','number'],['zikr','Zikr minutes','number'],notes]],
['ai','AI automation learning',[min,['topic','Topic (n8n, agents, APIs…)'],notes]]];
const $=s=>document.querySelector(s),view=$('#view');
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>`&#${c.charCodeAt(0)};`);
const dhaka=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Dhaka'});
const today=()=>dhaka.format(new Date());
const add=(d,n)=>new Date(Date.parse(d)+n*864e5).toISOString().slice(0,10);
const range=(a,b)=>{const r=[];for(;a<=b;a=add(a,1))r.push(a);return r};
const YEAR=range('2027-01-01','2027-12-31');
const clamp=d=>d<YEAR[0]?YEAR[0]:d>YEAR[364]?YEAR[364]:d;
let db,days={},meta={theme:'auto'},sel=clamp(today()),tab='day',month=+sel.slice(5,7),period='day';

const req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const put=(k,v)=>new Promise((ok,no)=>{const t=db.transaction('kv','readwrite');t.objectStore('kv').put(v,k);t.oncomplete=ok;t.onabort=()=>{alert('Could not save. Check phone storage.');no(t.error)}});

// Debounced auto-save: days is updated at once, the database 450ms after typing stops.
const dirty=new Set();let timer;
function flush(){clearTimeout(timer);if(!db||!dirty.size)return;
const batch=[...dirty];dirty.clear();
const fail=()=>{batch.forEach(d=>dirty.add(d));alert('Could not save. Check phone storage.')};
try{const t=db.transaction('kv','readwrite'),s=t.objectStore('kv');
for(const d of batch)if(days[d])s.put(structuredClone(days[d]),d);
t.onabort=fail;t.commit?.()}catch{fail()}}
function queue(d){dirty.add(d);clearTimeout(timer);timer=setTimeout(flush,450)}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState=='hidden')flush()});
addEventListener('pagehide',flush);
view.addEventListener('focusout',flush);

const val=(r,id)=>id=='prayer'?P.filter(p=>r?.p?.[p]).length/5:r?.[id]?.done?1:0;
const pct=d=>Math.round(H.reduce((s,h)=>s+val(days[d],h[0]),0)/H.length*100);
const past=list=>{const t=today();return list.filter(d=>d<=t)};
const avg=list=>list.length?Math.round(list.reduce((s,d)=>s+pct(d),0)/list.length):0;
function streaks(test){let run=0,best=0,cur=0;const t=today();for(const d of past(YEAR)){if(test(d)){run++}else if(d!=t)run=0;best=Math.max(best,run);cur=run}return[cur,best]}
const sleepMin=s=>{if(!s?.bed||!s?.wake)return 0;const m=t=>t.split(':')[0]*60+ +t.split(':')[1];return(m(s.wake)-m(s.bed)+1440)%1440};
const hm=m=>`${Math.floor(m/60)}h ${Math.round(m%60)}m`;
const nice=d=>new Date(d).toLocaleDateString('en-GB',{timeZone:'UTC',weekday:'short',day:'numeric',month:'long',year:'numeric'});

function stats(){const t=today(),done=past(YEAR).filter(d=>pct(d)==100).length,s=streaks(d=>pct(d)==100),c=streaks(d=>val(days[d],'commit'));
const n=past(YEAR).length,m=past(YEAR.filter(d=>d.slice(0,7)==sel.slice(0,7)));
return `<div class="ring" style="--p:${pct(sel)}"><b>${pct(sel)}%</b></div><div class="stats"><div><b>${done}</b>days completed</div><div><b>${s[0]}</b>current streak (best ${s[1]})</div><div><b>${c[0]}</b>commitment streak (best ${c[1]})</div><div><b>${avg(m)}%</b>this month</div><div><b>${avg(past(YEAR))}%</b>this year</div></div>
<p>${t<YEAR[0]?`2027 starts in ${(Date.parse(YEAR[0])-Date.parse(t))/864e5} days`:`Day ${n} of 365`}</p><progress max="365" value="${n}" aria-label="Year passed"></progress>`}

function input(r,h,[k,label,type]){const v=esc(r[h]?.[k]),a=`data-h="${h}" data-k="${k}"`;
if(Array.isArray(type))return `<label>${label}<select ${a}>${type.map(o=>`<option ${o==r[h]?.[k]?'selected':''}>${o}</option>`).join('')}</select></label>`;
if(type=='area')return `<label>${label}<textarea ${a}>${v}</textarea></label>`;
return `<label>${label}<input ${a} type="${type||'text'}" ${type=='number'?'min="0" max="1440" inputmode="numeric"':''} value="${v}"></label>`}
const box=(h,k,label,on)=>`<label class="ck"><input type="checkbox" data-h="${h}" data-k="${k}" ${on?'checked':''}>${label}</label>`;

const SK=[['l','Listening'],['r','Reading'],['w','Writing'],['s','Speaking'],['o','General']];
const sum=a=>a.reduce((t,v)=>t+(+v||0),0)||'';
// Old single-entry records are converted only when edited; nothing is dropped.
function sessions(r){const h=r.hsc||={};if(!h.sessions){h.sessions=h.min||h.subject||h.notes?[{subject:h.subject||'',min:h.min||'',note:h.notes||''}]:[];delete h.subject;delete h.notes}return h.sessions}
function skills(r){const x=r.ielts||={};if('cat'in x||'notes'in x||(x.min&&!SK.some(([k])=>x[k+'Min']))){const k=SK.find(s=>s[1]==x.cat)?.[0]||'o';if(x.min)x[k+'Min']=x.min;if(x.notes)x[k+'Note']=x.notes;delete x.cat;delete x.notes}return x}
const listOf=(r,l)=>l=='hsc'?sessions(r):r.content||=[];
const FIELDS={hsc:[['subject','Subject'],['min','Minutes','number'],['note','Notes','area']],content:[['title','Video topic / title'],['platform','Uploaded on',['YouTube','Facebook','Instagram','TikTok','LinkedIn','Other']],['status','Status',['Idea','Making','Uploaded']],['link','Link'],['note','Notes','area']]};
function listView(r,l,add){return listOf(structuredClone(r),l).map((x,i)=>`<div class="item">${FIELDS[l].map(f=>input({e:x},'e',f).replace(`data-h="e"`,`data-l="${l}" data-i="${i}"`)).join('')}<button data-del="${l}" data-i="${i}">Delete</button></div>`).join('')+`<button data-add="${l}">+ ${add}</button>`}
function body(id,r){if(id=='hsc')return listView(r,'hsc','Add study session')+`<p id="sum-hsc">Total: ${hm(+r.hsc?.min||0)}</p>`;
if(id=='ielts'){const c={ielts:structuredClone(r.ielts||{})};skills(c);return SK.filter(([k])=>k!='o'||c.ielts.oMin||c.ielts.oNote).map(([k,n])=>`<div class="item"><b>${n}</b>${input(c,'ielts',[k+'Min','Minutes','number'])}${input(c,'ielts',[k+'Note','Notes','area'])}</div>`).join('')+`<p id="sum-ielts">Total: ${hm(+r.ielts?.min||0)}</p>`}return''}
function detail(id,r){if(id=='hsc')return listOf(structuredClone(r),'hsc').map(x=>`<br>${esc(x.subject)||'Study'}: ${+x.min||0} min ${esc(x.note)}`).join('');
if(id=='ielts'){const c={ielts:structuredClone(r.ielts||{})};const x=skills(c);return SK.filter(([k])=>x[k+'Min']||x[k+'Note']).map(([k,n])=>`<br>${n}: ${+x[k+'Min']||0} min ${esc(x[k+'Note'])}`).join('')}return''}
const monday=d=>add(d,-((new Date(d).getUTCDay()+6)%7));
function weekGoal(){const s=monday(sel),n=range(s,add(s,6)).reduce((t,d)=>t+(days[d]?.content||[]).filter(x=>x.status=='Uploaded').length,0);return `Uploads this week: ${n} of 1 (${add(s,6)<'2027-02-01'?'optional in January':'required'})${n?' ✓':''}`}
view.addEventListener('input',e=>{const t=e.target,{l,i,k}=t.dataset;if(!l)return;const r=days[sel]||={},a=listOf(r,l);a[i][k]=t.value;
if(l=='hsc'){r.hsc.min=sum(a.map(x=>x.min));$('#sum-hsc').textContent='Total: '+hm(+r.hsc.min||0)}if(l=='content')$('#goal').textContent=weekGoal();queue(sel)});

let gmode='month';
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const bn=n=>Number(n).toLocaleString('bn-BD');
const bnDate=d=>new Date(d).toLocaleDateString('bn-BD',{timeZone:'UTC',weekday:'long',day:'numeric',month:'long',year:'numeric'});
function line(list){const x=i=>28+i*274/Math.max(1,list.length-1),y=v=>108-v;
const pts=list.map((d,i)=>days[d]&&d<=today()?[x(i),y(pct(d)),d]:null).filter(Boolean);
return `<svg viewBox="0 0 310 124" width="100%" role="img" aria-label="Progress graph">${[0,50,100].map(v=>`<path d="M28 ${y(v)}H302" stroke="var(--line)"/><text x="0" y="${y(v)+3}" font-size="9" fill="currentColor">${v}%</text>`).join('')}<polyline fill="none" stroke="var(--acc)" stroke-width="2" points="${pts.map(p=>p[0]+','+p[1]).join(' ')}"/>${pts.map(p=>`<circle cx="${p[0]}" cy="${p[1]}" r="2.5" fill="var(--acc)"/>`).join('')}<text x="28" y="122" font-size="9" fill="currentColor">${+list[0].slice(8)} ${MON[list[0].slice(5,7)-1]}</text><text x="302" y="122" text-anchor="end" font-size="9" fill="currentColor">${+list.at(-1).slice(8)} ${MON[list.at(-1).slice(5,7)-1]}</text></svg>`}
const bar=(name,v,i)=>`<div class="bar"><span>${name}</span><i><u style="width:${v}%;background:var(--c${i%5})"></u></i><span>${v}%</span></div>`;
function graph(){let h;
if(gmode=='day')h=H.map(([id,name],i)=>bar(name,Math.round(val(days[sel],id)*100),i)).join('');
else if(gmode=='month')h=line(YEAR.filter(d=>d.slice(0,7)==sel.slice(0,7)));
else h=MON.map((m,i)=>{const p=past(YEAR.filter(d=>+d.slice(5,7)==i+1));return bar(m,p.some(d=>days[d])?avg(p):0,i)}).join('');
return `<h2>Progress graph</h2><div class="row">${[['day','Day'],['month','Month'],['year','Year']].map(([k,n])=>`<button data-g="${k}" class="${k==gmode?'on':''}">${n}</button>`).join('')}</div>${h}`}
function dailyReport(){const r=days[sel]||{},p=pct(sel),study=['hsc','ielts','ai'].reduce((t,h)=>t+(+r[h]?.min||0),0),n=YEAR.indexOf(sel);
const last=YEAR.slice(Math.max(0,n-13),Math.max(2,n+1));
return `<p>শুরু: ${bnDate(YEAR[0])} · এই দিন: ${bnDate(sel)} (${bn(n+1)} নম্বর দিন)</p>
<div class="top"><svg viewBox="0 0 42 42" width="130" height="130"><circle cx="21" cy="21" r="15.9" fill="none" stroke="var(--line)" stroke-width="5"/><circle cx="21" cy="21" r="15.9" fill="none" stroke="var(--acc)" stroke-width="5" stroke-dasharray="${p} 100" transform="rotate(-90 21 21)"/><text x="21" y="24" text-anchor="middle" font-size="8" fill="currentColor">${bn(p)}%</text></svg>
<div><p>ঘুমাতে গেছি: <b>${esc(r.sleep?.bed)||'–'}</b><br>ঘুম থেকে উঠেছি: <b>${esc(r.sleep?.wake)||'–'}</b><br>মোট ঘুম: <b>${hm(sleepMin(r.sleep))}</b><br>মোট পড়া ও শেখা: <b>${hm(study)}</b></p></div></div>
<p>${P.map(x=>`${x}: <b>${r.p?.[x]?'✓ পড়েছি':'মার্ক করা হয়নি'}</b>`).join(' · ')}</p>
<h2>১৪ দিনের অগ্রগতি</h2>${line(last)}
<table>`+H.map(([id,name,f])=>`<tr><th>${name}</th><td>${id=='prayer'?P.map(x=>`${x}: ${r.p?.[x]?'✓':'–'}`).join('<br>'):r[id]?.done?'✓ Done':'–'}${detail(id,r)}${f.map(([k,l])=>r[id]?.[k]?`<br>${l}: ${esc(r[id][k])}`:'').join('')}${id=='sleep'?`<br>Slept: ${hm(sleepMin(r.sleep))}`:''}</td></tr>`).join('')+`</table>`}

function dayView(){const r=days[sel]||{};return `<section class="hello"><h2>হাই রাফসান! 👋</h2><p>কেমন আছো? আজকের দিনটা সুন্দর হোক।</p></section><section id="stats">${stats()}</section><section id="graph">${graph()}</section>
<section><div class="row"><button data-go="-1" aria-label="Previous day">‹</button><h2>${nice(sel)}</h2><button data-go="1" aria-label="Next day">›</button></div></section>`+
H.map(([id,name,f])=>`<section><h2>${name}</h2>${id=='prayer'?P.map(p=>box('p',p,p,r.p?.[p])).join(''):box(id,'done','Completed',r[id]?.done)}${body(id,r)}${f.map(x=>input(r,id,x)).join('')}${id=='sleep'?`<p id="slept">Slept: ${hm(sleepMin(r.sleep))}</p>`:''}</section>`).join('')+
`<section><h2>Content creation</h2><p id="goal">${weekGoal()}</p>${listView(r,'content','Add video')}</section><section id="rem">${remCard()}</section><section>${duaCard()}</section><section>${input(r,'day',['notes','Personal notes for the day','area'])}<p>Changes save automatically.</p></section>`}

function calView(){const list=YEAR.filter(d=>+d.slice(5,7)==month),pad=(new Date(list[0]).getUTCDay()+6)%7;
return `<section><div class="row"><button data-m="-1" aria-label="Previous month">‹</button><h2>${new Date(list[0]).toLocaleString('en',{month:'long',timeZone:'UTC'})} 2027</h2><button data-m="1" aria-label="Next month">›</button></div>
<div class="cal">${['Mo','Tu','We','Th','Fr','Sa','Su'].map(x=>`<b>${x}</b>`).join('')}${'<i></i>'.repeat(pad)}${list.map(d=>`<button data-d="${d}" class="${pct(d)==100?'full':days[d]?'part':''} ${d==sel?'sel':''}">${+d.slice(8)}</button>`).join('')}</div>
<p>Green: complete. Gold: partly tracked. Plain: untracked.</p></section>`}

function repView(){let list=[sel];
if(period=='week'){const s=add(sel,-((new Date(sel).getUTCDay()+6)%7));list=range(s,add(s,6))}
if(period=='month')list=YEAR.filter(d=>d.slice(0,7)==sel.slice(0,7));
const total=h=>list.reduce((s,d)=>s+(+days[d]?.[h]?.min||0),0),slept=list.map(d=>sleepMin(days[d]?.sleep)).filter(Boolean),p=past(list);
let body;
if(period=='day')body=dailyReport();
else body=`<table><tr><th>Habit</th><th>Total done</th><th>Study / activity time</th></tr>${H.map(([id,name])=>`<tr><td>${name}</td><td>${+list.reduce((s,d)=>s+val(days[d],id),0).toFixed(1)} of ${list.length}</td><td>${['ex','hsc','ielts','ai','quran'].includes(id)?hm(total(id)):'–'}</td></tr>`).join('')}</table>
<p>Average sleep: ${slept.length?hm(slept.reduce((a,b)=>a+b)/slept.length):'no data'} (${slept.length} nights)</p>
${period=='week'?`<p>${weekGoal()}</p>`:''}<table><tr><th>Date</th><th>Status</th></tr>${list.map(d=>`<tr><td>${nice(d)}</td><td>${d>today()&&!days[d]?'Upcoming':days[d]?pct(d)+'%':'Untracked'}</td></tr>`).join('')}</table>`;
return `<div class="row no-print">${['day','week','month'].map(x=>`<button data-p="${x}" class="${x==period?'on':''}">${x=='day'?'Daily':x=='week'?'Weekly':'Monthly'}</button>`).join('')}<button id="print">Print / Save as PDF</button></div>
<section><h2>${{day:'Daily',week:'Weekly',month:'Monthly'}[period]} report</h2><p>${nice(list[0])}${list.length>1?' to '+nice(list.at(-1)):''}. Progress: ${period=='day'?pct(sel):avg(p)}%</p>${body}</section>`}

function setView(){return `<section>${favCard()}</section><section><label>Theme<select id="theme">${['auto','light','dark'].map(x=>`<option ${x==meta.theme?'selected':''}>${x}</option>`).join('')}</select></label></section>
<section><h2>Backup</h2><p>Last backup: ${meta.backup||'never'}. Export weekly and keep a copy off this phone.</p><button id="export">Export backup</button><label>Restore a backup<input type="file" id="import" accept=".json,application/json"></label><button id="reset">Reset all data</button></section>
<section><h2>About</h2><p>Version 4. Your records stay on this device.</p></section>`}

function render(){document.documentElement.dataset.theme=meta.theme=='auto'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):meta.theme;
$('#today').textContent=nice(today())+' (Dhaka)';
view.innerHTML={day:dayView,cal:calView,rep:repView,set:setView}[tab]();
document.querySelectorAll('nav button').forEach(b=>b.className=b.dataset.v==tab?'on':'')}

view.addEventListener('input',e=>{const {h,k}=e.target.dataset;if(!h)return;const t=e.target;
if(t.type=='number'&&t.value!=='')t.value=Math.min(1440,Math.max(0,+t.value));
const r=days[sel]||={};if(h=='ielts'&&k!='done')skills(r);(r[h]||={})[k]=t.type=='checkbox'?t.checked:t.value;
if(h=='ielts'&&k!='done'){r.ielts.min=sum(SK.map(([s])=>r.ielts[s+'Min']));$('#sum-ielts').textContent='Total: '+hm(+r.ielts.min||0)}
queue(sel);
if(h=='sleep')$('#slept').textContent='Slept: '+hm(sleepMin(r.sleep));
if(t.type=='checkbox'){$('#stats').innerHTML=stats();$('#graph').innerHTML=graph();if(band(pct(sel))!=curBand)$('#rem').innerHTML=remCard()}});

view.addEventListener('change',async e=>{const t=e.target;flush();
if(t.id=='theme'){meta.theme=t.value;await put('meta',meta);render()}
if(t.id=='import'&&t.files[0]){try{const b=JSON.parse(await t.files[0].text());
const list=Object.entries(b.days);
if(b.app!='tracker2027'||!list.every(([d,r])=>YEAR.includes(d)&&r&&typeof r=='object'))throw 0;
const clash=list.filter(([d])=>days[d]).length;
if(confirm(`Merge ${list.length} days? ${clash} existing days will be replaced by the backup. Other days are kept.`)){for(const [d,r] of list){days[d]=r;await put(d,r)}meta.favs=[...new Set([...(meta.favs||[]),...(b.meta?.favs||[])])];await put('meta',meta);alert('Backup restored.')}}
catch{alert('This is not a valid tracker backup. Nothing was changed.')}render()}});

document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;flush();
if(d.v)tab=d.v;
else if(d.go)sel=clamp(add(sel,+d.go));
else if(d.m)month=Math.min(12,Math.max(1,month+ +d.m));
else if(d.d){sel=d.d;tab='day';scrollTo(0,0)}
else if(d.p)period=d.p;
else if(d.g)gmode=d.g;
else if(d.add){listOf(days[sel]||={},d.add).push(d.add=='hsc'?{subject:'',min:'',note:''}:{title:'',platform:'YouTube',status:'Idea',link:'',note:''});queue(sel);flush()}
else if(d.del){if(!confirm('Delete this entry?'))return;const a=listOf(days[sel],d.del);a.splice(+d.i,1);if(d.del=='hsc')days[sel].hsc.min=sum(a.map(x=>x.min));queue(sel);flush()}
else if(b.id=='print')return print();
else if(b.id=='export'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({app:'tracker2027',meta,days})],{type:'application/json'}));a.download=`tracker-backup-${today()}.json`;a.click();meta.backup=today();await put('meta',meta)}
else if(b.id=='reset'){if(prompt('This deletes every record. Export a backup first. Type DELETE to continue.')!='DELETE')return;await req(db.transaction('kv','readwrite').objectStore('kv').clear());days={};meta={theme:'auto'}}
render()});

(async()=>{try{const o=indexedDB.open('tracker2027',1);o.onupgradeneeded=()=>o.result.createObjectStore('kv');db=await req(o);
const s=db.transaction('kv').objectStore('kv');const [keys,vals]=await Promise.all([req(s.getAllKeys()),req(s.getAll())]);
keys.forEach((k,i)=>{if(k=='meta')meta=vals[i];else if(vals[i]&&typeof vals[i]=='object')days[k]=vals[i]});
try{bank=await(await fetch('reminders.json')).json()}catch{}
render();navigator.storage?.persist?.();navigator.serviceWorker?.register('service-worker.js')}
catch{view.textContent='Storage could not open. Use Chrome outside private mode.'}})();

let bank=[],cur,curBand;
const band=p=>p>=90?'high':p>=70?'good':p>=50?'mid':p>=25?'low':'start';
const MSG={high:'Excellent progress. Be grateful, stay humble and keep steady.',good:'Very good progress. Keep building gently.',mid:'You have made a real start. Patience and consistency help.',low:'Every small effort counts. Try one more manageable thing.',start:'Be gentle with yourself. One good action is a fresh beginning.'};
function pick(b){const pool=bank.filter(x=>x.for.includes(b)),seen=meta.seen||=[];
const rank=x=>seen.lastIndexOf(x.id);cur=pool.sort((a,z)=>rank(a)-rank(z))[0];curBand=b;
if(cur){seen.push(cur.id);meta.seen=seen.slice(-20);put('meta',meta)}}
const card=x=>`<p>${x.type}</p><p class="ar" dir="rtl" lang="ar">${x.ar}</p>${x.pron?`<p lang="bn">${x.pron}</p>`:''}<p lang="bn">${x.bn}</p><p><a href="${x.src}" target="_blank" rel="noopener">${x.ref}</a></p><p><small>App’s note: ${x.note}</small></p><button data-fav="${x.id}">${meta.favs?.includes(x.id)?'★ Saved':'☆ Save'}</button>`;
function remCard(){if(!bank.length)return'';const b=band(pct(sel));if(b!=curBand)pick(b);
const away=sel>='2027-01-04'&&sel<=today()&&[1,2,3].every(n=>!days[add(sel,-n)]);
const next=H.find(h=>h[0]!='commit'&&val(days[sel],h[0])<1);
return `<h2>Today’s reminder</h2><p>${away?'Welcome back. Today is a good day to return, one step at a time.':MSG[b]}</p>${next&&b!='high'?`<p>For tomorrow, try to begin with: ${next[1]}.</p>`:''}${card(cur)} <button id="another">Another Reminder</button>`}
function duaCard(){const d=bank.filter(x=>x.type=='Dua');return d.length?`<h2>Daily Dua</h2>${card(d[Math.floor(Date.parse(sel)/864e5)%d.length])}`:''}
function favCard(){const f=bank.filter(x=>meta.favs?.includes(x.id));return `<h2>Saved reminders</h2>${f.map(card).join('<hr>')||'<p>Tap ☆ Save on a reminder to keep it here.</p>'}`}
document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;
if(b.id=='another'){pick(curBand);$('#rem').innerHTML=remCard()}
else if(b.dataset.fav){const f=meta.favs||=[],id=b.dataset.fav,i=f.indexOf(id);i<0?f.push(id):f.splice(i,1);await put('meta',meta);render()}});
