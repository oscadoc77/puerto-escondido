// Reservaciones guardadas en este dispositivo para poder volver a ver el código QR.
// Solo se guarda folio, primer nombre, fecha, hora y personas (nunca el teléfono).
// Las reservaciones pasadas se borran solas. Ojo: Safari en iPhone puede borrar lo guardado si no se
// visita el sitio en 7 días; por eso la página de la reservación también funciona solo con el enlace.
const MisReservas = (() => {
  const CLAVE = 'misReservaciones';

  const hoyLocal = () => {
    const d = new Date();
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  };
  const esValida = r => r && /^RZ-\d{4}$/.test(r.folio) && /^\d{4}-\d{2}-\d{2}$/.test(r.fecha);

  function leer() {
    try {
      const lista = JSON.parse(localStorage.getItem(CLAVE) || '[]');
      return (Array.isArray(lista) ? lista : [])
        .filter(esValida)
        .filter(r => r.fecha >= hoyLocal())
        .sort((a, b) => (a.fecha + String(a.hora)).localeCompare(b.fecha + String(b.hora)));
    } catch (e) {
      return [];
    }
  }

  // Devuelve true si se pudo guardar (el navegador puede bloquear el almacenamiento)
  function guardar(r) {
    try {
      const lista = leer().filter(x => x.folio !== r.folio);
      lista.push({
        folio: r.folio,
        nombre: String(r.nombre || '').slice(0, 40),
        fecha: r.fecha,
        hora: String(r.hora || '').slice(0, 5),
        personas: Number(r.personas) || 0
      });
      localStorage.setItem(CLAVE, JSON.stringify(lista.slice(-10)));
      return true;
    } catch (e) {
      return false;
    }
  }

  const enlace = folio => new URL('reservacion.html?folio=' + encodeURIComponent(folio), location.href).href;

  // "dom 7 dic · 13:00 · 4 personas"
  function formato(r) {
    let dia = r.fecha;
    const d = new Date(r.fecha + 'T00:00:00');
    if (!isNaN(d)) dia = d.toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short' });
    const n = Number(r.personas) || 0;
    return dia + ' · ' + r.hora + ' · ' + n + (n === 1 ? ' persona' : ' personas');
  }

  return { leer, guardar, enlace, formato };
})();
