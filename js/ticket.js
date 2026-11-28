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
const canvas = document.getElementById('tQr');
const urlPanel = new URL('admin.html?folio=' + encodeURIComponent(folio), location.href).href;
if (folio && window.QRCode) {
  QRCode.toCanvas(canvas, urlPanel, { width: 220, margin: 1 }, err => {
    if (err) canvas.replaceWith(Object.assign(document.createElement('p'), { textContent: 'No se pudo generar el código QR. Da tu folio en el mostrador.' }));
  });
} else {
  canvas.replaceWith(Object.assign(document.createElement('p'), { textContent: 'Da tu folio en el mostrador para recoger tu pedido.' }));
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
