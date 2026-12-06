const SUPABASE_URL = 'https://qrtngsebgxfgtkzudfey.supabase.co';
const SUPABASE_KEY = 'sb_publishable_uYNvIEgQk1mpEMMBJkCB8w_d3BlPuuC';
const db = (typeof supabase !== 'undefined') ? supabase.createClient(SUPABASE_URL, SUPABASE_KEY) : null;

// ---- horarios disponibles según el día seleccionado ----
const horariosPorDia = {
  0: ["11:00","12:00","13:00","14:00","15:00","16:00","17:00","18:00"],
  1: ["11:00","12:00","13:00","14:00","15:00","16:00","17:00","18:00"],
  2: ["11:00","12:00","13:00","14:00","15:00","16:00","17:00","18:00"],
  3: ["11:00","12:00","13:00","14:00","15:00","16:00","17:00","18:00"],
  4: ["11:00","12:00","13:00","14:00","15:00","16:00","17:00","18:00"],
  5: ["11:00","12:00","13:00","14:00","15:00","16:00","17:00","18:00"],
  6: ["11:00","12:00","13:00","14:00","15:00","16:00","17:00","18:00"]
};

const fechaInput = document.getElementById('fecha');
const horaSelect = document.getElementById('hora');
const form = document.getElementById('resForm');
const confirmBlock = document.getElementById('confirmBlock');
const folioPreview = document.getElementById('folioPreview');
const submitBtn = form.querySelector('.submit-btn');

// fecha mínima = hoy
const hoy = new Date();
fechaInput.min = new Date(hoy.getTime() - hoy.getTimezoneOffset() * 60000).toISOString().split('T')[0];

function generarFolio() {
  return 'RZ-' + Math.floor(1000 + Math.random() * 9000);
}
let folioActual = generarFolio();
folioPreview.textContent = folioActual;

fechaInput.addEventListener('change', () => {
  if (!fechaInput.value) { horaSelect.innerHTML = '<option value="">Selecciona</option>'; return; }
  const dia = new Date(fechaInput.value + 'T00:00:00').getDay();
  const horas = horariosPorDia[dia] || [];
  horaSelect.innerHTML = '<option value="">Selecciona</option>';
  if (horas.length === 0) {
    const opt = document.createElement('option');
    opt.textContent = 'Cerrado este día';
    opt.disabled = true;
    horaSelect.appendChild(opt);
  } else {
    horas.forEach(h => {
      const opt = document.createElement('option');
      opt.value = h;
      opt.textContent = h;
      horaSelect.appendChild(opt);
    });
  }
});

const WHATSAPP_NEGOCIO = '523331622257';

function marcarError(campoId, esValido) {
  const campo = document.getElementById(campoId);
  campo.classList.toggle('error', !esValido);
}

// El autocompletar de iOS/Android escribe "+52 33 1234 5678": se quita la lada del país para dejar 10 dígitos
function normalizarTelefono(v) {
  let d = String(v).replace(/\D/g, '');
  if (d.length === 13 && d.startsWith('521')) d = d.slice(3);
  else if (d.length === 12 && d.startsWith('52')) d = d.slice(2);
  return d;
}
function validarTelefono(v) {
  return /^\d{10}$/.test(normalizarTelefono(v));
}
const telefonoInput = document.getElementById('telefono');
telefonoInput.addEventListener('change', () => {
  const d = normalizarTelefono(telefonoInput.value);
  if (d) telefonoInput.value = d;
});

// Qué mostrar cuando la base de datos rechaza la reservación.
// Los rechazos de la función (código P0001) ya traen un mensaje en español pensado para el cliente
// (por ejemplo, el límite de reservaciones por teléfono), así que se muestra tal cual.
function textoErrorReserva(error) {
  const m = String((error && error.message) || '');
  if (/load failed|failed to fetch|networkerror|network request failed/i.test(m)) {
    return 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.';
  }
  if (error && error.code === 'P0001' && m) return m;
  if (error && error.code === '23505') { // folio repetido: se genera otro y se vuelve a intentar con el botón
    folioActual = generarFolio();
    folioPreview.textContent = folioActual;
    return 'Se cruzó el folio con otra reservación. Ya generamos uno nuevo: presiona "Confirmar reservación" otra vez.';
  }
  return 'No se pudo registrar la reservación en este momento. Intenta de nuevo o llámanos al +52 33 3162 2257.';
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); // cierra el teclado

  const nombre = document.getElementById('nombre').value.trim();
  const fecha = fechaInput.value;
  const hora = horaSelect.value;
  const personas = document.getElementById('personas').value;
  const telefonoLimpio = normalizarTelefono(telefonoInput.value);
  const notas = document.getElementById('notas').value.trim();

  let valido = true;
  marcarError('field-nombre', nombre.length > 1); if (nombre.length <= 1) valido = false;
  marcarError('field-fecha', !!fecha); if (!fecha) valido = false;
  marcarError('field-hora', !!hora); if (!hora) valido = false;
  marcarError('field-personas', !!personas); if (!personas) valido = false;
  marcarError('field-telefono', validarTelefono(telefonoLimpio)); if (!validarTelefono(telefonoLimpio)) valido = false;

  if (!valido) return;

  if (!db) {
    alert('No se pudo conectar. Revisa tu internet y recarga la página.');
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = 'Registrando mesa...';

  // Llamada a la función SQL en Supabase
  const { data, error } = await db.rpc('registrar_reservacion', {
    p_telefono: telefonoLimpio,
    p_nombre: nombre,
    p_fecha: fecha,
    p_hora: hora,
    p_personas: parseInt(personas, 10),
    p_notas: notas,
    p_folio: folioActual
  });

  submitBtn.disabled = false;
  submitBtn.textContent = 'Confirmar reservación';

  if (error) {
    console.error('Error al guardar en SQL:', error);
    alert(textoErrorReserva(error));
    return;
  }

  const primerNombre = nombre.split(' ')[0];
  // La función ya no indica si el cliente vino antes (no revela datos de otros clientes)
  document.getElementById('confirmName').textContent =
    `¡Listo, ${primerNombre}! Tu mesa quedó registrada.`;

  document.getElementById('confirmDetails').textContent =
    `Mesa para ${personas} · ${fecha} a las ${hora}`;
  document.getElementById('confirmFolio').textContent = `Folio ${folioActual}`;
  mostrarQr(folioActual);
  // Se guarda en este dispositivo para poder volver a ver el código sin tomar captura
  if (typeof MisReservas !== 'undefined') {
    MisReservas.guardar({ folio: folioActual, nombre: primerNombre, fecha, hora, personas: parseInt(personas, 10) });
  }
  const tarjeta = document.getElementById('misReservas');
  if (tarjeta) tarjeta.hidden = true; // mientras se ve la confirmación no se repite arriba

  form.classList.add('hidden');
  confirmBlock.classList.add('show');
  // El formulario era largo: se lleva la confirmación a la vista
  (confirmBlock.closest('.ticket-wrap') || confirmBlock).scrollIntoView({ behavior: 'smooth', block: 'start' });
});

// Código QR de la reservación: al escanearlo el restaurante abre esta reservación en su panel
// (solo lo ve quien tiene acceso al panel; el QR lleva únicamente el folio)
function mostrarQr(folio) {
  const caja = document.getElementById('resQr');
  const ayuda = document.getElementById('resQrAyuda');
  const enlaceCodigo = document.getElementById('resQrEnlace');
  if (!caja) return;
  caja.innerHTML = '';
  let ok = false;
  try {
    if (typeof QRCode === 'undefined') throw new Error('sin QR');
    const urlPanel = new URL('admin.html?reserva=' + encodeURIComponent(folio), location.href).href;
    // Se dibuja al doble de tamaño para que se vea nítido en pantallas retina
    new QRCode(caja, { text: urlPanel, width: 360, height: 360, correctLevel: QRCode.CorrectLevel.M });
    ok = true;
  } catch (err) {
    caja.innerHTML = '';
  }
  if (ayuda) ayuda.hidden = !ok;
  if (enlaceCodigo) {
    enlaceCodigo.href = typeof MisReservas !== 'undefined' ? MisReservas.enlace(folio) : 'reservacion.html?folio=' + encodeURIComponent(folio);
    enlaceCodigo.hidden = false; // aunque falle el QR, la página de la reservación vuelve a intentarlo
  }
}

// Lista "Tus reservaciones en este dispositivo" (arriba del formulario)
function pintarMisReservas() {
  const tarjeta = document.getElementById('misReservas');
  const lista = document.getElementById('misReservasLista');
  if (!tarjeta || !lista || typeof MisReservas === 'undefined') return;
  const mias = MisReservas.leer();
  lista.replaceChildren(...mias.map(r => {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.href = MisReservas.enlace(r.folio);
    const datos = document.createElement('span');
    datos.className = 'mr-datos';
    const folioEl = document.createElement('strong');
    folioEl.textContent = r.folio;
    const detalle = document.createElement('small');
    detalle.textContent = MisReservas.formato(r);
    datos.append(folioEl, detalle);
    const ver = document.createElement('span');
    ver.className = 'mr-ver';
    ver.textContent = 'Ver código QR';
    a.append(datos, ver);
    li.append(a);
    return li;
  }));
  tarjeta.hidden = mias.length === 0;
}
pintarMisReservas();

document.getElementById('newReservation').addEventListener('click', () => {
  const cajaQr = document.getElementById('resQr');
  if (cajaQr) cajaQr.innerHTML = '';
  pintarMisReservas();
  form.reset();
  horaSelect.innerHTML = '<option value="">Selecciona</option>';
  document.querySelectorAll('.field').forEach(f => f.classList.remove('error'));
  folioActual = generarFolio();
  folioPreview.textContent = folioActual;
  confirmBlock.classList.remove('show');
  form.classList.remove('hidden');
});

// Atajos de fecha: Hoy / Mañana
document.querySelectorAll('.fecha-atajo').forEach(b => b.addEventListener('click', () => {
  const d = new Date();
  d.setDate(d.getDate() + Number(b.dataset.dia));
  fechaInput.value = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().split('T')[0];
  fechaInput.dispatchEvent(new Event('change'));
}));
