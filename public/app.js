/* ═══════════════════════════════════════════
   MediTurnos — app.js
   Lógica del frontend: auth, turnos, médicos
═══════════════════════════════════════════ */

const API = '/api';

// ── Helpers ──────────────────────────────────────────────────

function getToken()  { return localStorage.getItem('token'); }
function getUser()   { return JSON.parse(localStorage.getItem('user') || 'null'); }
function saveSession(token, user) {
  localStorage.setItem('token', token);
  localStorage.setItem('user', JSON.stringify(user));
}
function clearSession() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
}

async function apiFetch(path, options = {}) {
  const token = getToken();
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(API + path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

function showMsg(id, text, isOk = false) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = text;
  el.className = isOk ? 'msg-ok' : 'msg-error';
}
function hideMsg(id) {
  const el = document.getElementById(id);
  if (el) el.className = (el.className.includes('msg-ok') ? 'msg-ok' : 'msg-error') + ' hidden';
}

// ── Auth ──────────────────────────────────────────────────────

function showLogin() {
  document.getElementById('form-login').classList.remove('hidden');
  document.getElementById('form-register').classList.add('hidden');
}
function showRegister() {
  document.getElementById('form-login').classList.add('hidden');
  document.getElementById('form-register').classList.remove('hidden');
}

async function doLogin() {
  hideMsg('login-error');
  const email    = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-pass').value;

  if (!email || !password) {
    return showMsg('login-error', 'Completá todos los campos.');
  }

  const { ok, data } = await apiFetch('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password })
  });

  if (!ok) return showMsg('login-error', data.error || 'Error al iniciar sesión.');

  saveSession(data.token, data.usuario);
  initApp();
}

async function doRegister() {
  hideMsg('register-error');
  hideMsg('register-ok');
  const nombre = document.getElementById('reg-nombre').value.trim();
  const email  = document.getElementById('reg-email').value.trim();
  const pass   = document.getElementById('reg-pass').value;
  const dni    = document.getElementById('reg-dni').value.trim();
  const obra   = document.getElementById('reg-obra').value.trim();
  const tel    = document.getElementById('reg-tel').value.trim();

  if (!nombre || !email || !pass || !dni) {
    return showMsg('register-error', 'Nombre, email, contraseña y DNI son obligatorios.');
  }
  if (pass.length < 6) {
    return showMsg('register-error', 'La contraseña debe tener al menos 6 caracteres.');
  }

  const { ok, data } = await apiFetch('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ nombre, email, password: pass, dni, obra_social: obra, telefono: tel })
  });

  if (!ok) return showMsg('register-error', data.error || 'Error al registrarse.');

  showMsg('register-ok', '¡Cuenta creada! Podés iniciar sesión.', true);
  setTimeout(showLogin, 2000);
}

function doLogout() {
  clearSession();
  document.getElementById('app-screen').classList.add('hidden');
  document.getElementById('auth-screen').classList.remove('hidden');
  showLogin();
}

// ── App init ──────────────────────────────────────────────────

function initApp() {
  const user = getUser();
  if (!user) { doLogout(); return; }

  document.getElementById('auth-screen').classList.add('hidden');
  document.getElementById('app-screen').classList.remove('hidden');

  // Datos del usuario en sidebar
  document.getElementById('user-nombre').textContent = user.nombre;
  document.getElementById('user-rol').textContent    = user.rol;
  const initials = user.nombre.split(' ').map(w => w[0]).slice(0,2).join('').toUpperCase();
  document.getElementById('user-initials').textContent = initials;

  showSection('turnos');
}

// ── Navigation ────────────────────────────────────────────────

function showSection(name) {
  document.querySelectorAll('.section').forEach(s => s.classList.add('hidden'));
  document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));

  const section = document.getElementById(`section-${name}`);
  if (section) section.classList.remove('hidden');

  const link = document.querySelector(`.nav-link[onclick*="${name}"]`);
  if (link) link.classList.add('active');

  if (name === 'turnos')       loadTurnos();
  if (name === 'nuevo-turno')  loadMedicosSelect();
  if (name === 'medicos')      loadMedicos();
}

// ── Turnos ────────────────────────────────────────────────────

async function loadTurnos() {
  const container = document.getElementById('turnos-list');
  container.innerHTML = '<p style="color:var(--text-muted);padding:1rem">Cargando...</p>';

  const { ok, data } = await apiFetch('/turnos');
  if (!ok) {
    container.innerHTML = '';
    showMsg('msg-turnos', data.error || 'Error al cargar turnos.');
    return;
  }

  if (data.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">📅</div>
        <p>No tenés turnos registrados todavía.<br>¡Sacá tu primer turno!</p>
      </div>`;
    return;
  }

  container.innerHTML = data.map(t => turnoCard(t)).join('');
}

function turnoCard(t) {
  const fecha  = new Date(t.fecha + 'T00:00:00').toLocaleDateString('es-AR', { day:'2-digit', month:'long', year:'numeric' });
  const hora   = t.hora?.slice(0,5) || '';
  const badge  = `<span class="badge badge-${t.estado}">${t.estado}</span>`;
  const acciones = t.estado === 'pendiente' ? `
    <div class="turno-card-actions">
      <button class="btn-sm danger" onclick="cancelarTurno(${t.id})">Cancelar</button>
    </div>` : '';

  return `
    <div class="turno-card">
      <div class="turno-card-header">
        <div>
          <div class="turno-medico">${t.medico}</div>
          <div class="turno-especialidad">${t.especialidad}</div>
        </div>
        ${badge}
      </div>
      <div class="turno-card-body">
        <div>📅 <strong>${fecha}</strong> a las <strong>${hora} hs</strong></div>
        ${t.motivo ? `<div>💬 ${t.motivo}</div>` : ''}
        ${t.paciente ? `<div>👤 ${t.paciente}</div>` : ''}
      </div>
      ${acciones}
    </div>`;
}

async function cancelarTurno(id) {
  if (!confirm('¿Confirmás la cancelación del turno?')) return;
  const { ok, data } = await apiFetch(`/turnos/${id}`, {
    method: 'PUT',
    body: JSON.stringify({ estado: 'cancelado' })
  });
  if (!ok) return alert(data.error || 'Error al cancelar.');
  loadTurnos();
}

// ── Nuevo turno ───────────────────────────────────────────────

async function loadMedicosSelect() {
  const sel = document.getElementById('turno-medico');
  sel.innerHTML = '<option value="">Cargando...</option>';

  const { ok, data } = await apiFetch('/medicos');
  if (!ok) { sel.innerHTML = '<option value="">Error al cargar</option>'; return; }

  sel.innerHTML = '<option value="">— Seleccioná un médico —</option>' +
    data.map(m => `<option value="${m.id}">${m.nombre} — ${m.especialidad}</option>`).join('');
}

async function doCrearTurno() {
  hideMsg('turno-error');
  hideMsg('turno-ok');

  const id_medico = document.getElementById('turno-medico').value;
  const fecha     = document.getElementById('turno-fecha').value;
  const hora      = document.getElementById('turno-hora').value;
  const motivo    = document.getElementById('turno-motivo').value.trim();

  if (!id_medico || !fecha || !hora) {
    return showMsg('turno-error', 'Médico, fecha y hora son obligatorios.');
  }

  // Validar que la fecha no sea en el pasado
  if (new Date(fecha) < new Date(new Date().toDateString())) {
    return showMsg('turno-error', 'La fecha debe ser hoy o en el futuro.');
  }

  const { ok, data } = await apiFetch('/turnos', {
    method: 'POST',
    body: JSON.stringify({ id_medico: parseInt(id_medico), fecha, hora, motivo })
  });

  if (!ok) return showMsg('turno-error', data.error || 'Error al registrar el turno.');

  showMsg('turno-ok', '✅ Turno registrado correctamente.', true);

  // Limpiar form
  document.getElementById('turno-medico').value  = '';
  document.getElementById('turno-fecha').value   = '';
  document.getElementById('turno-hora').value    = '';
  document.getElementById('turno-motivo').value  = '';

  setTimeout(() => showSection('turnos'), 1500);
}

// ── Médicos ───────────────────────────────────────────────────

async function loadMedicos() {
  const container = document.getElementById('medicos-list');
  container.innerHTML = '<p style="color:var(--text-muted);padding:1rem">Cargando...</p>';

  const { ok, data } = await apiFetch('/medicos');
  if (!ok) { container.innerHTML = '<p>Error al cargar médicos.</p>'; return; }

  container.innerHTML = data.map(m => `
    <div class="medico-card">
      <div class="medico-avatar">👨‍⚕️</div>
      <div class="medico-nombre">${m.nombre}</div>
      <div class="medico-esp">${m.especialidad}</div>
      <div class="medico-info">
        🪪 Matrícula: ${m.matricula}<br>
        ${m.telefono ? `📞 ${m.telefono}` : ''}
      </div>
    </div>`).join('');
}

// ── Boot ──────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  const token = getToken();
  const user  = getUser();
  if (token && user) {
    initApp();
  } else {
    showLogin();
  }
});
