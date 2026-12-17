(()=>{"use strict";
const K="recuperacion-v5:",D=()=>new Date().toLocaleDateString("en-CA"),R=(k,d)=>{try{return JSON.parse(localStorage.getItem(K+k)||JSON.stringify(d))}catch{return d}},W=(k,v)=>localStorage.setItem(K+k,JSON.stringify(v)),E=v=>String(v??"").replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[m]));
// ==================== SUPABASE v5.4 ====================
const SBKEY=K+"supabaseConfig";
let sb=null, sbUser=null, cloudBusy=false;
let analysisMonth=new Date().toLocaleDateString("en-CA").slice(0,7);
function getSBConfig(){
 const automatic=window.SUPABASE_CONFIG;
 if(automatic?.url&&automatic?.anonKey)return {url:automatic.url,key:automatic.anonKey};
 try{return JSON.parse(localStorage.getItem(SBKEY)||"null")}catch{return null}
}
function setSBConfig(c){localStorage.setItem(SBKEY,JSON.stringify(c))}
function initSB(){const c=getSBConfig(); if(c?.url&&c?.key&&window.supabase?.createClient){try{sb=window.supabase.createClient(c.url,c.key)}catch(e){sb=null}}}
async function refreshSBUser(){if(!sb)return null; const {data}=await sb.auth.getUser(); sbUser=data?.user||null; return sbUser}
function accountView(){const c=getSBConfig(); return `<section class="card"><div class="head"><div><small>CUENTA Y SINCRONIZACIÓN</small><h2>Supabase</h2></div><span class="badge">${sbUser?"Conectado":"No conectado"}</span></div><div class="cardnote"><b>Tu privacidad:</b> usa únicamente la URL de tu proyecto y la clave pública <b>anon</b>. Nunca pegues aquí una <b>service_role key</b>.</div><h3>1. Configuración</h3><label>URL del proyecto Supabase<input id="sburl" value="${E(c?.url||"")}" placeholder="https://xxxxx.supabase.co"></label><label>Clave pública anon<input id="sbkey" type="password" value="${E(c?.key||"")}" placeholder="eyJ..."></label><div class="actions"><button class="primary" data-act="saveSB">Guardar conexión</button><button data-act="testSB">Probar conexión</button></div>${sbUser?`<hr><h3>Sesión</h3><p>Cuenta: <b>${E(sbUser.email||"Usuario autenticado")}</b></p><button class="danger" data-act="logoutSB">Cerrar sesión</button>`:`<hr><h3>2. Iniciar sesión</h3><label>Correo<input id="authEmail" type="email" autocomplete="email"></label><label>Contraseña<input id="authPass" type="password" autocomplete="current-password"></label><div class="actions"><button class="primary" data-act="loginSB">Iniciar sesión</button><button data-act="signupSB">Crear cuenta</button></div>`}<hr><h3>3. Sincronización</h3><p class="muted">${sbUser?"La aplicación puede subir tus registros locales a Supabase y recuperar los datos de tu cuenta en este dispositivo.":"Conecta Supabase e inicia sesión para activar la sincronización."}</p>${sbUser?`<div class="actions"><button class="primary" data-act="pushSB">Subir datos locales</button><button data-act="pullSB">Descargar datos de Supabase</button></div>`:""}</section>`}
async function saveSB(){const url=document.getElementById("sburl")?.value.trim().replace(/\/$/,"");const key=document.getElementById("sbkey")?.value.trim();if(!url||!key)return alert("Completa la URL y la clave pública anon.");if(!/^https:\/\/[^\s]+\.supabase\.co$/.test(url))return alert("La URL debe ser la URL del proyecto, por ejemplo https://xxxxx.supabase.co");if(/service_role/i.test(key))return alert("No uses una service_role key. Usa la clave pública anon.");setSBConfig({url,key});initSB();await refreshSBUser();alert(sb?"Conexión guardada. Ahora inicia sesión o prueba la conexión.":"No se pudo inicializar Supabase.");render()}
async function testSB(){if(!sb)initSB();if(!sb)return alert("Guarda primero la configuración.");try{const {error}=await sb.from("daily_routines").select("id",{count:"exact",head:true});if(error)throw error;alert("Conexión con Supabase correcta.")}catch(e){alert("No se pudo conectar: "+(e.message||e))}}
async function loginSB(){if(!sb)initSB();if(!sb)return alert("Configura Supabase primero.");const email=document.getElementById("authEmail")?.value.trim(),password=document.getElementById("authPass")?.value;if(!email||!password)return alert("Completa correo y contraseña.");const {error}=await sb.auth.signInWithPassword({email,password});if(error)return alert(error.message);await refreshSBUser();await pullSB(true);render()}
async function signupSB(){if(!sb)initSB();if(!sb)return alert("Configura Supabase primero.");const email=document.getElementById("authEmail")?.value.trim(),password=document.getElementById("authPass")?.value;if(!email||!password)return alert("Completa correo y contraseña.");if(password.length<6)return alert("La contraseña debe tener al menos 6 caracteres.");const {data,error}=await sb.auth.signUp({email,password});if(error)return alert(error.message);alert(data?.session?"Cuenta creada y sesión iniciada.":"Cuenta creada. Revisa tu correo si Supabase solicita confirmar la cuenta.");await refreshSBUser();render()}
async function logoutSB(){if(sb)await sb.auth.signOut();sbUser=null;render()}
async function upsertTable(table,rows){if(!sbUser||!rows.length)return;const {error}=await sb.from(table).upsert(rows,{onConflict:"id"});if(error)throw error}
async function upsertHabitDaily(rows){
 if(!sbUser||!rows.length)return;
 // Normaliza y deduplica localmente por la clave real de la tabla.
 const unique=new Map();
 rows.forEach(row=>{
  const normalized={...row,entry_date:row.entry_date||D()};
  unique.set(`${normalized.habit_id}::${normalized.entry_date}`,normalized);
 });
 // Evita depender del onConflict de PostgREST: busca la fila y la actualiza
 // por su id; solo inserta cuando todavía no existe.
 for(const row of unique.values()){
  const {id:incomingId,...values}=row;
  const {data:existing,error:lookupError}=await sb
   .from("habit_daily")
   .select("id")
   .eq("habit_id",row.habit_id)
   .eq("entry_date",row.entry_date)
   .maybeSingle();
  if(lookupError)throw lookupError;
  if(existing?.id){
   const {error:updateError}=await sb.from("habit_daily").update(values).eq("id",existing.id);
   if(updateError)throw updateError;
  }else{
   const {error:insertError}=await sb.from("habit_daily").insert(row);
   if(insertError){
    // Si otra sincronización insertó la misma clave simultáneamente,
    // recupera la fila ganadora y actualízala en vez de duplicarla.
    if(insertError.code==="23505"){
     const {data:conflict,error:retryLookupError}=await sb
      .from("habit_daily").select("id")
      .eq("habit_id",row.habit_id)
      .eq("entry_date",row.entry_date).maybeSingle();
     if(retryLookupError)throw retryLookupError;
     if(!conflict?.id)throw insertError;
     const {error:retryUpdateError}=await sb.from("habit_daily").update(values).eq("id",conflict.id);
     if(retryUpdateError)throw retryUpdateError;
    }else throw insertError;
   }
  }
 }
}
async function pushSB(silent=false){if(cloudBusy)return; if(!sbUser)return alert("Inicia sesión primero.");cloudBusy=true;try{await upsertTable("mood_entries",moods.map(m=>({id:m.id||crypto.randomUUID(),user_id:sbUser.id,entry_date:m.date,sleep_hours:m.sleep,exercise_minutes:Number(m.exercise)||0,accelerated_thoughts:m.racing,anxiety:m.anguish,irritability:m.irritability,elevated_mood:m.elevated,stable_mood:m.stable||"",low_mood:m.low,menstrual_period:m.menstrual,psychosis:m.psychosis,alcohol_marijuana:m.substances,medications:m.medications,thoughts:m.notes,triggers:m.triggers||"",healthy_action:m.healthy_action||"",consumption_status:m.consumption_status||""})));
await upsertTable("mood_medications",meds.map(m=>({id:m.id,user_id:sbUser.id,medication_name:m.name,name:m.name,daily_dose:m.dose,dose:m.dose,daily_quantity:Number(m.quantity??1),quantity:String(m.quantity??1),active:true})));
await upsertTable("mood_medication_logs",medLogs.map(l=>({id:l.id||crypto.randomUUID(),user_id:sbUser.id,medication_id:l.medId,entry_date:l.date,taken:!!l.taken,quantity_taken:Number(l.doses)||0})));
await upsertTable("habits",habits.map(h=>({id:h.id,user_id:sbUser.id,name:h.name,description:h.description||"",target_value:Number(h.target)||0,unit:h.unit,active:true})));
await upsertHabitDaily(hlogs.map(l=>({user_id:sbUser.id,habit_id:l.hid,entry_date:l.date||l.entry_date||l.log_date||D(),value:Number(l.value)||0,completed:!!l.done,detail:l.notes||l.detail||""})));
await upsertTable("daily_routines",routine.map(r=>({id:r.id,user_id:sbUser.id,activity_date:r.date||null,start_time:r.start,end_time:r.end,title:r.title,notes:r.notes,active:true})));
await upsertTable("personal_commitments",commit.map(c=>({id:c.id,user_id:sbUser.id,title:c.title,description:c.notes||"",commitment_date:c.date,commitment_time:c.time||null,type:c.category||"Personal",completed:!!c.done,priority:c.priority||"media",notes:c.location?"Lugar: "+c.location:""})));
await upsertTable("daily_risk_logs",risks.map(r=>({id:r.id,user_id:sbUser.id,entry_date:r.date,thought:r.thought,situation:r.situation,trigger:r.trigger,emotion:r.emotion||"",craving_level:Number(r.intensity)||0,action_taken:r.response,result:r.consumption,consumed:r.consumption==="Tuve consumo",notes:r.immediate?"Riesgo inmediato":""})));
await upsertTable("emergency_kit",emergency.map(e=>({id:e.id,user_id:sbUser.id,title:e.t,description:e.c,action:e.c,priority:1,active:true})));
if(!silent)alert("Datos locales sincronizados con Supabase.");return true;
}catch(e){console.error(e);alert("Error al sincronizar: "+(e.message||e));return false;}finally{cloudBusy=false}}
async function pullSB(silent=false){if(!sbUser)return;if(cloudBusy)return;cloudBusy=true;try{let q=async t=>{const {data,error}=await sb.from(t).select("*");if(error)throw error;return data||[]};const [ms,md,mdl,hs,hl,rt,cm,rk,em]=await Promise.all([q("mood_entries"),q("mood_medications"),q("mood_medication_logs"),q("habits"),q("habit_daily"),q("daily_routines"),q("personal_commitments"),q("daily_risk_logs"),q("emergency_kit")]);moods=ms.map(x=>({id:x.id,date:x.entry_date,sleep:x.sleep_hours,exercise:x.exercise_minutes,racing:x.accelerated_thoughts,anguish:x.anxiety,irritability:x.irritability,elevated:x.elevated_mood,stable:x.stable_mood,low:x.low_mood,menstrual:x.menstrual_period,psychosis:x.psychosis,substances:x.alcohol_marijuana,medications:x.medications,notes:x.thoughts,triggers:x.triggers,healthy_action:x.healthy_action,consumption_status:x.consumption_status}));meds=md.map(x=>({id:x.id,name:x.medication_name??x.name??"",dose:x.daily_dose??x.dose??"",quantity:x.daily_quantity??x.quantity??1}));medLogs=mdl.map(x=>({id:x.id,medId:x.medication_id,date:x.entry_date??x.log_date,taken:x.taken,doses:x.quantity_taken??x.doses??0}));habits=hs.map(x=>({id:x.id,name:x.name,description:x.description,target:Number(x.target_value)||0,unit:x.unit}));hlogs=hl.map(x=>({id:x.id,hid:x.habit_id,date:x.entry_date??x.log_date??D(),value:x.value,done:x.completed,notes:x.detail??x.notes??""}));routine=rt.map(x=>({id:x.id,start:String(x.start_time||"").slice(0,5),end:String(x.end_time||"").slice(0,5),title:x.title||"",notes:x.notes||""}));commit=cm.map(x=>({id:x.id,date:x.commitment_date,time:x.commitment_time?String(x.commitment_time).slice(0,5):"",title:x.title||"",category:x.type||"Personal",location:"",notes:x.notes||x.description||"",done:!!x.completed}));risks=rk.map(x=>({id:x.id,date:x.entry_date,thought:x.thought||"",situation:x.situation||"",trigger:x.trigger||"",intensity:x.craving_level||0,response:x.action_taken||"",consumption:x.result||"No tuve consumo",immediate:(x.notes||"").includes("Riesgo inmediato")}));emergency=em.map(x=>({id:x.id,t:x.title||"",c:x.description||x.action||""}));const local={moods,meds,medLogs,habits,hlogs,routine,commit,risks,emergency};Object.entries(local).forEach(([k,v])=>W(k,v));if(!silent)alert("Datos descargados desde Supabase.");render();}catch(e){console.error(e);alert("Error al descargar: "+(e.message||e));}finally{cloudBusy=false}}
function wireCloud(){initSB();if(sb){sb.auth.getUser().then(({data})=>{sbUser=data?.user||null;render()});sb.auth.onAuthStateChange((_event,session)=>{sbUser=session?.user||null;render()})}}

let tab=localStorage.getItem(K+"tab")||"home",moods=R("moods",[]),
oldMeds=(()=>{try{return JSON.parse(localStorage.getItem("recuperacion-v4:meds")||"null")}catch{return null}})(),
meds=R("meds",oldMeds||[]),medLogs=R("medLogs",[]),habits=R("habits",[{id:crypto.randomUUID(),name:"Beber agua",unit:"ml",target:2000},{id:crypto.randomUUID(),name:"Ejercicio",unit:"minutos",target:30},{id:crypto.randomUUID(),name:"Leer / estudiar",unit:"minutos",target:30}]),hlogs=R("hlogs",[]),commit=R("commit",[]),risks=R("risks",[]),routine=R("routine",[{id:crypto.randomUUID(),time:"06:00",title:"Levantarse",notes:""},{id:crypto.randomUUID(),time:"06:30",title:"Desayuno",notes:""},{id:crypto.randomUUID(),time:"07:00",title:"Planificar el día",notes:""},{id:crypto.randomUUID(),time:"18:00",title:"Actividad física",notes:""},{id:crypto.randomUUID(),time:"21:00",title:"Completar ficha del ánimo",notes:""},{id:crypto.randomUUID(),time:"23:00",title:"Dormir",notes:""}]),emergency=R("emergency",[
{id:crypto.randomUUID(),t:"1. Detenerme",c:"Alejarme de la situación de riesgo y no tomar decisiones impulsivas."},
{id:crypto.randomUUID(),t:"2. Alejarme del consumo",c:"Salir de lugares o situaciones asociadas al consumo. No conducir si estoy alterado o bajo efectos."},
{id:crypto.randomUUID(),t:"3. Contactar apoyo",c:"Llamar a una persona de confianza y decir claramente que necesito compañía."},
{id:crypto.randomUUID(),t:"4. Buscar ayuda",c:"Contactar a un profesional o acudir a un servicio de urgencias si el riesgo no disminuye."},
{id:crypto.randomUUID(),t:"5. Emergencia inmediata",c:"Si existe peligro inmediato, no quedarse solo y contactar al servicio de emergencias de la localidad."}]);
let reminder=localStorage.getItem(K+"reminder")||"21:00";routine=routine.map(r=>({id:r.id,start:r.start||r.time||"08:00",end:r.end||r.time||"09:00",title:r.title||"",notes:r.notes||""}));
const mood=d=>moods.find(x=>x.date===d)||{date:d}, done=m=>["sleep","exercise","racing","anguish","irritability","elevated","low","menstrual","psychosis","substances","notes"].some(k=>m[k]);
const menuItems=[
 ["home",`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/></svg>`,"Resumen de hoy"],
 ["mood",`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V13h4v7M10 20V8h4v12M16 20V4h4v16"/></svg>`,"Carta del ánimo"],
 ["habits",`<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="m7 12 3 3 7-7"/></svg>`,"Hábitos"],
 ["routine",`<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18M8 14h3M8 17h7"/></svg>`,"Horario"],
 ["commitments",`<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></svg>`,"Compromisos"],
 ["risk",`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4a5 5 0 0 0-9 3 5 5 0 0 0 1 9 5 5 0 0 0 8 4zM12 4a5 5 0 0 1 9 3 5 5 0 0 1-1 9 5 5 0 0 1-8 4zM12 4v16M7 9h2M15 9h2M7 14h2M15 14h2"/></svg>`,"Pensamientos y riesgos"],
 ["emergency",`<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M12 10v8M8 14h8"/></svg>`,"Kit de emergencia"],
 ["analysis",`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h9l4 4v14H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM14 3v5h5M8 12h8M8 16h8M8 8h2"/></svg>`,"Carta de ánimo mensual"]
];
function nav(){return menuItems.map(([id,ico,label])=>`<button class="side-link ${tab===id?"active":""}" data-tab="${id}"><span class="nav-ico">${ico}</span><span>${label}</span></button>`).join("")}
function shell(c){
 const date=new Date().toLocaleDateString("es-CL",{weekday:"long",day:"numeric",month:"long",year:"numeric"});
 document.getElementById("app").innerHTML=`<div class="app-layout">
 <aside class="sidebar"><div class="brand"><span class="brand-mark">✦</span><span>Recuperación y<br>Rutina Personal</span></div><nav class="side-nav">${nav()}</nav><div class="sidebar-quote">Disciplina hoy,<br>bienestar mañana.</div><button class="sidebar-logout" data-act="logoutSB"><span class="logout-icon">↪</span>Salir</button></aside>
 <div class="workspace"><header class="app-header"><div><small>RECUPERACIÓN Y RUTINA PERSONAL</small><h1>${tab==="home"?"Hola, Patricio 👋":menuItems.find(x=>x[0]===tab)?.[2]||"Mi espacio"}</h1><p>${tab==="home"?"Seguimos avanzando en tu proceso.":"Un día a la vez. Cada registro cuenta."}</p></div><div class="header-tools"><span class="date-pill">▦ &nbsp;${date}</span><button class="profile-button" data-act="logoutSB" aria-label="Salir">Salir</button></div></header><main class="page-content">${c}</main></div>
 <nav class="mobile-bottom"><button data-tab="home" class="${tab==="home"?"active":""}"><span>${menuItems[0][1]}</span>Inicio</button><button data-tab="mood" class="${tab==="mood"?"active":""}"><span>${menuItems[1][1]}</span>Ánimo</button><button data-tab="habits" class="${tab==="habits"?"active":""}"><span>${menuItems[2][1]}</span>Hábitos</button><button data-tab="routine" class="${tab==="routine"?"active":""}"><span>${menuItems[3][1]}</span>Horario</button><button data-more="1"><span><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="18" r="2.5"/></svg></span>Más</button></nav>
 <div class="mobile-more-panel" id="mobileMore">${menuItems.slice(4).map(([id,ico,label])=>`<button data-tab="${id}"><span>${ico}</span>${label}</button>`).join("")}<button class="mobile-logout" data-act="logoutSB"><span class="logout-icon">↪</span>Salir</button></div>
 </div>`;
 document.querySelectorAll("[data-tab]").forEach(x=>x.onclick=()=>{tab=x.dataset.tab;W("tab",tab);render()});
 document.querySelector("[data-more]")?.addEventListener("click",()=>document.getElementById("mobileMore")?.classList.toggle("open"));
 bind();
}
function choices(n,v,a=["Sin registro","Leve","Moderado","Marcado","Severo"]){
return `<div class="choices" data-choice-group="${E(n)}">${a.map(x=>`<button type="button" class="choice ${v===x?"selected":""}" data-choice="${E(n)}" data-value="${E(x)}">${E(x)}</button>`).join("")}<input type="hidden" name="${E(n)}" value="${E(v||"")}"></div>`;
}
function moodView(){let m=mood(D());
const med=meds.map(x=>{let l=medLogs.find(z=>z.medId==x.id&&z.date==m.date)||{};return `<div class="medrow"><div class="medinfo"><b>${E(x.name)}</b><small>Dosis diaria: ${E(x.dose||"—")} · Cantidad: ${E(x.quantity||1)}</small></div><label class="take"><input type="checkbox" data-med="${x.id}" ${l.taken?"checked":""}> Tomado hoy</label><input class="mini" type="number" min="0" max="99" data-doses="${x.id}" value="${E(l.doses??0)}" aria-label="Cantidad tomada"><button type="button" data-med-edit="${x.id}">Editar</button><button type="button" class="danger" data-med-delete="${x.id}">Eliminar</button></div>`}).join("");
return `<section class="card"><div class="head"><div><small>CARTA DEL ÁNIMO · REGISTRO DIARIO · v5.4</small><h2>Completar mi ficha del ánimo</h2></div><label>Fecha<input id="md" type="date" value="${E(m.date)}"></label></div><div class="cardnote">Selecciona cada indicador directamente. La opción elegida queda resaltada de inmediato.</div><div class="med-header"><div><b>MEDICAMENTOS</b><span>Nombre del medicamento · Dosis diaria · Cantidad</span></div><button class="secondary" data-act="addMed">+ Agregar medicamento</button></div><div class="meds">${med||'<p class="muted">No hay medicamentos configurados. Agrega el primero para llevar control diario.</p>'}</div><div class="grid2"><label><b>HORAS TOTALES DE SUEÑO</b><input id="sleep" type="number" min="0" max="24" step=".5" value="${E(m.sleep)}"></label><label><b>EJERCICIO</b><input id="exercise" type="number" min="0" max="600" value="${E(m.exercise)}" placeholder="minutos"></label></div><div class="row"><b>PENSAMIENTO ACELERADO</b>${choices("racing",m.racing)}</div><div class="row"><b>ANGUSTIA / DESESPERACIÓN</b>${choices("anguish",m.anguish)}</div><div class="band orange">IRRITABILIDAD</div><div class="row"><b>Nivel</b>${choices("irritability",m.irritability)}</div><div class="band yellow">ÁNIMO ELEVADO</div><div class="row"><b>Nivel</b>${choices("elevated",m.elevated)}</div><div class="stable">ESTABLE <span>○</span></div><div class="band orange">ÁNIMO BAJO</div><div class="row"><b>Nivel</b>${choices("low",m.low)}</div><div class="row"><b>PERÍODO MENSTRUAL</b>${choices("menstrual",m.menstrual,["Sí","No","Sin registro"])}</div><div class="row"><b>PSICOSIS</b>${choices("psychosis",m.psychosis,["Sí","No","Sin registro"])}</div><div class="row"><b>ALCOHOL / MARIHUANA</b>${choices("substances",m.substances,["Sí","No","Sin registro"])}</div><div class="row"><b>MEDICAMENTOS TOMADOS SEGÚN LO INDICADO</b>${choices("medications",m.medications,["Sí","No","Parcial / olvidé alguna dosis","Sin registro"])}</div><label class="notes"><b>OBSERVACIONES</b><textarea id="notes">${E(m.notes)}</textarea></label><button class="primary" data-act="saveMood">Guardar ficha del día</button></section>`}
function habitsView(){let rows=habits.map(h=>{let l=hlogs.find(x=>x.hid==h.id&&x.date==D())||{};return `<div class="habitrow"><div><b>${E(h.name)}</b><small>Meta: ${E(h.target)} ${E(h.unit)}</small></div><input type="number" min="0" step=".1" data-hv="${h.id}" value="${E(l.value||0)}"><label><input type="checkbox" data-hd="${h.id}" ${l.done?"checked":""}> Hecho</label><button data-he="${h.id}">Editar</button><button class="danger" data-hx="${h.id}">Eliminar</button></div>`}).join("");return `<section class="card"><div class="head"><div><small>HÁBITOS</small><h2>Hábitos diarios</h2></div><button class="primary" data-act="addHabit">+ Crear hábito</button></div><p class="muted">Define hábitos editables y registra la cantidad realizada cada día: agua en ml, ejercicio en minutos/tipo, lectura o estudio en minutos, etc.</p>${rows}<button class="primary" data-act="saveHabits">Guardar hábitos de hoy</button></section>`}
function routineView(){let items=routine.slice().sort((a,b)=>(a.start||"").localeCompare(b.start||"")).map(r=>'<div class="routineitem"><time><b>'+E(r.start)+'</b><small>hasta</small><b>'+E(r.end)+'</b></time><span><b>'+E(r.title)+'</b><small>'+E(r.notes)+'</small></span><button data-re="'+r.id+'">Editar</button><button class="danger" data-rx="'+r.id+'">Eliminar</button></div>').join("");return `<section class="card"><div class="head"><div><small>HORARIO DIARIO</small><h2>Mis rutinas</h2></div><button class="primary" data-act="addRoutine">+ Agregar actividad</button></div><p class="muted">Cada actividad tiene hora de inicio y hora de fin.</p>${items}<hr><h3>Recordatorio de la ficha</h3><div class="rem"><input id="rem" type="time" value="${E(reminder)}"><button data-act="saveReminder">Guardar</button><button data-act="notify">Activar notificaciones</button></div></section>`}
function commitmentsView(){let items=commit.slice().sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time)).map(c=>'<div class="commit"><div><b>'+E(c.date)+' '+E(c.time)+'</b><strong>'+E(c.title)+'</strong><small>'+E(c.category)+(c.location?" · "+E(c.location):"")+(c.notes?" · "+E(c.notes):"")+'</small></div><label><input type="checkbox" data-cdone="'+c.id+'" '+(c.done?"checked":"")+'> '+(c.done?"Completado":"Pendiente")+'</label><button data-ce="'+c.id+'">Editar</button><button class="danger" data-cx="'+c.id+'">Eliminar</button></div>').join("");return `<section class="card"><div class="head"><div><small>COMPROMISOS PERSONALES</small><h2>Citas, trámites y pendientes</h2></div><button class="primary" data-act="addCommit">+ Agregar</button></div><p class="muted">Citas médicas, retiro de medicamentos, trámites, pagos, llamadas y otros compromisos.</p>${items}</section>`}
function riskView(){return `<section class="card"><div class="head"><h2>Pensamientos y situaciones de riesgo</h2><button class="primary" data-act="addRisk">+ Registrar</button></div><div class="safety"><b>Registro:</b> pensamiento → situación → disparador → intensidad → cómo la enfrenté → consumo.</div>${risks.slice().reverse().map(r=>`<div class="riskcard"><div><b>${E(r.date)}</b><strong>${E(r.situation||"Situación")}</strong><small>Pensamiento: ${E(r.thought||"—")}</small><small>Disparador: ${E(r.trigger||"—")}</small><small>Cómo la enfrenté: ${E(r.response||"—")}</small></div><span>Intensidad ${r.intensity}/10<br><b>${E(r.consumption)}</b></span><button data-riske="${r.id}">Editar</button><button class="danger" data-riskx="${r.id}">Eliminar</button></div>`).join("")||"<p class='muted'>No hay situaciones registradas.</p>"}</section>`}
function emergencyView(){return `<section class="card emergency"><div class="head"><h2>Kit de emergencias</h2><button class="secondary" data-act="addEmergency">+ Agregar recurso</button></div><div class="alert"><b>Si existe peligro inmediato:</b> prioriza la seguridad, no te quedes solo, aléjate de la situación peligrosa y contacta a una persona de confianza o a un servicio de urgencias/emergencias.</div>${emergency.map(e=>`<div class="emrow"><div><b>${E(e.t)}</b><p>${E(e.c)}</p></div><button data-ee="${e.id}">Editar</button></div>`).join("")}</section>`}
function analysisView(){
 const [year,month]=analysisMonth.split("-").map(Number);
 const days=new Date(year,month,0).getDate();
 const monthRows=moods.filter(m=>(m.date||"").startsWith(analysisMonth)).sort((a,b)=>a.date.localeCompare(b.date));
 const value=v=>v===null||v===undefined||v===""?"—":E(v);
 const fields=[
  ["Sueño (horas)","sleep"],["Ejercicio (minutos)","exercise"],
  ["Pensamiento acelerado","racing"],["Angustia / desesperación","anguish"],
  ["Irritabilidad","irritability"],["Ánimo elevado","elevated"],
  ["Ánimo estable","stable"],["Ánimo bajo","low"],
  ["Período menstrual","menstrual"],["Psicosis","psychosis"],
  ["Alcohol / marihuana","substances"],["Medicamentos según indicación","medications"]
 ];
 const rows=Array.from({length:days},(_,i)=>{
  const date=`${analysisMonth}-${String(i+1).padStart(2,"0")}`;
  const m=monthRows.find(x=>x.date===date);
  const dateLabel=`${String(i+1).padStart(2,"0")}/${String(month).padStart(2,"0")}/${year}`;
  if(!m)return `<tr class="no-entry"><th>${dateLabel}</th><td colspan="${fields.length}">Sin ficha registrada</td></tr>`;
  const dailyRow=`<tr class="mood-day-row"><th>${dateLabel}</th>${fields.map(([label,key])=>`<td data-label="${E(label)}">${value(typeof key==="function"?key(m):m[key])}</td>`).join("")}</tr>`;
  const observationRow=`<tr class="observation-row"><th>Observaciones</th><td colspan="${fields.length}">${m.notes?E(m.notes):"Sin observaciones registradas."}</td></tr>`;
  return dailyRow+observationRow;
 }).join("");
 const monthName=new Date(year,month-1,1).toLocaleDateString("es-CL",{month:"long",year:"numeric"});
 return `<section class="card analysis-card" id="analysisReport">
  <div class="analysis-toolbar no-print">
   <div><small>CARTA DEL ÁNIMO</small><h2>Registro mensual</h2><p class="muted">Consulta los valores reales guardados en cada ficha diaria.</p></div>
   <div class="analysis-actions">
    <label for="analysisPeriodMonth">Período mensual
     <select id="analysisPeriodMonth">${Array.from({length:12},(_,i)=>`<option value="${String(i+1).padStart(2,"0")}" ${month===i+1?"selected":""}>${new Date(2000,i,1).toLocaleDateString("es-CL",{month:"long"})}</option>`).join("")}</select>
    </label>
    <label for="analysisPeriodYear">Año
     <select id="analysisPeriodYear">${Array.from(new Set([year,...moods.map(m=>Number((m.date||"").slice(0,4))).filter(Number.isFinite),new Date().getFullYear()])).filter(y=>y>1900).sort((a,b)=>b-a).map(y=>`<option value="${y}" ${y===year?"selected":""}>${y}</option>`).join("")}</select>
    </label>
    <button class="primary" data-act="consultMoodMonth">Consultar</button>
    <button data-act="downloadMoodPdf">Descargar PDF</button>
   </div>
  </div>
  <div class="print-heading"><h1>Carta del ánimo</h1><p>${E(monthName)}</p></div>
  <div class="analysis-summary"><b>${E(monthName)}</b><span>${monthRows.length} de ${days} días con ficha registrada</span></div>
  <div class="analysis-table-wrap"><table class="analysis-table"><thead><tr><th>Fecha</th>${fields.map(([label])=>`<th>${E(label)}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table></div>
  <p class="muted analysis-footnote">— = sin dato registrado. Los valores se muestran tal como fueron almacenados; no se interpretan como cumplimiento ni como resultado positivo.</p>
 </section>`;
}
function home(){
 const m=mood(D()),todayLogs=hlogs.filter(x=>x.date===D()),completed=todayLogs.filter(x=>x.done).length;
 const pending=commit.filter(x=>x.date===D()&&!x.done).length;
 const moodLabel=m.stable?"Estable":m.elevated||m.low||m.irritability||"Sin registro";
 const moodCount=moods.filter(x=>x.date?.startsWith(D().slice(0,7))).length;
 const habitRows=habits.slice(0,5).map(h=>{const l=todayLogs.find(x=>x.hid==h.id);return `<div class="summary-row"><span>${E(h.name)}</span><b class="${l?.done?"positive-text":""}">${l?.done?"✓ Hecho":E(l?.value||0)+" "+E(h.unit||"")}</b></div>`}).join("");
 const progress=habits.length?Math.round(completed/habits.length*100):0;
 const lastDay=new Date(new Date().getFullYear(),new Date().getMonth()+1,0).getDate();
 const weekDays=Array.from({length:lastDay},(_,i)=>{const d=`${D().slice(0,8)}${String(i+1).padStart(2,"0")}`;return `<span class="mood-day ${moods.some(x=>x.date===d)?"has-entry":""}"></span>`}).join("");
 return `<section class="home-dashboard">
 <div class="welcome-hero"><div class="hero-copy"><span class="status-line">● ${done(m)?"REGISTRADO":"HOY ES UNA NUEVA OPORTUNIDAD"}</span><h2>Un día a la vez.</h2><p>Cada elección consciente es un avance real en tu recuperación.</p></div><div class="hero-stats"><div><strong>${completed}</strong><span>hábitos<br>completados hoy</span></div><div><strong>${pending}</strong><span>compromisos<br>pendientes</span></div></div><div class="hero-landscape" aria-hidden="true">☀</div></div>
 <div class="quick-actions">
 <button class="quick-action featured" data-tab="mood"><span>＋</span><b>Completar<br>mi ficha del ánimo</b></button>
 <button class="quick-action" data-tab="analysis"><span>▤</span><b>Ver<br>Carta del ánimo</b></button>
 <button class="quick-action" data-tab="habits"><span>✓</span><b>Registrar<br>hábitos</b></button>
 <button class="quick-action" data-tab="routine"><span>▦</span><b>Ver<br>mi horario</b></button>
 <button class="quick-action" data-tab="commitments"><span>◎</span><b>Revisar<br>compromisos</b></button>
 </div>
 <div class="dashboard-cards">
 <article class="dash-card"><h3><span>▤</span>Resumen de hoy</h3><div class="summary-row"><span>Mi ánimo</span><b class="status-chip">${E(moodLabel)}</b></div><div class="summary-row"><span>Hábitos cumplidos</span><b class="status-chip green">${completed} de ${habits.length}</b></div><div class="summary-row"><span>Compromisos</span><b class="status-chip ${pending?"amber":"green"}">${pending} pendientes</b></div><div class="summary-row"><span>Registro diario</span><b class="status-chip ${done(m)?"green":"amber"}">${done(m)?"Registrado":"Pendiente"}</b></div></article>
 <article class="dash-card progress-card"><h3><span>↗</span>Mi progreso</h3><p class="muted">Actividad de hábitos de hoy</p><div class="progress-highlight"><strong>${completed}/${habits.length}</strong><span>hábitos completados</span></div><div class="progress-track"><i style="width:${progress}%"></i></div><div class="progress-caption">${progress}% de tus hábitos diarios</div><div class="progress-note">La constancia se construye con pequeños pasos.</div></article>
 <article class="dash-card monthly-card"><h3><span>▥</span>Carta del ánimo mensual</h3><p>${new Date().toLocaleDateString("es-CL",{month:"long",year:"numeric"})}</p><div class="mood-grid">${weekDays}</div><div class="monthly-count">${moodCount} días con ficha registrada este mes</div><button class="primary full-button" data-tab="analysis">▥ &nbsp; Ver detalle mensual</button></article>
 </div>
 <div class="reminder-banner"><span class="reminder-leaf">✿</span><div><b>Recuerda</b><p>La recuperación es un proceso, no una carrera. Cada elección consciente cuenta.</p></div><strong>♡ &nbsp; Tú puedes</strong></div>
 </section>`;
}
function modal(x){
 document.body.insertAdjacentHTML("beforeend",`<div class="modal" id="modal"><div class="modalbox">${x}</div></div>`);
 const box=document.querySelector("#modal .modalbox");
 box?.querySelectorAll("button").forEach(button=>{
   if(button.textContent.trim().toLowerCase()==="cancelar"){
     button.type="button";
     button.onclick=close;
   }
 });
}
function close(){document.getElementById("modal")?.remove()}
function addHabit(id){let h=habits.find(x=>x.id==id)||{};modal(`<h2>${id?"Editar":"Crear"} hábito</h2><label>Nombre<input id="hn" value="${E(h.name)}"></label><label>Unidad<input id="hu" value="${E(h.unit||"minutos")}"></label><label>Meta diaria<input id="ht" type="number" value="${E(h.target||0)}"></label><div class="actions"><button class="primary" id="ok">Guardar</button><button onclick="close()">Cancelar</button></div>`);document.getElementById("ok").onclick=()=>{let n={id:id||crypto.randomUUID(),name:hn.value.trim(),unit:hu.value.trim()||"veces",target:Number(ht.value)||0};if(!n.name)return alert("Escribe el nombre.");let i=habits.findIndex(x=>x.id==id);i<0?habits.push(n):habits[i]=n;W("habits",habits);if(sbUser)void pushSB(true);close();render()}}
function addCommit(id){let c=commit.find(x=>x.id==id)||{date:D(),time:"",title:"",category:"Personal",location:"",notes:"",done:false};modal(`<h2>${id?"Editar":"Nuevo"} compromiso</h2><label>Fecha<input id="cd" type="date" value="${E(c.date)}"></label><label>Hora<input id="ct" type="time" value="${E(c.time)}"></label><label>Compromiso<input id="cn" value="${E(c.title)}"></label><label>Categoría<input id="cc" value="${E(c.category)}"></label><label>Lugar<input id="cl" value="${E(c.location)}"></label><label>Notas<input id="co" value="${E(c.notes)}"></label><div class="actions"><button class="primary" id="ok">Guardar</button><button onclick="close()">Cancelar</button></div>`);document.getElementById("ok").onclick=()=>{let n={id:id||crypto.randomUUID(),date:cd.value,time:ct.value,title:cn.value.trim(),category:cc.value.trim()||"Personal",location:cl.value.trim(),notes:co.value.trim(),done:c.done};if(!n.title)return alert("Escribe el compromiso.");let i=commit.findIndex(x=>x.id==id);i<0?commit.push(n):commit[i]=n;W("commit",commit);if(sbUser)void pushSB(true);close();render()}}
function addRisk(id){let r=risks.find(x=>x.id==id)||{date:D(),thought:"",situation:"",trigger:"",intensity:0,response:"",consumption:"No tuve consumo",immediate:false};modal(`<h2>${id?"Editar":"Registrar"} situación de riesgo</h2><label>Fecha<input id="rd" type="date" value="${E(r.date)}"></label><label>Pensamiento<textarea id="rt">${E(r.thought)}</textarea></label><label>Situación<textarea id="rs">${E(r.situation)}</textarea></label><label>Disparador<input id="rg" value="${E(r.trigger)}"></label><label>Intensidad 0–10<input id="ri" type="number" min="0" max="10" value="${E(r.intensity)}"></label><label>Cómo la enfrenté<textarea id="rr">${E(r.response)}</textarea></label><label>Consumo<select id="rc"><option>No tuve consumo</option><option>Tuve consumo</option><option>No estoy seguro</option></select></label><label><input id="rim" type="checkbox" ${r.immediate?"checked":""}> Riesgo inmediato</label><div class="actions"><button class="primary" id="ok">Guardar</button><button onclick="close()">Cancelar</button></div>`);rc.value=r.consumption;document.getElementById("ok").onclick=()=>{let n={id:id||crypto.randomUUID(),date:rd.value,thought:rt.value,situation:rs.value,trigger:rg.value,intensity:Math.max(0,Math.min(10,Number(ri.value)||0)),response:rr.value,consumption:rc.value,immediate:rim.checked};let i=risks.findIndex(x=>x.id==id);i<0?risks.push(n):risks[i]=n;W("risks",risks);if(sbUser)void pushSB(true);close();render()}}
function addRoutine(id){let r=routine.find(x=>x.id==id)||{start:"08:00",end:"09:00",title:"",notes:""};modal(`<h2>${id?"Editar":"Agregar"} actividad</h2><label>Hora de inicio<input id="rstart" type="time" value="${E(r.start)}"></label><label>Hora de fin<input id="rend" type="time" value="${E(r.end)}"></label><label>Actividad<input id="rtitle" value="${E(r.title)}"></label><label>Notas<input id="rnotes" value="${E(r.notes)}"></label><div class="actions"><button class="primary" id="ok">Guardar</button><button type="button" onclick="close()">Cancelar</button></div>`);document.getElementById("ok").onclick=()=>{let n={id:id||crypto.randomUUID(),start:rstart.value,end:rend.value,title:rtitle.value.trim(),notes:rnotes.value};if(!n.title)return alert("Escribe una actividad.");if(!n.start||!n.end)return alert("Indica hora de inicio y hora de fin.");let i=routine.findIndex(x=>x.id==id);i<0?routine.push(n):routine[i]=n;W("routine",routine);if(sbUser)void pushSB(true);close();render()}}function addEmergency(id){let e=emergency.find(x=>x.id==id)||{t:"",c:""};modal(`<h2>${id?"Editar":"Agregar"} recurso</h2><label>Título<input id="et" value="${E(e.t)}"></label><label>Contenido<textarea id="ec">${E(e.c)}</textarea></label><div class="actions"><button class="primary" id="ok">Guardar</button><button onclick="close()">Cancelar</button></div>`);document.getElementById("ok").onclick=()=>{let n={id:id||crypto.randomUUID(),t:et.value.trim(),c:ec.value.trim()};if(!n.t)return alert("Escribe un título.");let i=emergency.findIndex(x=>x.id==id);i<0?emergency.push(n):emergency[i]=n;W("emergency",emergency);if(sbUser)void pushSB(true);close();render()}}
async function saveMood(){
 const button=document.querySelector('[data-act="saveMood"]');
 if(button){button.disabled=true;button.textContent="Guardando…"}
 if(!sb){if(button){button.disabled=false;button.textContent="Guardar ficha del día"}return alert("No se pudo conectar con el servicio de almacenamiento. Recarga la aplicación e inténtalo nuevamente.")}
 if(!sbUser){if(button){button.disabled=false;button.textContent="Guardar ficha del día"}return render()}
 const date=document.getElementById("md").value||D();
 const m=mood(date);
 m.date=date;
 m.sleep=document.getElementById("sleep").value;
 m.exercise=document.getElementById("exercise").value;
 m.notes=document.getElementById("notes").value;
 ["racing","anguish","irritability","elevated","low","menstrual","psychosis","substances","medications"].forEach(k=>m[k]=document.querySelector(`input[name="${k}"]`)?.value||"");
 const dailyMedicationLog=[];
 document.querySelectorAll("[data-med]").forEach(x=>{
   const medId=x.dataset.med;
   const doses=Number(document.querySelector(`[data-doses="${medId}"]`)?.value||0);
   const log={medId,date,taken:x.checked,doses};
   dailyMedicationLog.push(log);
 });
 const idx=moods.findIndex(x=>x.date===date);
 if(idx<0)moods.push(m);else moods[idx]=m;
 medLogs=medLogs.filter(z=>z.date!==date);
 medLogs.push(...dailyMedicationLog);
 const row={
   id:m.id||crypto.randomUUID(),user_id:sbUser.id,entry_date:date,
   sleep_hours:m.sleep===""?null:Number(m.sleep),
   exercise_minutes:m.exercise===""?null:Number(m.exercise),
   accelerated_thoughts:m.racing||"",anxiety:m.anguish||"",
   irritability:m.irritability||"",elevated_mood:m.elevated||"",
   stable_mood:m.stable||"",low_mood:m.low||"",
   menstrual_period:m.menstrual||"",psychosis:m.psychosis||"",
   alcohol_marijuana:m.substances||"",medications:m.medications||"",
   thoughts:m.notes||"",triggers:m.triggers||"",
   healthy_action:m.healthy_action||"",consumption_status:m.consumption_status||"",
   medication_log:dailyMedicationLog
 };
 try{
   const {error}=await sb.from("mood_entries").upsert(row,{onConflict:"user_id,entry_date"});
   if(error)throw error;
   m.id=row.id;
   W("moods",moods);W("medLogs",medLogs);
   tab="analysis";localStorage.setItem(K+"tab",tab);
   render();
   alert("Ficha guardada correctamente. Se abrió tu carta de ánimo mensual.");
 }catch(e){
   console.error("Error al guardar ficha diaria:",e);
   if(button){button.disabled=false;button.textContent="Guardar ficha del día"}
   alert("No se pudo guardar la ficha en la base de datos. Tus datos permanecen en esta pantalla. Detalle: "+(e?.message||"Error de conexión o permisos RLS."));
 }
}
function addMed(id){let x=meds.find(m=>m.id==id)||{name:"",dose:"",quantity:1};modal(`<h2>${id?"Editar":"Agregar"} medicamento</h2><label>Nombre del medicamento<input id="mn" value="${E(x.name)}" placeholder="Ej.: medicamento indicado"></label><label>Dosis diaria<input id="mdose" value="${E(x.dose)}" placeholder="Ej.: 500 mg"></label><label>Cantidad diaria<input id="mqty" type="number" min="1" max="99" value="${E(x.quantity||1)}" placeholder="Ej.: 2"></label><p class="muted">Formato: nombre de medicamento + dosis diaria + cantidad diaria.</p><div class="actions"><button class="primary" id="ok">Guardar</button><button type="button" onclick="close()">Cancelar</button></div>`);document.getElementById("ok").onclick=()=>{const name=document.getElementById("mn").value.trim(),dose=document.getElementById("mdose").value.trim(),quantity=Math.max(1,Number(document.getElementById("mqty").value)||1);if(!name)return alert("Escribe el nombre del medicamento.");const n={id:id||crypto.randomUUID(),name,dose,quantity};const i=meds.findIndex(m=>m.id==id);i<0?meds.push(n):meds[i]=n;W("meds",meds);if(sbUser)void pushSB(true);close();render()}}
function bind(){
document.querySelectorAll("[data-action]").forEach(x=>x.onclick=()=>act(x.dataset.action));document.querySelectorAll("[data-act]").forEach(x=>x.onclick=()=>act(x.dataset.act));document.querySelectorAll("[data-he]").forEach(x=>x.onclick=()=>addHabit(x.dataset.he));document.querySelectorAll("[data-hx]").forEach(x=>x.onclick=()=>{habits=habits.filter(h=>h.id!=x.dataset.hx);W("habits",habits);render()});document.querySelectorAll("[data-ce]").forEach(x=>x.onclick=()=>addCommit(x.dataset.ce));document.querySelectorAll("[data-cx]").forEach(x=>x.onclick=()=>{commit=commit.filter(c=>c.id!=x.dataset.cx);W("commit",commit);if(sbUser)void pushSB(true);render()});document.querySelectorAll("[data-cdone]").forEach(x=>x.onchange=()=>{let c=commit.find(c=>c.id==x.dataset.cdone);c.done=x.checked;W("commit",commit);if(sbUser)void pushSB(true);render()});document.querySelectorAll("[data-re]").forEach(x=>x.onclick=()=>addRoutine(x.dataset.re));document.querySelectorAll("[data-rx]").forEach(x=>x.onclick=()=>{routine=routine.filter(r=>r.id!=x.dataset.rx);W("routine",routine);render()});document.querySelectorAll("[data-riske]").forEach(x=>x.onclick=()=>addRisk(x.dataset.riske));document.querySelectorAll("[data-riskx]").forEach(x=>x.onclick=()=>{risks=risks.filter(r=>r.id!=x.dataset.riskx);W("risks",risks);render()});document.querySelectorAll("[data-ee]").forEach(x=>x.onclick=()=>addEmergency(x.dataset.ee));document.querySelectorAll("[data-choice]").forEach(b=>b.onclick=()=>{const box=b.closest(".choices"),group=b.dataset.choice;box.querySelectorAll(".choice").forEach(q=>q.classList.remove("selected"));b.classList.add("selected");const hidden=box.querySelector(`input[name="${group}"]`);if(hidden)hidden.value=b.dataset.value});document.querySelectorAll("[data-med-edit]").forEach(b=>b.onclick=()=>addMed(b.dataset.medEdit));document.querySelectorAll("[data-med-delete]").forEach(b=>b.onclick=()=>{if(confirm("¿Eliminar este medicamento?")){meds=meds.filter(m=>m.id!==b.dataset.medDelete);medLogs=medLogs.filter(l=>l.medId!==b.dataset.medDelete);W("meds",meds);W("medLogs",medLogs);render()}})}
async function saveHabitLogs(){
 const date=D();
 document.querySelectorAll("[data-hv]").forEach(x=>{
  const id=x.dataset.hv;
  const previous=hlogs.filter(z=>!(z.hid==id&&(z.date||z.entry_date||z.log_date)==date));
  previous.push({hid:id,date,value:Number(x.value)||0,done:!!document.querySelector(`[data-hd="${id}"]`)?.checked});
  hlogs=previous;
 });
 const uniqueLogs=new Map();
 hlogs.forEach(log=>uniqueLogs.set(`${log.hid}::${log.date||log.entry_date||log.log_date||date}`,log));
 hlogs=[...uniqueLogs.values()];
 W("hlogs",hlogs);
 if(sbUser){
  const ok=await pushSB(true);
  if(!ok)return;
  alert("Hábitos guardados y sincronizados correctamente.");
 }else{
  alert("Hábitos guardados en este dispositivo. Inicia sesión para sincronizarlos con Supabase.");
 }
 render();
}
function act(a){if(a=="consultMoodMonth"){const mm=document.getElementById("analysisPeriodMonth")?.value,yy=document.getElementById("analysisPeriodYear")?.value;if(mm&&yy){analysisMonth=`${yy}-${mm}`;render()}return}if(a=="downloadMoodPdf"){document.body.classList.add("printing-report");const cleanup=()=>document.body.classList.remove("printing-report");window.addEventListener("afterprint",cleanup,{once:true});window.print();setTimeout(cleanup,1500);return}if(a=="saveSB")return saveSB();if(a=="testSB")return testSB();if(a=="loginSB")return loginSB();if(a=="signupSB")return signupSB();if(a=="logoutSB")return logoutSB();if(a=="pushSB")return pushSB();if(a=="pullSB")return pullSB();if(a=="saveMood")return saveMood();if(a=="addHabit")return addHabit();if(a=="addMed")return addMed();if(a=="saveHabits")return saveHabitLogs();if(a=="addCommit")return addCommit();if(a=="addRisk")return addRisk();if(a=="addRoutine")return addRoutine();if(a=="addEmergency")return addEmergency();if(a=="saveReminder"){reminder=document.getElementById("rem").value||"21:00";localStorage.setItem(K+"reminder",reminder);return alert("Recordatorio guardado.")}if(a=="notify"){if(!("Notification"in window))return alert("Este navegador no admite notificaciones.");Notification.requestPermission().then(p=>{if(p=="granted")new Notification("Recuperación",{body:"Notificaciones activadas."})});return}}
function loginView(){
 const configured=!!sb;
 document.getElementById("app").innerHTML=`<main class="login-wrap"><section class="card login-card"><div class="head"><div><small>ACCESO PRIVADO</small><h2>Recuperación</h2></div><span class="badge">Acceso protegido</span></div><p class="muted">Ingresa con la cuenta autorizada para acceder a tu información personal.</p>${configured?`<label>Correo electrónico<input id="authEmail" type="email" autocomplete="username" placeholder="Tu correo"></label><label>Contraseña<input id="authPass" type="password" autocomplete="current-password" placeholder="Tu contraseña"></label><button class="primary" id="privateLogin">Ingresar</button><p id="loginError" class="muted" role="status"></p>`:`<p class="error">No se pudo inicializar la conexión. Verifica la configuración automática de Supabase y recarga.</p>`}<small class="muted">El registro de nuevas cuentas está deshabilitado.</small></section></main>`;
 const btn=document.getElementById("privateLogin");
 if(btn)btn.onclick=async()=>{
   const email=document.getElementById("authEmail").value.trim(),password=document.getElementById("authPass").value;
   const status=document.getElementById("loginError");
   if(!email||!password){status.textContent="Ingresa correo y contraseña.";return}
   btn.disabled=true;btn.textContent="Verificando…";status.textContent="";
   try{
     const {error}=await sb.auth.signInWithPassword({email,password});
     if(error)throw error;
     await refreshSBUser();
     if(!sbUser)throw new Error("No se pudo validar la sesión.");
     await pullSB(true);
     render();
   }catch(e){status.textContent=e?.message||"No fue posible iniciar sesión.";btn.disabled=false;btn.textContent="Ingresar"}
 };
}
function render(){
 if(!sbUser){loginView();return}
 let c=tab=="home"?home():tab=="mood"?moodView():tab=="habits"?habitsView():tab=="routine"?routineView():tab=="commitments"?commitmentsView():tab=="risk"?riskView():tab=="emergency"?emergencyView():tab=="analysis"?analysisView():analysisView();
 shell(c);
}
addEventListener("load",async()=>{initSB();if(sb){try{await refreshSBUser();sb.auth.onAuthStateChange((_event,session)=>{sbUser=session?.user||null;render()})}catch(e){console.error(e)}}render()});
})();