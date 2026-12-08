const { Resend } = require('resend');

function escaparHtml(valor) {
  return String(valor ?? '').replace(/[&<>"']/g, (caracter) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[caracter]);
}

async function notificarPedido(pedido, destinatario) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  const to = typeof destinatario === 'string' ? destinatario.trim() : '';
  if (!apiKey || !from)
    throw new Error('Configura RESEND_API_KEY y RESEND_FROM_EMAIL para enviar avisos de pedidos');
  if (!to)
    throw new Error('El cliente no tiene un correo electrónico válido para enviar la confirmación del pedido');

  const resend = new Resend(apiKey);
  const filas = pedido.productos.map((producto) => `
    <tr>
      <td>${escaparHtml(producto.nombre)}</td>
      <td>${Number(producto.cantidad)}</td>
      <td>L ${Number(producto.precio).toFixed(2)}</td>
    </tr>`).join('');
  const textoProductos = pedido.productos.map((producto) =>
    `- ${producto.nombre}: ${producto.cantidad} x L ${Number(producto.precio).toFixed(2)}`
  ).join('\n');

  const { data, error } = await resend.emails.send({
    from,
    to,
    subject: `Confirmación de tu pedido #${pedido.pedido_id}`,
    text: [
      `¡Gracias por tu pedido #${pedido.pedido_id}!`,
      `Zona: ${pedido.zona}`,
      `Método de pago: ${pedido.metodo}`,
      `Productos:\n${textoProductos}`,
      `Subtotal: L ${Number(pedido.subtotal).toFixed(2)}`,
      `Envío: L ${Number(pedido.costo_envio).toFixed(2)}`,
      `Total: L ${Number(pedido.total).toFixed(2)}`
    ].join('\n'),
    html: `
      <h1>¡Gracias por tu pedido #${escaparHtml(pedido.pedido_id)}!</h1>
      <p>Hemos recibido tu pedido. Aquí tienes el resumen:</p>
      <p><strong>Zona:</strong> ${escaparHtml(pedido.zona)}</p>
      <p><strong>Método de pago:</strong> ${escaparHtml(pedido.metodo)}</p>
      <table cellpadding="8" cellspacing="0" border="1">
        <thead><tr><th>Producto</th><th>Cantidad</th><th>Precio unitario</th></tr></thead>
        <tbody>${filas}</tbody>
      </table>
      <p>Subtotal: L ${Number(pedido.subtotal).toFixed(2)}<br>
      Envío: L ${Number(pedido.costo_envio).toFixed(2)}<br>
      <strong>Total: L ${Number(pedido.total).toFixed(2)}</strong></p>`
  });

  if (error) throw new Error(`Resend: ${error.message}`);
  if (!data?.id) throw new Error('Resend no confirmó el envío del correo');
}

module.exports = notificarPedido;
