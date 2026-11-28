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

if (ticket) {
  document.getElementById('tNombre').textContent = 'A nombre de ' + ticket.nombre;
  document.getElementById('tLineas').innerHTML = ticket.lineas.map(l =>
    `<div class="ped-linea"><span>${l.cantidad} × ${esc(l.nombre)}${l.variante ? ' ' + esc(l.variante) : ''}</span><span>${pesos(l.subtotal)}</span></div>`
  ).join('');
  document.getElementById('tTotal').textContent = pesos(ticket.total);
} else {
  document.getElementById('tLineas').innerHTML = '<p class="ped-vacio">Guarda tu folio: te lo pedirán al recoger.</p>';
  document.getElementById('tTotal').textContent = '';
}
