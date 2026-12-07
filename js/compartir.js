// Botón "Compartir mi código": abre la hoja de compartir del teléfono (WhatsApp, notas, mensajes...)
// o, si el navegador no la tiene, copia el enlace. Lo usan la página de la reservación y la del pedido.
//   boton   → el <button> que se activa
//   mensaje → el <p> donde se avisa "¡Enlace copiado!"
//   url     → enlace que se comparte
//   titulo / texto → lo que aparece en la hoja de compartir
function activarCompartir({ boton, mensaje, url, titulo, texto }) {
  const puedeCompartir = typeof navigator.share === 'function';
  if (!puedeCompartir) boton.textContent = 'Copiar enlace de mi código';
  boton.addEventListener('click', async () => {
    if (puedeCompartir) {
      try {
        await navigator.share({ title: titulo, text: texto, url });
      } catch (e) { /* la persona cerró la hoja de compartir */ }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      mensaje.textContent = '¡Enlace copiado! Pégalo en tus notas o mándatelo para tenerlo a la mano.';
    } catch (e) {
      window.prompt('Copia este enlace para guardarlo:', url);
    }
  });
}
