// Página de la reservación: muestra el código QR a partir del folio de la URL.
// No consulta la base de datos: el QR lleva solo el folio y los datos (nombre, fecha, hora) salen de lo
// que esta misma persona guardó en su dispositivo al reservar.
const $ = id => document.getElementById(id);
const FOLIO_VALIDO = /^RZ-\d{4}$/;

const params = new URLSearchParams(location.search);
const hayParametro = params.has('folio');
let folio = String(params.get('folio') || '').trim().toUpperCase();
const guardadas = MisReservas.leer();
let error = '';

if (hayParametro && !FOLIO_VALIDO.test(folio)) {
  folio = '';
  error = 'Ese folio no es válido. Debe verse así: RZ-1234.';
} else if (!hayParametro && guardadas.length) {
  folio = guardadas[0].folio; // sin folio en el enlace: la próxima reservación guardada en este dispositivo
}

if (folio) {
  $('rFolio').textContent = 'Folio ' + folio;
  $('rConFolio').hidden = false;

  // El QR abre esta reservación en el panel del restaurante (solo lo ve quien tiene acceso al panel)
  try {
    if (typeof QRCode === 'undefined') throw new Error('sin QR');
    const urlPanel = new URL('admin.html?reserva=' + encodeURIComponent(folio), location.href).href;
    // Se dibuja al doble de tamaño para que se vea nítido en pantallas retina
    new QRCode($('rQr'), { text: urlPanel, width: 440, height: 440, correctLevel: QRCode.CorrectLevel.M });
  } catch (e) {
    $('rQr').textContent = 'No se pudo cargar el código QR. Da tu folio al llegar.';
  }

  const mia = guardadas.find(r => r.folio === folio);
  if (mia) {
    $('rNombre').textContent = 'A nombre de ' + mia.nombre;
    $('rDetalle').textContent = MisReservas.formato(mia);
  } else {
    $('rDetalle').textContent = 'Si necesitas cambiar o cancelar tu reservación, llama al restaurante.';
  }

  // Compartir (hoja de compartir del teléfono) o, si no existe, copiar el enlace
  const urlPagina = MisReservas.enlace(folio);
  const boton = $('rCompartir');
  const puedeCompartir = typeof navigator.share === 'function';
  if (!puedeCompartir) boton.textContent = 'Copiar enlace de mi código';
  boton.addEventListener('click', async () => {
    if (puedeCompartir) {
      try {
        await navigator.share({ title: 'Mi reservación en Puerto Escondido', text: 'Folio ' + folio, url: urlPagina });
      } catch (e) { /* la persona cerró la hoja de compartir */ }
      return;
    }
    try {
      await navigator.clipboard.writeText(urlPagina);
      $('rMensaje').textContent = '¡Enlace copiado! Pégalo en tus notas o mándatelo para tenerlo a la mano.';
    } catch (e) {
      window.prompt('Copia este enlace para guardarlo:', urlPagina);
    }
  });
} else {
  $('rFolio').textContent = '';
  $('rBuscar').hidden = false;
  $('rError').textContent = error;
  $('rBuscar').addEventListener('submit', e => {
    e.preventDefault();
    const valor = $('rFolioInput').value.trim().toUpperCase().replace(/\s+/g, '');
    const conGuion = /^RZ\d{4}$/.test(valor) ? 'RZ-' + valor.slice(2) : valor; // acepta "RZ1234"
    if (!FOLIO_VALIDO.test(conGuion)) {
      $('rError').textContent = 'Revisa el folio: debe verse así, RZ-1234.';
      $('rFolioInput').focus();
      return;
    }
    location.href = 'reservacion.html?folio=' + encodeURIComponent(conGuion);
  });
}
