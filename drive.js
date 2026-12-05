/* مزامنة جوجل درايف: بيانات كل مستخدم في مجلد التطبيق المخفي بحسابه */
const GCLIENT_ID=window.__GID||'59506515779-7bkfjbeelqfui8u9v3qp5s21c2jfb670.apps.googleusercontent.com';
const GSCOPE='https://www.googleapis.com/auth/drive.appdata';
const GM=()=>{try{return JSON.parse(localStorage.getItem('lawc.sync')||'{}')}catch(e){return{}}};
const GMset=m=>localStorage.setItem('lawc.sync',JSON.stringify(Object.assign(GM(),m)));
const G={tok:null,exp:0,tc:null,busy:false,status:'',timer:null};
function gstat(s){G.status=s;const e=document.getElementById('gstat');if(e)e.textContent=s}
function gready(){return GCLIENT_ID.indexOf('PASTE_')!==0}
function gloadGIS(){return new Promise((res,rej)=>{if(window.google&&google.accounts&&google.accounts.oauth2)return res();const s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';s.onload=res;s.onerror=()=>rej(new Error('offline'));document.head.appendChild(s)})}
function gtoken(interactive){return new Promise(async(res,rej)=>{
 if(G.tok&&Date.now()<G.exp-60000)return res(G.tok);
 try{await gloadGIS()}catch(e){return rej(e)}
 G.tc=google.accounts.oauth2.initTokenClient({client_id:GCLIENT_ID,scope:GSCOPE,callback:r=>{if(r.error)return rej(new Error(r.error));G.tok=r.access_token;G.exp=Date.now()+(r.expires_in||3600)*1000;GMset({linked:1});res(G.tok)},error_callback:e=>rej(new Error(e.type||'popup'))});
 G.tc.requestAccessToken({prompt:interactive?'select_account':''})})}
async function gapi(path,opt,iface){const t=await gtoken(iface);opt=opt||{};opt.headers=Object.assign({Authorization:'Bearer '+t},opt.headers||{});const r=await fetch(path,opt);if(r.status===401){G.tok=null;throw new Error('auth')}if(!r.ok)throw new Error('http'+r.status);return r}
async function gfind(name){const q=encodeURIComponent(`name='${name}'`);const r=await gapi(`https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&fields=files(id,modifiedTime)`);return (await r.json()).files[0]||null}
async function gup(name,blob,id){const meta=id?{}:{name,parents:['appDataFolder']};const b='lawb'+Math.random().toString(36).slice(2);
 const body=new Blob([`--${b}\r\nContent-Type: application/json\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: ${blob.type||'application/octet-stream'}\r\n\r\n`,blob,`\r\n--${b}--`]);
 const url=id?`https://www.googleapis.com/upload/drive/v3/files/${id}?uploadType=multipart&fields=id,modifiedTime`:`https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,modifiedTime`;
 const r=await gapi(url,{method:id?'PATCH':'POST',headers:{'Content-Type':'multipart/related; boundary='+b},body});return r.json()}
async function gdl(id){return (await gapi(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`)).blob()}
const isEmptyDB=d=>!['clients','cases','hearings','docs','payments','expenses','invoices','tasks','deadlines','team'].some(k=>(d[k]||[]).length);
async function gsync(interactive){
 if(!gready()||G.busy||(!interactive&&!GM().linked)||!navigator.onLine)return;G.busy=true;gstat('جارٍ المزامنة...');
 try{
  const m=GM();let f=await gfind('db.json');
  if(!f){const o=await gup('db.json',new Blob([JSON.stringify(DB)],{type:'application/json'}));GMset({dbId:o.id,remoteMod:o.modifiedTime,dirty:0})}
  else if(f.modifiedTime===m.remoteMod&&m.dbId===f.id&&(!isEmptyDB(DB)||m.dirty)){if(m.dirty){const o=await gup('db.json',new Blob([JSON.stringify(DB)],{type:'application/json'}),f.id);GMset({remoteMod:o.modifiedTime,dirty:0})}}
  else{ /* النسخة السحابية تغيّرت أو جهاز جديد */
   const remote=JSON.parse(await (await gdl(f.id)).text());
   let useRemote=true;
   if(!isEmptyDB(DB)&&(m.dirty||m.dbId!==f.id)){useRemote=await ask('توجد بيانات على هذا الجهاز وأخرى على جوجل درايف. موافق = استخدام نسخة درايف (استبدال بيانات الجهاز). إلغاء = رفع بيانات هذا الجهاز مكانها.')}
   if(useRemote){DB=Object.assign(EMPTY(),remote);DB.settings=Object.assign(EMPTY().settings,DB.settings||{});localStorage.setItem(KEY,JSON.stringify(DB));GMset({dbId:f.id,remoteMod:f.modifiedTime,dirty:0});renderShell();rerender()}
   else{const o=await gup('db.json',new Blob([JSON.stringify(DB)],{type:'application/json'}),f.id);GMset({dbId:f.id,remoteMod:o.modifiedTime,dirty:0})}}
  const pf=GM().pend||[];for(const id of pf.slice()){const b=await fget(id);if(b){const e=await gfind('f_'+id);await gup('f_'+id,b,e&&e.id)}GMset({pend:(GM().pend||[]).filter(x=>x!==id)})}
  GMset({last:new Date().toISOString()});gstat('تمت المزامنة '+new Date().toTimeString().slice(0,5));
 }catch(e){gstat(e.message==='offline'||!navigator.onLine?'لا يوجد اتصال، سيتم الرفع لاحقاً':'تعذرت المزامنة، اضغط "إعادة الاتصال"')}
 G.busy=false;const b=document.getElementById('gbtn');if(b)b.style.display=''}
function gschedule(){GMset({dirty:1});if(!GM().linked)return;clearTimeout(G.timer);G.timer=setTimeout(()=>gsync(false),2500)}
const _save=save;save=function(){_save();gschedule()};
const _fput=fput;fput=async function(id,b){await _fput(id,b);if(GM().linked){GMset({pend:[...(GM().pend||[]),id]});gschedule()}};
const _fget=fget;fget=async function(id){let b=await _fget(id);if(!b&&GM().linked&&navigator.onLine){try{const e=await gfind('f_'+id);if(e){b=await gdl(e.id);await _fput(id,b)}}catch(x){}}return b};
const _fdel=fdel;fdel=async function(id){await _fdel(id);if(GM().linked&&navigator.onLine){try{const e=await gfind('f_'+id);if(e)await gapi('https://www.googleapis.com/drive/v3/files/'+e.id,{method:'DELETE'})}catch(x){}}};
function gcard(){const m=GM();return`<div class="card"><h2>المزامنة مع جوجل درايف</h2><p class="sub">تُحفظ بياناتك في مساحة مخفية بحساب جوجل الخاص بك (لا يراها أحد غيرك ولا المطوّر). النسخة المحلية تعمل بدون إنترنت وتُرفع عند الاتصال. لا توجد مشاركة بين أكثر من مستخدم.</p>${gready()?`<div class="row"><button class="btn pri" id="gbtn" onclick="gsync(true)">${m.linked?'إعادة الاتصال / مزامنة الآن':'تسجيل الدخول بحساب جوجل'}</button><span id="gstat" class="sub">${esc(G.status||(m.last?'آخر مزامنة: '+m.last.slice(0,16).replace('T',' '):'غير متصل'))}</span></div>${m.linked?'<div class="row" style="margin-top:8px"><button class="btn" onclick="gout()">فصل الحساب من هذا الجهاز</button></div>':''}`:'<p class="sub">⚠ لم يتم ربط التطبيق بعد بمعرّف عميل جوجل، المزامنة غير مفعّلة.</p>'}</div>`}
function gout(){if(G.tok&&window.google)try{google.accounts.oauth2.revoke(G.tok)}catch(e){}G.tok=null;localStorage.removeItem('lawc.sync');rerender()}
const _ps=PAGES.settings;PAGES.settings=()=>{const h=_ps();return h.replace(/<h1>الإعدادات<\/h1>/,'<h1>الإعدادات</h1>'+gcard())};
window.addEventListener('online',()=>gsync(false));
setTimeout(()=>gsync(false),1500);
try{rerender()}catch(e){}
