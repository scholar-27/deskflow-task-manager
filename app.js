const db = supabase.createClient(https://qzsayawzofnvttunmibg.supabase.co, sb_publishable_faYR9Q7O546UVsksQJB5LQ_YxoDEew6);
const $ = s => document.querySelector(s), main = $('main');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const RANK = {Critical:0, High:1, Medium:2, Low:3};
const STATES = ['Available','On Leave','Unavailable','Working Remotely'];
let me, tasks=[], sops=[], routines=[], people=[], tab='Today', range=1, query='';
const boss = () => me.role !== 'backup';
const day = d => new Date(d).toLocaleDateString('en-CA');
const open = () => tasks.filter(t => t.status !== 'done').sort((a,b) =>
  (b.urgent-a.urgent) || (a.urgent && b.urgent ? b.created_at.localeCompare(a.created_at) : 0) ||
  (RANK[a.priority]-RANK[b.priority]) || String(a.deadline||'9').localeCompare(b.deadline||'9'));
const late = t => t.status!=='done' && t.deadline && new Date(t.deadline) < new Date();
const run = async q => { const {data,error} = await q; if (error) { alert(error.message); throw error; } return data; };

async function load() {
  await run(db.rpc('generate_routines'));
  [tasks,sops,routines,people] = await Promise.all(['tasks','sops','routines','profiles'].map(t => run(db.from(t).select('*'))));
  me = people.find(p => p.id === me.id); render();
}
async function start(session) {
  $('#login').hidden = !!session; $('#app').hidden = !session;
  if (!session) return;
  const p = await run(db.from('profiles').select('*').eq('id', session.user.id).single());
  if (p.role === 'none') { alert('Ask the admin to give your account a role.'); return db.auth.signOut(); }
  me = p; tab = p.role === 'backup' ? 'Backup mode' : 'Today'; load();
}
const btn = (label, act, id, cls='outline-success') => `<button class="btn btn-sm btn-${cls} me-1 noprint" data-act="${act}" data-id="${id}">${label}</button>`;
function card(t, extra='') {
  const s = sops.find(x => x.id === t.sop_id);
  return `<div class="item ${t.urgent?'urgent':''} ${extra}"><h3 class="h6">${esc(t.title)}</h3>
  <div class="small">${t.urgent?'Urgent, ':''}${t.priority}, ${t.status}${t.deadline?', due '+new Date(t.deadline).toLocaleString():''}
  ${late(t)?' <b class="text-danger">Overdue</b>':''}${t.status!=='done'&&day(t.created_at)<day(Date.now())?' (carried forward)':''}</div>
  <p class="pre mb-2">${esc([t.description,t.instructions].filter(Boolean).join('\n'))}</p>
  ${t.status==='pending'?btn('Start task','start',t.id):''}${t.status!=='done'?btn('Mark completed','done',t.id,'success'):''}
  ${s?btn('Show SOP','show',s.id):''}${boss()?btn('Edit','task',t.id)+btn('Delete','del-tasks',t.id,'outline-danger'):''}</div>`;
}
const sopCard = s => `<details class="item" id="s${s.id}"><summary>${esc(s.title)} (${esc(s.category)})</summary>
 <h4 class="h6 mt-2">Steps</h4><p class="pre">${esc(s.steps)}</p><h4 class="h6">Common errors and solutions</h4><p class="pre">${esc(s.errors)}</p>
 ${(s.files||[]).map(f=>btn(esc(f.split('/').pop()),'file',esc(f))).join('')}
 ${boss()?btn('Edit','sop',s.id)+btn('Delete','del-sops',s.id,'outline-danger'):''}</details>`;
function report() {
  const from = new Date(); from.setHours(0,0,0,0); from.setDate(from.getDate()-range+1);
  return tasks.filter(t => t.status!=='done' || new Date(t.completed_at) >= from);
}
function render() {
  const primary = people.find(p => p.role === 'primary'), away = primary && ['On Leave','Unavailable'].includes(primary.availability);
  $('#who').textContent = `DeskFlow, ${me.name} (${me.role})`;
  $('nav').innerHTML = ['Today','Routine','SOPs','Backup mode','Reports','QR code'].map(t=>`<button class="${t===tab?'on':''}" data-act="tab" data-id="${t}">${t}</button>`).join('');
  const o = open(), done = tasks.filter(t => t.completed_at && day(t.completed_at)===day(Date.now())).length;
  const pct = done+o.length ? Math.round(done*100/(done+o.length)) : 0;
  let h = away ? `<div class="alert alert-warning">${esc(primary.name)} is ${primary.availability}. ${o.length} responsibilities are pending. Open Backup mode.</div>` : '';
  if (tab==='Today') {
    const f = o[0];
    const why = f && (f.urgent?'it is the newest urgent task':late(f)?`it is the top ${f.priority} task and is overdue`:`it has the highest priority (${f.priority}) and the nearest deadline at that level`);
    h += `<p>${new Date().toDateString()}. ${o.length} pending, ${o.filter(t=>t.urgent).length} urgent, ${done} completed today.</p>
    <div class="progress mb-3"><div class="progress-bar bg-success" style="width:${pct}%">${pct}%</div></div>
    ${boss()?btn('Add task','task','')+btn('Add urgent task','urgent','','danger'):''}
    ${me.role==='primary'?`<select id="avail" class="form-select w-auto d-inline-block">${STATES.map(s=>`<option ${s===me.availability?'selected':''}>${s}</option>`).join('')}</select>`:''}
    ${f?`<h2 class="h5 mt-3">Do this first, because ${why}</h2>${card(f,'now')}<h2 class="h5">Then, in this order</h2>${o.slice(1).map(t=>card(t)).join('')}`:'<p class="mt-3">No pending tasks.</p>'}`;
  }
  if (tab==='Routine') h += (boss()?btn('Add routine','routine',''):'') + routines.map(r=>`<div class="item mt-2"><b>${esc(r.title)}</b>, ${r.frequency}, ${r.priority} ${boss()?btn('Edit','routine',r.id)+btn('Delete','del-routines',r.id,'outline-danger'):''}</div>`).join('');
  if (tab==='SOPs') h += `${boss()?btn('Add SOP','sop',''):''}<input id="q" class="form-control my-2" placeholder="Search SOPs" value="${esc(query)}"><div id="list"></div>`;
  if (tab==='Backup mode') h += `<h2 class="h5">Pending work and how to do it</h2>${o.map(t=>card(t)+(t.sop_id?sops.filter(s=>s.id===t.sop_id).map(sopCard).join(''):'')).join('')||'<p>No pending tasks.</p>'}`;
  if (tab==='Reports') { const r = report();
    h += `<div class="noprint">${[[1,'Daily'],[7,'Weekly'],[30,'Monthly']].map(([n,l])=>btn(l,'range',n,n==range?'success':'outline-success')).join('')}${btn('Export CSV','csv','')}${btn('Print or save PDF','print','')}</div>
    <p class="mt-2">Last ${range} day(s): ${r.filter(t=>t.status==='done').length} completed, ${r.filter(t=>t.status!=='done').length} pending, ${r.filter(t=>t.urgent).length} urgent, ${r.filter(late).length} overdue.</p>
    <div class="table-responsive"><table class="table bg-white"><tr><th>Task<th>Priority<th>Status<th>Urgent<th>Overdue</tr>${r.map(t=>`<tr><td>${esc(t.title)}<td>${t.priority}<td>${t.status}<td>${t.urgent?'Yes':''}<td>${late(t)?'Yes':''}`).join('')}</table></div>`; }
  if (tab==='QR code') h += `<p>Scan to open DeskFlow. Sign-in is still required.</p><div id="qr" class="bg-white p-3 d-inline-block"></div><div class="mt-2">${btn('Download PNG','png','')}</div>`;
  main.innerHTML = h;
  if (tab==='SOPs') search();
  if (tab==='QR code') new QRCode($('#qr'), {text: location.origin+location.pathname, width:256, height:256});
}
function search() {
  $('#list').innerHTML = sops.filter(s=>[s.title,s.category,s.steps,s.errors].join(' ').toLowerCase().includes(query.toLowerCase()))
    .sort((a,b)=>a.category.localeCompare(b.category)).map(sopCard).join('') || '<p>No SOPs found.</p>';
}
const opts = (list, v) => list.map(([k,l])=>`<option value="${k}" ${String(k)===String(v)?'selected':''}>${esc(l)}</option>`).join('');
function edit(kind, row={}) {
  const table = kind+'s', f = $('#dlg form');
  const input = (n,l,type='text',req='') => `<label class="d-block mb-2">${l}<input class="form-control" name="${n}" type="${type}" value="${type==='file'?'':esc(row[n])}" ${req}></label>`;
  const area = (n,l) => `<label class="d-block mb-2">${l}<textarea class="form-control" name="${n}">${esc(row[n])}</textarea></label>`;
  const select = (n,l,list) => `<label class="d-block mb-2">${l}<select class="form-select" name="${n}">${opts(list,row[n])}</select></label>`;
  const pr = Object.keys(RANK).map(p=>[p,p]), sl = [['','None'],...sops.map(s=>[s.id,s.title])];
  let h = input('title','Title','text','required');
  if (kind==='task') { const d = row.deadline && new Date(row.deadline);
    row = {priority:'Medium', ...row};
    h += select('priority','Priority',pr) + `<label class="d-block mb-2">Deadline<input class="form-control" type="datetime-local" name="deadline" value="${d?new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,16):''}"></label>` + area('description','Description') + area('instructions','Instructions') + select('sop_id','SOP',sl); }
  if (kind==='routine') h += select('frequency','Repeats (weekly: Monday, monthly: 1st)',['daily','weekly','monthly'].map(x=>[x,x])) + select('priority','Priority',pr) + area('instructions','Instructions') + select('sop_id','SOP',sl);
  if (kind==='sop') h += input('category','Category','text','required') + area('steps','Step-by-step instructions') + area('errors','Common errors and solutions') + '<label class="d-block mb-2">Files and screenshots<input class="form-control" type="file" name="upload" multiple accept=".pdf,.doc,.docx,.xls,.xlsx,image/*"></label>';
  f.innerHTML = h + '<button class="btn btn-success me-2">Save</button><button type="button" class="btn btn-light" data-act="close">Cancel</button>';
  f.onsubmit = async e => { e.preventDefault(); const save = e.submitter; save.disabled = true;
    try { const v = Object.fromEntries(new FormData(f)); delete v.upload;
      if ('sop_id' in v) v.sop_id = v.sop_id || null;
      if ('deadline' in v) v.deadline = v.deadline ? new Date(v.deadline).toISOString() : null;
      if (kind==='task' && row.urgent) v.urgent = true;
      if (kind==='sop') { v.files = [...(row.files||[])];
        for (const file of f.upload.files) { const path = `${crypto.randomUUID()}/${file.name.replace(/[^\w.-]/g,'_')}`;
          await run(db.storage.from('sops').upload(path, file)); v.files.push(path); } }
      await run(row.id ? db.from(table).update(v).eq('id',row.id) : db.from(table).insert(v));
      $('#dlg').close(); await load();
    } finally { save.disabled = false; } };
  $('#dlg').showModal();
}
document.onclick = async e => {
  const b = e.target.closest('[data-act]'); if (!b) return; const {act,id} = b.dataset;
  if (act==='tab') { tab=id; render(); }
  if (act==='range') { range=+id; render(); }
  if (act==='close') $('#dlg').close();
  if (act==='task') edit('task', tasks.find(t=>t.id==id));
  if (act==='urgent') edit('task', {urgent:true, priority:'Critical'});
  if (act==='routine') edit('routine', routines.find(t=>t.id==id));
  if (act==='sop') edit('sop', sops.find(t=>t.id==id));
  if (act.startsWith('del-') && confirm('Delete this permanently?')) { await run(db.from(act.slice(4)).delete().eq('id',id)); load(); }
  if (act==='start' || act==='done') { await run(db.rpc('set_status',{task:+id, new_status: act==='done'?'done':'in progress'})); load(); }
  if (act==='show') { tab='SOPs'; query=''; render(); const d=$('#s'+id); d.open=true; d.scrollIntoView(); }
  if (act==='file') { const d = await run(db.storage.from('sops').createSignedUrl(id, 300)); location.assign(d.signedUrl); }
  if (act==='print') print();
  if (act==='png') { const a=document.createElement('a'); a.href=$('#qr canvas').toDataURL(); a.download='deskflow-qr.png'; a.click(); }
  if (act==='csv') { const cell = v => `"${String(v??'').replace(/^[=+\-@]/,"'$&").replace(/"/g,'""')}"`;
    const rows = [['Task','Priority','Status','Urgent','Overdue','Deadline','Completed'], ...report().map(t=>[t.title,t.priority,t.status,t.urgent,!!late(t),t.deadline,t.completed_at])];
    const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(cell).join(',')).join('\n')],{type:'text/csv'})); a.download='deskflow-report.csv'; a.click(); }
};
document.oninput = e => { if (e.target.id==='q') { query=e.target.value; search(); } };
document.onchange = async e => { if (e.target.id==='avail') { await run(db.rpc('set_availability',{state:e.target.value})); load(); } };
const OWNER = 'varshajhaa11@gmail.com';
$('#login').onsubmit = async e => {
  e.preventDefault(); const {username, password} = e.target.elements;
  if (username.value.trim().toLowerCase() !== 'scholar') return alert('Wrong username or password.');
  const {error} = await db.auth.signInWithPassword({email: OWNER, password: password.value});
  if (error) return alert(error.message);
  e.target.reset();
};
$('#out').onclick = () => db.auth.signOut();
db.auth.onAuthStateChange((ev, s) => { if (ev!=='TOKEN_REFRESHED') setTimeout(()=>{ if (ev!=='SIGNED_IN' || $('#app').hidden) start(s); }); });
