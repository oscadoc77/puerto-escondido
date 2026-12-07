// Página de confirmación: muestra el ticket y el código QR que abre el pedido en el panel de admin
const folio = new URLSearchParams(location.search).get('folio') || '';
let ticket = null;
try {
  ticket = JSON.parse(sessionStorage.getItem('ultimoPedido') || 'null');
} catch (err) {
  ticket = null;
}
if (ticket && ticket.folio !== folio) ticket = null;

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pesos = n => '$' + Number(n).toLocaleString('es-MX', { maximumFractionDigits: 0 });

document.getElementById('tFolio').textContent = 'Folio ' + (folio || '—');

// El QR abre el panel de admin con solo este pedido
const caja = document.getElementById('tQr');
const urlPanel = new URL('admin.html?folio=' + encodeURIComponent(folio), location.href).href;
try {
  if (!folio || typeof QRCode === 'undefined') throw new Error('sin QR');
  new QRCode(caja, { text: urlPanel, width: 220, height: 220, correctLevel: QRCode.CorrectLevel.M });
} catch (err) {
  caja.textContent = 'No se pudo cargar el código QR. Da tu folio en el mostrador.';
}

// Compartir el enlace del código (hoja de compartir del teléfono o copiar enlace).
// El enlace funciona en cualquier dispositivo: lleva solo el folio y el QR se vuelve a dibujar.
if (/^PD-\d{4}$/.test(folio) && typeof activarCompartir === 'function') {
  const boton = document.getElementById('tCompartir');
  const ayuda = document.getElementById('tMensaje');
  boton.hidden = false;
  ayuda.hidden = false;
  activarCompartir({
    boton,
    mensaje: ayuda,
    url: new URL('ticket.html?folio=' + encodeURIComponent(folio), location.href).href,
    titulo: 'Mi pedido en Puerto Escondido',
    texto: 'Folio ' + folio
  });
}

if (ticket) {
  document.getElementById('tNombre').textContent = 'A nombre de ' + ticket.nombre;
  document.getElementById('tLineas').innerHTML = ticket.lineas.map(l =>
    `<div class="ped-linea"><span>${l.cantidad} × ${esc(l.nombre)}${l.variante ? ' ' + esc(l.variante) : ''}</span><span>${pesos(l.subtotal)}</span></div>`
  ).join('');
  document.getElementById('tTotal').textContent = pesos(ticket.total);
} else {
  document.getElementById('tLineas').innerHTML = '<p class="ped-vacio">Muestra tu código o tu folio en el mostrador: ahí vemos los detalles de tu pedido.</p>';
  document.getElementById('tTotal').textContent = '';
}
