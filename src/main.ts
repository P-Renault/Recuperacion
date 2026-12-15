import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import '../style.css';

type RecoveryLog = { id?: string; user_id: string; log_date: string; notes: string; mood: number };
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const db: SupabaseClient | null = SUPABASE_URL && SUPABASE_ANON_KEY
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })
  : null;
const root = document.querySelector<HTMLDivElement>('#root')!;
const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
const escapeHtml = (s: string) => s.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
let currentUser: { id: string; email?: string } | null = null;
let logs: RecoveryLog[] = [];
let habits: any[] = [];
let events: any[] = [];
let routine: any[] = [];
let busy = false;

function showConfigError() {
  root.innerHTML = `<main class="auth-wrap"><section class="auth-card"><div class="brand-mark">R</div><p class="eyebrow">SISTEMA PERSONAL</p><h1>Recuperación</h1><p class="muted">La aplicación aún no tiene configurada la conexión segura con Supabase.</p><p class="hint">Configura <code>VITE_SUPABASE_URL</code> y <code>VITE_SUPABASE_ANON_KEY</code> en las variables de entorno del despliegue y vuelve a publicar.</p></section></main>`;
}
function showLogin(message = '') {
  root.innerHTML = `<main class="auth-wrap"><section class="auth-card"><div class="brand-mark">R</div><p class="eyebrow">ACCESO PRIVADO</p><h1>Recuperación</h1><p class="muted">Ingresa con las credenciales autorizadas para continuar.</p><form id="login-form"><label>Correo electrónico<input id="email" type="email" autocomplete="username" required placeholder="tu correo"></label><label>Contraseña<input id="password" type="password" autocomplete="current-password" required placeholder="Tu contraseña"></label><button class="primary" id="login-button" type="submit">Ingresar al sistema</button><p class="error" id="login-error">${escapeHtml(message)}</p></form><p class="footnote">Acceso restringido. No existe registro público de usuarios.</p></section></main>`;
  document.querySelector<HTMLFormElement>('#login-form')!.addEventListener('submit', async e => {
    e.preventDefault(); if (!db || busy) return;
    const email = (document.querySelector<HTMLInputElement>('#email')!).value.trim();
    const password = document.querySelector<HTMLInputElement>('#password')!.value;
    setBusy(true, 'login-button', 'Verificando…');
    const { error } = await db.auth.signInWithPassword({ email, password });
    if (error) { setBusy(false, 'login-button', 'Ingresar al sistema'); document.querySelector('#login-error')!.textContent = 'No fue posible iniciar sesión. Revisa tus credenciales.'; }
  });
}
function setBusy(value: boolean, buttonId?: string, label?: string) {
  busy = value; const button = buttonId ? document.getElementById(buttonId) as HTMLButtonElement | null : null;
  if (button) { button.disabled = value; if (label) button.textContent = label; }
}
async function boot() {
  if (!db) { showConfigError(); return; }
  const { data: { session } } = await db.auth.getSession();
  currentUser = session?.user ? { id: session.user.id, email: session.user.email } : null;
  if (currentUser) await showApp(); else showLogin();
  db.auth.onAuthStateChange((_event, session) => {
    currentUser = session?.user ? { id: session.user.id, email: session.user.email } : null;
    if (currentUser) void showApp(); else showLogin();
  });
}
async function showApp() {
  if (!db || !currentUser) return;
  root.innerHTML = `<main class="app"><header class="topbar"><div><p class="eyebrow">ESPACIO PERSONAL</p><h1>Recuperación</h1></div><button class="quiet" id="logout">Cerrar sesión</button></header><nav class="tabs"><button data-tab="today" class="active">Hoy</button><button data-tab="routine">Rutina</button><button data-tab="calendar">Calendario</button><button data-tab="month">Carta de ánimo mensual</button></nav><section id="view" aria-live="polite"><div class="loading">Cargando tus registros…</div></section></main>`;
  document.querySelector('#logout')!.addEventListener('click', async () => { if (db) await db.auth.signOut(); });
  document.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach(b => b.addEventListener('click', () => void navigate(b.dataset.tab as 'today'|'month'|'routine'|'calendar')));
  await Promise.all([loadLogs(), loadSupportingData()]); await navigate('today');
}
async function loadLogs() {
  if (!db || !currentUser) return;
  const start = `${todayISO().slice(0,7)}-01`;
  const { data, error } = await db.from('recovery_logs').select('id,user_id,log_date,notes,mood').eq('user_id', currentUser.id).gte('log_date', start).order('log_date');
  if (error) { showDbError(error.message); return; }
  logs = (data || []) as RecoveryLog[];
}

async function loadSupportingData() {
  if (!db || !currentUser) return;
  const [h, e, r] = await Promise.all([
    db.from('habits').select('*').eq('active', true),
    db.from('calendar_events').select('*').gte('start_at', todayISO()).lt('start_at', `${todayISO()}T23:59:59`),
    db.from('routine_items').select('*').eq('active', true).order('start_time')
  ]);
  habits = h.data || []; events = e.data || []; routine = r.data || [];
}
function showDbError(_detail: string) {
  const view = document.querySelector('#view');
  if (view) view.innerHTML = `<section class="panel"><h2>No se pudieron cargar los registros</h2><p class="muted">Verifica que hayas ejecutado el archivo <code>supabase.sql</code> incluido en este paquete y que las políticas de acceso estén habilitadas.</p><button class="primary" id="retry">Reintentar</button></section>`;
  document.querySelector('#retry')?.addEventListener('click', async () => { await loadLogs(); await loadSupportingData(); await navigate('today'); });
}
async function navigate(tab: 'today'|'month'|'routine'|'calendar') {
  document.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  if (tab === 'month') renderMonth(); else if (tab === 'routine') renderRoutine(); else if (tab === 'calendar') renderCalendar(); else renderToday();
}
function renderToday() {
  const today = todayISO(); const entry = logs.find(x => x.log_date === today);
  const view = document.querySelector('#view'); if (!view) return;
  view.innerHTML = `<section class="welcome"><div><p class="eyebrow">${new Date().toLocaleDateString('es-CL',{weekday:'long',day:'numeric',month:'long'})}</p><h2>Un día a la vez.</h2><p>Registra cómo te sientes y reconoce tus avances.</p></div><div class="welcome-symbol">✦</div></section><section class="support-grid"><div class="panel"><p class="eyebrow">HÁBITOS ACTIVOS</p><h2>Hábitos de hoy</h2>${habits.length ? habits.map(h=>`<div class="support-row"><span>${escapeHtml(String(h.name || h.title || 'Hábito'))}</span><small>${escapeHtml(String(h.reminder_time || ''))}</small></div>`).join('') : '<p class="muted">No hay hábitos activos configurados.</p>'}</div><div class="panel"><p class="eyebrow">AGENDA</p><h2>Compromisos de hoy</h2>${events.length ? events.map(e=>`<div class="support-row"><span>${escapeHtml(String(e.title || 'Compromiso'))}</span><small>${new Date(e.start_at).toLocaleTimeString('es-CL',{hour:'2-digit',minute:'2-digit'})}</small></div>`).join('') : '<p class="muted">Sin compromisos para hoy.</p>'}</div></section><section class="panel"><div class="panel-head"><div><p class="eyebrow">SEGUIMIENTO DIARIO</p><h2>Ficha del día</h2></div><span class="status">${entry ? 'Guardada hoy' : 'Pendiente'}</span></div><form id="daily-form"><label>¿Cómo estuvo tu ánimo hoy?</label><div class="mood-options">${[1,2,3,4,5].map(n => `<label class="mood-option"><input type="radio" name="mood" value="${n}" ${(entry?.mood ?? 3)===n?'checked':''}><span>${['Muy difícil','Difícil','Regular','Bien','Muy bien'][n-1]}</span><b>${['☁','🌧','◐','☀','✦'][n-1]}</b></label>`).join('')}</div><label for="notes">Notas del día</label><textarea id="notes" rows="5" maxlength="5000" placeholder="¿Qué salió bien? ¿Qué fue difícil? ¿Qué te gustaría reconocer de hoy?">${escapeHtml(entry?.notes || '')}</textarea><div class="form-footer"><span class="muted">Tu registro es privado.</span><button class="primary" id="save-daily" type="submit">${entry ? 'Actualizar ficha del día' : 'Guardar ficha del día'}</button></div><p class="error" id="save-error" role="alert"></p></form></section>`;
  document.querySelector<HTMLFormElement>('#daily-form')!.addEventListener('submit', saveDaily);
}
async function saveDaily(event: SubmitEvent) {
  event.preventDefault();
  if (!db || !currentUser || busy) return;
  const button = document.querySelector<HTMLButtonElement>('#save-daily')!;
  const notes = document.querySelector<HTMLTextAreaElement>('#notes')!.value.trim();
  const mood = Number(document.querySelector<HTMLInputElement>('input[name="mood"]:checked')?.value || 3);
  setBusy(true, 'save-daily', 'Guardando…');
  const payload = { user_id: currentUser.id, log_date: todayISO(), notes, mood };
  const { error } = await db.from('recovery_logs').upsert(payload, { onConflict: 'user_id,log_date' });
  if (error) {
    setBusy(false, 'save-daily', 'Reintentar guardado');
    document.querySelector('#save-error')!.textContent = 'No se pudo guardar. Revisa la conexión e inténtalo nuevamente.';
    return;
  }
  await loadLogs();
  // La ficha se desmonta y se muestra directamente la carta mensual tras confirmar el guardado.
  setBusy(false);
  await navigate('month');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderRoutine() {
  const view = document.querySelector('#view'); if (!view) return;
  const items = routine.length ? routine : [{start_time:'06:00',title:'Levantarse'},{start_time:'06:15',title:'Higiene personal'},{start_time:'06:30',title:'Desayuno'},{start_time:'07:00',title:'Planificar el día'},{start_time:'13:00',title:'Almuerzo'},{start_time:'18:00',title:'Actividad física'},{start_time:'21:30',title:'Registro diario'},{start_time:'22:30',title:'Prepararse para dormir'},{start_time:'23:00',title:'Dormir'}];
  view.innerHTML = `<section class="panel"><p class="eyebrow">ORGANIZACIÓN PERSONAL</p><h2>Rutina diaria</h2>${items.map(x=>`<div class="support-row"><b>${escapeHtml(String(x.start_time || ''))}</b><span>${escapeHtml(String(x.title || x.name || 'Actividad'))}</span></div>`).join('')}</section>`;
}
function renderCalendar() {
  const view = document.querySelector('#view'); if (!view) return;
  view.innerHTML = `<section class="panel"><p class="eyebrow">PLANIFICACIÓN</p><div class="panel-head"><h2>Calendario de hoy</h2><button class="secondary" id="add-event">+ Compromiso</button></div>${events.length ? events.map(e=>`<div class="support-row"><b>${new Date(e.start_at).toLocaleTimeString('es-CL',{hour:'2-digit',minute:'2-digit'})}</b><span>${escapeHtml(String(e.title || 'Compromiso'))}</span><small>${escapeHtml(String(e.category || ''))}</small></div>`).join('') : '<p class="muted">Registra citas, tratamientos y compromisos personales.</p>'}</section>`;
  document.querySelector('#add-event')?.addEventListener('click', createEvent);
}
async function createEvent() {
  if (!db || !currentUser) return;
  const title = window.prompt('Nombre del compromiso'); if (!title?.trim()) return;
  const when = window.prompt('Fecha y hora (AAAA-MM-DDTHH:mm)', `${todayISO()}T12:00`); if (!when) return;
  const { error } = await db.from('calendar_events').insert({user_id:currentUser.id,title:title.trim(),start_at:new Date(when).toISOString(),category:'Compromiso personal'});
  if (error) { window.alert('No se pudo guardar el compromiso.'); return; }
  await loadSupportingData(); renderCalendar();
}
function renderMonth() {
  const view = document.querySelector('#view'); if (!view) return;
  const [year, month] = todayISO().split('-').map(Number);
  const monthName = new Date(year, month-1, 1).toLocaleDateString('es-CL',{month:'long',year:'numeric'});
  const days = new Date(year, month, 0).getDate();
  const monthLogs = logs.filter(x => x.log_date.startsWith(`${year}-${String(month).padStart(2,'0')}`));
  const average = monthLogs.length ? (monthLogs.reduce((s,x)=>s+(Number(x.mood)||3),0)/monthLogs.length).toFixed(1) : '—';
  const labels = ['','Muy difícil','Difícil','Regular','Bien','Muy bien'];
  const chart = Array.from({length:days},(_,i)=> { const date=`${year}-${String(month).padStart(2,'0')}-${String(i+1).padStart(2,'0')}`; const log=monthLogs.find(x=>x.log_date===date); const value=log ? Math.min(5,Math.max(1,Number(log.mood)||3)) : 0; return `<div class="chart-col" title="${i+1}: ${value?labels[value]:'Sin registro'}"><div class="chart-bar-wrap"><div class="chart-bar ${value?'filled':''}" style="height:${value?value*20:3}%"></div></div><small>${i+1}</small></div>`; }).join('');
  view.innerHTML = `<section class="welcome"><div><p class="eyebrow">TU PROCESO, DÍA A DÍA</p><h2>Carta de ánimo</h2><p>${escapeHtml(monthName.charAt(0).toUpperCase()+monthName.slice(1))}</p></div><div class="welcome-symbol">♡</div></section><section class="stats"><div class="stat"><span>Días registrados</span><strong>${monthLogs.length}</strong></div><div class="stat"><span>Ánimo promedio</span><strong>${average}<small>/ 5</small></strong></div></section><section class="panel"><div class="panel-head"><div><p class="eyebrow">EVOLUCIÓN MENSUAL</p><h2>Tu carta de ánimo</h2></div><span class="status">${monthLogs.length} registros</span></div><div class="chart-legend"><span>Escala de ánimo</span><span>1 = Muy difícil · 5 = Muy bien</span></div><div class="chart">${chart}</div><div class="chart-axis"><span>Inicio de mes</span><span>Fin de mes</span></div></section><section class="panel"><p class="eyebrow">REFLEXIÓN</p><h2>Reconoce tu recorrido</h2>${monthLogs.length ? `<div class="log-list">${monthLogs.slice().reverse().map(x=>`<article class="log-item"><div><b>${new Date(`${x.log_date}T12:00:00`).toLocaleDateString('es-CL',{day:'numeric',month:'short'})}</b><span class="mood-tag">${labels[Number(x.mood)||3]}</span></div><p>${escapeHtml(x.notes || 'Sin notas para este día.')}</p></article>`).join('')}</div>` : `<p class="muted">Todavía no hay fichas registradas este mes. Tu primer registro aparecerá aquí después de guardarlo.</p>`}<button class="secondary" id="back-today">Volver a la ficha del día</button></section>`;
  document.querySelector('#back-today')!.addEventListener('click',()=>void navigate('today'));
}
void boot();
