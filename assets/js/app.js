/* =========================================================
   CAMPUS MÉDICO — lógica de la aplicación (vanilla JS)
   Estado en memoria (sin localStorage, se reinicia al recargar)
   ========================================================= */

const state = {
  loggedIn: false,
  user: null,
  currentView: 'inicio',
  carouselIndex: 0,
  calendarDate: new Date(), // month currently shown
  selectedSpecialty: null,
  specialties: [
    { id: 'gine', name: 'Ginecología', desc: 'Salud reproductiva y femenina' },
    { id: 'general', name: 'Medicina General', desc: 'Consulta general y chequeos' },
    { id: 'nutri', name: 'Nutricionista', desc: 'Planes alimenticios y seguimiento' },
    { id: 'odonto', name: 'Odontología', desc: 'Salud dental y bucal' },
    { id: 'psico', name: 'Psicología', desc: 'Salud mental y bienestar emocional' },
  ],
  record: {
    resumen: {
      tipoSangre: 'O+',
      alergias: 'Ninguna conocida',
      estatura: '1.68 m',
      peso: '64 kg',
    },
    antecedentes: {
      enfermedades: 'Sin antecedentes relevantes',
      cirugias: 'Ninguna',
      medicacion: 'Ninguna actual',
      observaciones: 'Paciente en buen estado general.',
    },
  },
  appointments: [
    // seed demo data so the calendar/historial aren't empty on first load
  ],
};

function pad(n) { return String(n).padStart(2, '0'); }
function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function isoInDays(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// seed a couple of demo appointments relative to today
state.appointments.push(
  { id: cryptoId(), date: isoInDays(2), time: '10:30', especialidad: 'Medicina General', nombre: 'Ana', apellidoPaterno: 'Quispe', descripcion: 'Chequeo general anual.' },
  { id: cryptoId(), date: isoInDays(6), time: '15:00', especialidad: 'Odontología', nombre: 'Ana', apellidoPaterno: 'Quispe', descripcion: 'Limpieza dental.' }
);

function cryptoId() {
  return 'a' + Math.random().toString(36).slice(2, 10);
}

/* =========================== TOAST =========================== */
let toastTimer;
function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}

/* =========================== LOGIN =========================== */
const loginView = document.getElementById('login-view');
const appView = document.getElementById('app');
const loginForm = document.getElementById('login-form');
const loginError = document.getElementById('login-error');
const navUserEl = document.getElementById('nav-user');

// Usuarios fijos: número de registro (usuario) + número de carnet (contraseña)
let usuariosRegistrados = [];
fetch('data/usuarios.json')
  .then(res => res.json())
  .then(data => { usuariosRegistrados = data; })
  .catch(() => {
    console.error('No se pudo cargar data/usuarios.json');
  });

loginForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const user = document.getElementById('login-user').value.trim();
  const pass = document.getElementById('login-pass').value.trim();

  if (!user || !pass) {
    loginError.textContent = 'Completa usuario y contraseña.';
    loginError.classList.add('show');
    return;
  }

  const encontrado = usuariosRegistrados.find(
    u => u.usuario === user && u.contrasena === pass
  );

  if (!encontrado) {
    loginError.textContent = 'Usuario o contraseña incorrectos.';
    loginError.classList.add('show');
    return;
  }

  loginError.classList.remove('show');
  state.loggedIn = true;
  state.user = encontrado; // guardamos el objeto completo (no solo el nombre) para poder precargar el formulario de citas
  cargarHistorialDesdeUsuario(encontrado); // sincroniza tipoSangre/alergias/estatura/peso del JSON con state.record
  const nombreCompleto = [encontrado.nombre, encontrado.apellidoPaterno, encontrado.apellidoMaterno].filter(Boolean).join(' ');
  navUserEl.textContent = nombreCompleto;
  loginView.classList.add('hidden');
  appView.classList.remove('hidden');
  showToast(`Bienvenido, ${nombreCompleto}`);
  goto('inicio');
});

// Copia los datos clínicos del usuario logueado (usuarios.json) al historial en memoria (state.record),
// que es lo que realmente leen renderInicio() y renderHistorial() para pintar en pantalla.
function cargarHistorialDesdeUsuario(u) {
  if (!u || typeof u !== 'object') return;
  state.record.resumen.tipoSangre = u.tipoSangre || state.record.resumen.tipoSangre;
  state.record.resumen.alergias = u.alergias || state.record.resumen.alergias;
  state.record.resumen.estatura = u.estatura || state.record.resumen.estatura;
  state.record.resumen.peso = u.peso || state.record.resumen.peso;
}

document.getElementById('logout-btn').addEventListener('click', () => {
  state.loggedIn = false;
  state.user = null;
  navUserEl.textContent = '';
  appView.classList.add('hidden');
  loginView.classList.remove('hidden');
  loginForm.reset();
  showToast('Sesión cerrada');
});

/* =========================== NAV =========================== */
document.querySelectorAll('[data-goto]').forEach(el => {
  el.addEventListener('click', () => goto(el.getAttribute('data-goto')));
});

document.getElementById('nav-toggle').addEventListener('click', () => {
  document.getElementById('nav-links').classList.toggle('open');
});

function goto(view) {
  state.currentView = view;
  document.querySelectorAll('.view').forEach(v => v.classList.add('hidden'));
  document.getElementById('view-' + view).classList.remove('hidden');
  document.querySelectorAll('.nav-link').forEach(b => {
    b.classList.toggle('active', b.getAttribute('data-goto') === view);
  });
  document.getElementById('nav-links').classList.remove('open');
  window.scrollTo({ top: 0, behavior: 'smooth' });

  if (view === 'inicio') renderInicio();
  if (view === 'calendario') renderCalendario();
  if (view === 'historial') renderHistorial();
  if (view === 'especialidades') renderEspecialidades();
  if (view === 'citas') renderCitas();
}

/* =========================== CARRUSEL (INICIO) =========================== */
const slides = [
  { title: 'Bienvenido a Campus Médico', text: 'Gestiona tus citas, tu historial clínico y más, todo en un solo lugar.', bg: 'linear-gradient(135deg,#d90429,#ef233c)' },
  { title: 'Agenda tu cita en minutos', text: 'Elige especialidad, fecha y hora sin llamadas ni filas.', bg: 'linear-gradient(135deg,#ef233c,#ff6b81)' },
  { title: 'Tu historial siempre a mano', text: 'Consulta y descarga tu resumen médico cuando lo necesites.', bg: 'linear-gradient(135deg,#1b1b1f,#5b5f66)' },
];

function renderCarousel() {
  const track = document.getElementById('carousel-track');
  const dotsWrap = document.getElementById('carousel-dots');
  track.innerHTML = slides.map(s => `
    <div class="slide" style="background:${s.bg}">
      <h2>${s.title}</h2>
      <p>${s.text}</p>
    </div>`).join('');
  dotsWrap.innerHTML = slides.map((_, i) =>
    `<button class="dot ${i === state.carouselIndex ? 'active' : ''}" data-i="${i}"></button>`).join('');
  updateCarousel();

  dotsWrap.querySelectorAll('.dot').forEach(d => {
    d.addEventListener('click', () => {
      state.carouselIndex = Number(d.getAttribute('data-i'));
      updateCarousel();
    });
  });
}
function updateCarousel() {
  document.getElementById('carousel-track').style.transform = `translateX(-${state.carouselIndex * 100}%)`;
  document.querySelectorAll('.dot').forEach((d, i) => d.classList.toggle('active', i === state.carouselIndex));
}
document.getElementById('carousel-prev').addEventListener('click', () => {
  state.carouselIndex = (state.carouselIndex - 1 + slides.length) % slides.length;
  updateCarousel();
});
document.getElementById('carousel-next').addEventListener('click', () => {
  state.carouselIndex = (state.carouselIndex + 1) % slides.length;
  updateCarousel();
});
let autoCarousel = setInterval(() => {
  if (state.currentView === 'inicio') {
    state.carouselIndex = (state.carouselIndex + 1) % slides.length;
    updateCarousel();
  }
}, 5000);

/* =========================== INICIO ===========================*/
function upcomingAppointments(limit = 3) {
  return [...state.appointments]
    .filter(a => a.date >= todayISO())
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
    .slice(0, limit);
}

function renderInicio() {
  renderCarousel();

  const preview = document.getElementById('cal-preview');
  const next = upcomingAppointments(1)[0];
  const upcoming = upcomingAppointments(3);

  if (next) {
    const d = new Date(next.date + 'T00:00:00');
    const monthNames = ['ENE','FEB','MAR','ABR','MAY','JUN','JUL','AGO','SEP','OCT','NOV','DIC'];
    preview.innerHTML = `
      <div style="display:flex;gap:14px;align-items:center;">
        <div class="date-big"><span class="num">${d.getDate()}</span><span class="mon">${monthNames[d.getMonth()]}</span></div>
        <div>
          <div style="font-weight:700;font-size:16px;">${next.especialidad}</div>
          <div style="font-size:13px;opacity:.9;">${next.time || 'Hora por confirmar'}</div>
        </div>
      </div>
      ${upcoming.map(a => `
        <div class="mini-appt">
          <div><b>${a.especialidad}</b><span>${a.date} · ${a.time || '--:--'}</span></div>
        </div>`).join('')}
    `;
  } else {
    preview.innerHTML = `<div class="empty-note">No tienes citas próximas. Agenda una desde “Especialidades”.</div>`;
  }

  const cards = document.getElementById('home-history-cards');
  const r = state.record.resumen;
  cards.innerHTML = `
    <div class="history-card"><div class="k">Tipo de sangre</div><div class="v">${r.tipoSangre || '—'}</div></div>
    <div class="history-card"><div class="k">Alergias</div><div class="v">${r.alergias || '—'}</div></div>
    <div class="history-card"><div class="k">Estatura</div><div class="v">${r.estatura || '—'}</div></div>
    <div class="history-card"><div class="k">Peso</div><div class="v">${r.peso || '—'}</div></div>
  `;
}

/* =========================== CALENDARIO =========================== */
const monthNamesFull = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];

function renderCalendario() {
  const label = document.getElementById('cal-month-label');
  const y = state.calendarDate.getFullYear();
  const m = state.calendarDate.getMonth();
  label.textContent = `${monthNamesFull[m]} ${y}`;

  const first = new Date(y, m, 1);
  const startWeekday = first.getDay();
  const daysInMonth = new Date(y, m + 1, 0).getDate();

  const apptsByDate = {};
  state.appointments.forEach(a => {
    apptsByDate[a.date] = apptsByDate[a.date] || [];
    apptsByDate[a.date].push(a);
  });

  const grid = document.getElementById('cal-days');
  let html = '';
  for (let i = 0; i < startWeekday; i++) html += `<div class="cal-day empty"></div>`;
  for (let day = 1; day <= daysInMonth; day++) {
    const iso = `${y}-${pad(m + 1)}-${pad(day)}`;
    const isToday = iso === todayISO();
    const hasAppt = !!apptsByDate[iso];
    html += `<div class="cal-day ${isToday ? 'today' : ''} ${hasAppt ? 'has-appt' : ''}" data-date="${iso}">
      ${day}${hasAppt ? '<span class="dot-appt"></span>' : ''}
    </div>`;
  }
  grid.innerHTML = html;

  grid.querySelectorAll('.cal-day.has-appt').forEach(cell => {
    cell.addEventListener('click', () => openDayModal(cell.getAttribute('data-date'), apptsByDate[cell.getAttribute('data-date')]));
  });

  const agenda = document.getElementById('agenda-list');
  const upcoming = upcomingAppointments(8);
  agenda.innerHTML = upcoming.length
    ? upcoming.map(a => `
        <div class="agenda-item" data-date="${a.date}">
          <span class="d">${a.date}</span>
          <span class="t">${a.especialidad}</span>
          <span class="s">${a.time || 'Hora por confirmar'} · ${a.nombre || ''} ${a.apellidoPaterno || ''}</span>
        </div>`).join('')
    : `<div style="font-size:13px;color:var(--ink-soft);">Aún no tienes citas agendadas.</div>`;

  agenda.querySelectorAll('.agenda-item').forEach(item => {
    item.addEventListener('click', () => {
      const d = item.getAttribute('data-date');
      openDayModal(d, apptsByDate[d] || state.appointments.filter(a => a.date === d));
    });
  });
}

document.getElementById('cal-prev').addEventListener('click', () => {
  state.calendarDate.setMonth(state.calendarDate.getMonth() - 1);
  renderCalendario();
});
document.getElementById('cal-next').addEventListener('click', () => {
  state.calendarDate.setMonth(state.calendarDate.getMonth() + 1);
  renderCalendario();
});

function openDayModal(dateIso, appts) {
  const backdrop = document.getElementById('modal-backdrop');
  document.getElementById('modal-title').textContent = `Citas — ${dateIso}`;
  document.getElementById('modal-body').innerHTML = (appts || []).map(a => `
    <div class="modal-appt">
      <b>${a.especialidad}</b>
      <span>Hora: ${a.time || 'por confirmar'}</span>
      <span>Paciente: ${a.nombre || ''} ${a.apellidoPaterno || ''}</span>
      ${a.descripcion ? `<span>Motivo: ${a.descripcion}</span>` : ''}
    </div>`).join('') || '<div style="font-size:13px;color:var(--ink-soft);">Sin citas ese día.</div>';
  backdrop.classList.remove('hidden');
}
document.getElementById('modal-close').addEventListener('click', () => {
  document.getElementById('modal-backdrop').classList.add('hidden');
});
document.getElementById('modal-backdrop').addEventListener('click', (e) => {
  if (e.target.id === 'modal-backdrop') e.target.classList.add('hidden');
});

/* =========================== HISTORIAL =========================== */
function fieldRow(groupKey, key, label, value) {
  return `
    <div class="hist-field">
      <label>${label}</label>
      <input data-group="${groupKey}" data-key="${key}" value="${(value || '').replace(/"/g, '&quot;')}">
    </div>`;
}

function renderHistorial() {
  const r = state.record.resumen;
  const a = state.record.antecedentes;

  document.getElementById('resumen-grid').innerHTML = `
    ${fieldRow('resumen', 'tipoSangre', 'Tipo de sangre', r.tipoSangre)}
    ${fieldRow('resumen', 'alergias', 'Alergias', r.alergias)}
    ${fieldRow('resumen', 'estatura', 'Estatura', r.estatura)}
    ${fieldRow('resumen', 'peso', 'Peso', r.peso)}
  `;
  document.getElementById('antecedentes-grid').innerHTML = `
    ${fieldRow('antecedentes', 'enfermedades', 'Enfermedades previas', a.enfermedades)}
    ${fieldRow('antecedentes', 'cirugias', 'Cirugías', a.cirugias)}
    ${fieldRow('antecedentes', 'medicacion', 'Medicación actual', a.medicacion)}
    ${fieldRow('antecedentes', 'observaciones', 'Observaciones', a.observaciones)}
  `;
}

document.getElementById('save-history-btn').addEventListener('click', () => {
  document.querySelectorAll('#resumen-grid input, #antecedentes-grid input').forEach(input => {
    const group = input.getAttribute('data-group');
    const key = input.getAttribute('data-key');
    state.record[group][key] = input.value;
  });
  showToast('Historial actualizado');
  renderInicio(); // keep home cards in sync
});

document.getElementById('download-pdf-btn').addEventListener('click', () => {
  document.querySelectorAll('#resumen-grid input, #antecedentes-grid input').forEach(input => {
    const group = input.getAttribute('data-group');
    const key = input.getAttribute('data-key');
    state.record[group][key] = input.value;
  });

  try {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    const r = state.record.resumen;
    const a = state.record.antecedentes;
    const nombreCompletoPDF = state.user
      ? [state.user.nombre, state.user.apellidoPaterno, state.user.apellidoMaterno].filter(Boolean).join(' ')
      : '—';
    let y = 20;
    doc.setFontSize(18);
    doc.text('Campus Médico — Historial clínico', 14, y); y += 6;
    doc.setFontSize(10);
    doc.text(`Paciente: ${nombreCompletoPDF}   ·   Emitido: ${todayISO()}`, 14, y); y += 12;

    doc.setFontSize(13); doc.text('Resumen rápido', 14, y); y += 8;
    doc.setFontSize(11);
    [['Tipo de sangre', r.tipoSangre], ['Alergias', r.alergias], ['Estatura', r.estatura], ['Peso', r.peso]]
      .forEach(([k, v]) => { doc.text(`${k}: ${v || '—'}`, 14, y); y += 7; });

    y += 6;
    doc.setFontSize(13); doc.text('Antecedentes médicos', 14, y); y += 8;
    doc.setFontSize(11);
    [['Enfermedades previas', a.enfermedades], ['Cirugías', a.cirugias], ['Medicación actual', a.medicacion], ['Observaciones', a.observaciones]]
      .forEach(([k, v]) => {
        const lines = doc.splitTextToSize(`${k}: ${v || '—'}`, 180);
        doc.text(lines, 14, y); y += 7 * lines.length;
      });

    doc.save('historial-clinico.pdf');
    showToast('PDF descargado');
  } catch (err) {
    showToast('No se pudo generar el PDF en este navegador');
  }
});

/* =========================== ESPECIALIDADES =========================== */
function renderEspecialidades() {
  const wrap = document.getElementById('spec-list');
  wrap.innerHTML = state.specialties.map(s => `
    <div class="spec-row">
      <div>
        <div class="spec-name">${s.name.toUpperCase()}</div>
        <div class="spec-desc">${s.desc}</div>
      </div>
      <button class="spec-select" data-id="${s.id}">Seleccionar</button>
    </div>`).join('');

  wrap.querySelectorAll('.spec-select').forEach(btn => {
    btn.addEventListener('click', () => {
      const spec = state.specialties.find(s => s.id === btn.getAttribute('data-id'));
      state.selectedSpecialty = spec;
      showToast(`Especialidad seleccionada: ${spec.name}`);
      goto('citas');
    });
  });
}

/* =========================== CITAS =========================== */
function renderCitas() {
  const select = document.getElementById('citas-especialidad-select');
  select.innerHTML = `<option value="">Selecciona una especialidad</option>` +
    state.specialties.map(s => `<option value="${s.name}">${s.name}</option>`).join('');

  const label = document.getElementById('citas-spec-label');
  if (state.selectedSpecialty) {
    select.value = state.selectedSpecialty.name;
    label.textContent = state.selectedSpecialty.name;
  } else {
    label.textContent = 'Ninguna — elígela abajo';
  }

  prefillCitasFromUser();
  citasStep = 1;
  updateCitasWizard();
}

/* ---- Precarga de datos conocidos del usuario que inició sesión ---- */
function prefillCitasFromUser() {
  const u = state.user;
  if (!u || typeof u !== 'object') return;
  const map = {
    nombre: u.nombre,
    apellidoPaterno: u.apellidoPaterno,
    apellidoMaterno: u.apellidoMaterno,
    dni: u.dni,
    fechaNacimiento: u.fechaNacimiento,
    genero: u.genero,
    correo: u.correo,
    telefono: u.telefono,
  };
  Object.entries(map).forEach(([name, value]) => {
    if (!value) return;
    const input = citasForm.elements[name];
    if (input && !input.value) input.value = value;
  });
}

/* =========================================================
   ASISTENTE POR PASOS (solo se activa en pantallas móviles)
   ========================================================= */
const CITAS_TOTAL_STEPS = 5;
let citasStep = 1;

function isCitasWizardMode() {
  return window.matchMedia('(max-width:760px)').matches;
}

function updateCitasWizard() {
  const nav = document.getElementById('citas-steps-nav');
  const submitRow = document.querySelector('#citas-form .citas-submit-row');
  const indicator = document.getElementById('citas-step-indicator');
  const backBtn = document.getElementById('citas-step-back');
  const nextBtn = document.getElementById('citas-step-next');

  if (!isCitasWizardMode()) {
    // escritorio: se ve el formulario completo, sin controles de pasos
    nav.classList.add('hidden');
    submitRow.classList.remove('hidden');
    return;
  }

  document.querySelectorAll('#citas-form .form-field[data-step]').forEach(field => {
    field.classList.toggle('step-active', Number(field.getAttribute('data-step')) === citasStep);
  });

  nav.classList.remove('hidden');
  indicator.textContent = `Paso ${citasStep} de ${CITAS_TOTAL_STEPS}`;
  backBtn.classList.toggle('hidden', citasStep === 1);

  const isLastStep = citasStep === CITAS_TOTAL_STEPS;
  nextBtn.classList.toggle('hidden', isLastStep);
  submitRow.classList.toggle('hidden', !isLastStep);
}

function validateCitasStep(step) {
  let valid = true;
  document.querySelectorAll(`#citas-form .form-field[data-step="${step}"][data-req]`).forEach(field => {
    const input = field.querySelector('input, select');
    const isEmpty = !input.value.trim();
    field.classList.toggle('error', isEmpty);
    if (isEmpty) valid = false;
  });
  if (step === 4 && !document.getElementById('citas-especialidad-select').value) {
    showToast('Selecciona una especialidad');
    valid = false;
  }
  return valid;
}

document.getElementById('citas-step-next').addEventListener('click', () => {
  if (!validateCitasStep(citasStep)) return;
  citasStep = Math.min(citasStep + 1, CITAS_TOTAL_STEPS);
  updateCitasWizard();
});

document.getElementById('citas-step-back').addEventListener('click', () => {
  citasStep = Math.max(citasStep - 1, 1);
  updateCitasWizard();
});

window.addEventListener('resize', updateCitasWizard);

document.getElementById('citas-especialidad-select').addEventListener('change', (e) => {
  const spec = state.specialties.find(s => s.name === e.target.value);
  state.selectedSpecialty = spec || null;
  document.getElementById('citas-spec-label').textContent = spec ? spec.name : 'Ninguna — elígela abajo';
});

const citasForm = document.getElementById('citas-form');
citasForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const fd = new FormData(citasForm);
  const data = Object.fromEntries(fd.entries());

  let valid = true;
  citasForm.querySelectorAll('.form-field[data-req]').forEach(field => {
    const input = field.querySelector('input, select');
    const isEmpty = !input.value.trim();
    field.classList.toggle('error', isEmpty);
    if (isEmpty) valid = false;
  });
  if (!data.especialidad) {
    showToast('Selecciona una especialidad');
    valid = false;
  }
  if (!valid) return;

  state.appointments.push({
    id: cryptoId(),
    date: data.fechaCita,
    time: data.horaCita,
    especialidad: data.especialidad,
    nombre: data.nombre,
    apellidoPaterno: data.apellidoPaterno,
    apellidoMaterno: data.apellidoMaterno,
    dni: data.dni,
    fechaNacimiento: data.fechaNacimiento,
    genero: data.genero,
    correo: data.correo,
    telefono: data.telefono,
    descripcion: data.descripcion,
  });

  showToast('Cita agendada con éxito');
  citasForm.reset();
  state.selectedSpecialty = null;
  goto('calendario');
});

/* =========================== INIT =========================== */
goto('inicio');