const router = require('express').Router();
const pool = require('../db');
const auth = require('../middleware/auth');
const admin = require('../middleware/admin');
const notificarPedido = require('../services/notificar-pedido');
require('dotenv').config();

const ESTADOS = ['pendiente', 'en_preparacion', 'en_camino', 'entregado', 'cancelado'];

router.post('/', auth, async (req, res) => {
  const direccionId = Number(req.body.direccion_id);
  const items = req.body.items;
  const notas = typeof req.body.notas === 'string' ? req.body.notas.trim() : '';

  if (!Number.isInteger(direccionId) || direccionId < 1)
    return res.status(400).json({ error: 'Selecciona una dirección válida' });
  if (!Array.isArray(items) || items.length === 0)
    return res.status(400).json({ error: 'El pedido debe incluir al menos un producto' });
  if (notas.length > 2000)
    return res.status(400).json({ error: 'Las notas no pueden exceder 2000 caracteres' });

  let conn;
  let transaccionIniciada = false;
  try {
    conn = await pool.getConnection();
    await conn.beginTransaction();
    transaccionIniciada = true;

    const [[direccion]] = await conn.query(
      `SELECT z.nombre, z.costo_envio, z.pedido_minimo
       FROM direcciones d
       JOIN zonas_entrega z ON z.id = d.zona_id AND z.activa = 1
       WHERE d.id = ? AND d.usuario_id = ?`,
      [direccionId, req.user.id]);
    if (!direccion) {
      await conn.rollback();
      transaccionIniciada = false;
      return res.status(400).json({ error: 'La dirección no existe o no tiene una zona activa' });
    }

    const productosPedido = [];
    const productosIncluidos = new Set();
    let subtotal = 0;
    for (const item of items) {
      const productoId = Number(item.producto_id);
      const cantidad = Number(item.cantidad);
      const sustitucion = item.sustitucion == null ? 'sustituir' : item.sustitucion;
      if (!Number.isInteger(productoId) || productoId < 1 ||
          !Number.isFinite(cantidad) || cantidad <= 0 || cantidad > 9999999.999 ||
          Number(cantidad.toFixed(3)) !== cantidad) {
        await conn.rollback();
        transaccionIniciada = false;
        return res.status(400).json({ error: 'Hay un producto o cantidad inválida en el pedido' });
      }
      if (productosIncluidos.has(productoId)) {
        await conn.rollback();
        transaccionIniciada = false;
        return res.status(400).json({ error: 'No repitas un producto en el mismo pedido' });
      }
      if (!['sustituir', 'omitir'].includes(sustitucion)) {
        await conn.rollback();
        transaccionIniciada = false;
        return res.status(400).json({ error: 'La preferencia de sustitución no es válida' });
      }
      productosIncluidos.add(productoId);

      const [[producto]] = await conn.query(
        'SELECT id, nombre, precio FROM productos WHERE id = ? AND activo = 1 FOR UPDATE',
        [productoId]);
      if (!producto) {
        await conn.rollback();
        transaccionIniciada = false;
        return res.status(400).json({ error: 'Uno de los productos no está disponible' });
      }
      const [actualizacion] = await conn.query(
        'UPDATE productos SET stock = stock - ? WHERE id = ? AND stock >= ?',
        [cantidad, productoId, cantidad]);
      if (actualizacion.affectedRows === 0) {
        await conn.rollback();
        transaccionIniciada = false;
        return res.status(400).json({ error: `Stock insuficiente para el producto ${productoId}` });
      }

      productosPedido.push({
        productoId,
        nombre: producto.nombre,
        cantidad,
        precio: producto.precio,
        sustitucion
      });
      subtotal += Number(producto.precio) * cantidad;
    }

    if (subtotal < Number(direccion.pedido_minimo)) {
      await conn.rollback();
      transaccionIniciada = false;
      return res.status(400).json({
        error: `El pedido mínimo para esta zona es ${Number(direccion.pedido_minimo).toFixed(2)}`
      });
    }

    const [pedido] = await conn.query(
      `INSERT INTO pedidos (usuario_id, direccion_id, estado, costo_envio, descuento, notas)
       VALUES (?, ?, 'pendiente', ?, 0, ?)`,
      [req.user.id, direccionId, direccion.costo_envio, notas || null]);

    for (const item of productosPedido) {
      await conn.query(
        `INSERT INTO pedidos_detalles (pedido_id, producto_id, cantidad, precio_unitario, sustitucion)
         VALUES (?, ?, ?, ?, ?)`,
        [pedido.insertId, item.productoId, item.cantidad, item.precio, item.sustitucion]);
    }

    await conn.commit();
    transaccionIniciada = false;
    conn.release();
    conn = null;
    try {
      const [[cliente]] = await pool.query(
        'SELECT correo FROM usuarios WHERE id = ? AND activo = 1',
        [req.user.id]);
      if (!cliente?.correo) throw new Error('No se encontró el correo del cliente');
      await notificarPedido({
        pedido_id: pedido.insertId,
        usuario_id: req.user.id,
        zona: direccion.nombre,
        metodo: 'No especificado',
        productos: productosPedido,
        subtotal,
        costo_envio: Number(direccion.costo_envio),
        total: subtotal + Number(direccion.costo_envio)
      }, cliente.correo);
    } catch (error) {
      console.error(`El pedido ${pedido.insertId} se creó, pero no se pudo enviar su notificación por correo.`, error);
    }
    res.status(201).json({ pedido_id: pedido.insertId });
  } catch (error) {
    if (conn && transaccionIniciada) await conn.rollback();
    console.error(error);
    res.status(500).json({ error: 'No se pudo crear el pedido' });
  } finally {
    if (conn) conn.release();
  }
});

router.get('/mis-pedidos', auth, async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT p.id, p.estado, p.fecha_pedido, p.costo_envio, p.descuento,
              COALESCE(SUM(pd.cantidad * pd.precio_unitario), 0) AS subtotal,
              COALESCE(SUM(pd.cantidad * pd.precio_unitario), 0) + p.costo_envio - p.descuento AS total
       FROM pedidos p
       LEFT JOIN pedidos_detalles pd ON pd.pedido_id = p.id
       WHERE p.usuario_id = ?
       GROUP BY p.id, p.estado, p.fecha_pedido, p.costo_envio, p.descuento
       ORDER BY p.fecha_pedido DESC`,
      [req.user.id]);
    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al consultar tus pedidos' });
  }
});

router.get('/admin', auth, admin, async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT p.id, p.usuario_id, p.direccion_id, p.estado, p.costo_envio,
              p.descuento, p.fecha_pedido, p.notas,
              u.nombre AS usuario_nombre, u.apellido AS usuario_apellido,
              d.alias AS direccion_alias, d.direccion,
              COALESCE(SUM(pd.cantidad * pd.precio_unitario), 0) AS subtotal,
              COALESCE(SUM(pd.cantidad * pd.precio_unitario), 0) + p.costo_envio - p.descuento AS total
       FROM pedidos p
       JOIN usuarios u ON u.id = p.usuario_id
       JOIN direcciones d ON d.id = p.direccion_id
       LEFT JOIN pedidos_detalles pd ON pd.pedido_id = p.id
       GROUP BY p.id, p.usuario_id, p.direccion_id, p.estado, p.costo_envio,
                p.descuento, p.fecha_pedido, p.notas, u.nombre, u.apellido,
                d.alias, d.direccion
       ORDER BY p.fecha_pedido DESC`);
    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al consultar los pedidos' });
  }
});

router.get('/:id/detalles', auth, admin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1)
    return res.status(400).json({ error: 'Id de pedido inválido' });
  try {
    const [rows] = await pool.query(
      `SELECT pd.id, pd.pedido_id, pd.producto_id, pd.cantidad, pd.precio_unitario,
              pd.sustitucion, p.nombre AS producto_nombre, p.sku
       FROM pedidos_detalles pd
       JOIN productos p ON p.id = pd.producto_id
       WHERE pd.pedido_id = ?
       ORDER BY pd.id`,
      [id]);
    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al consultar los detalles del pedido' });
  }
});

router.patch('/:id/estado', auth, admin, async (req, res) => {
  const id = Number(req.params.id);
  const estado = req.body.estado;
  if (!Number.isInteger(id) || id < 1)
    return res.status(400).json({ error: 'Id de pedido inválido' });
  if (!ESTADOS.includes(estado))
    return res.status(400).json({ error: 'El estado del pedido no es válido' });
  let conn;
  let transaccionIniciada = false;
  try {
    conn = await pool.getConnection();
    await conn.beginTransaction();
    transaccionIniciada = true;
    const [[pedido]] = await conn.query('SELECT estado FROM pedidos WHERE id = ? FOR UPDATE', [id]);
    if (!pedido) {
      await conn.rollback();
      transaccionIniciada = false;
      return res.status(404).json({ error: 'Pedido no encontrado' });
    }
    if (pedido.estado === 'entregado') {
      await conn.rollback();
      transaccionIniciada = false;
      return res.status(409).json({ error: 'Un pedido entregado ya no puede cambiar de estado' });
    }
    if (estado === 'cancelado' && pedido.estado === 'en_camino') {
      await conn.rollback();
      transaccionIniciada = false;
      return res.status(409).json({ error: 'No se puede cancelar un pedido que ya salió a entrega' });
    }
    if (pedido.estado !== estado && (estado === 'cancelado' || pedido.estado === 'cancelado')) {
      const [detalles] = await conn.query(
        'SELECT producto_id, cantidad FROM pedidos_detalles WHERE pedido_id = ?', [id]);
      for (const detalle of detalles) {
        const [inventario] = estado === 'cancelado'
          ? await conn.query('UPDATE productos SET stock = stock + ? WHERE id = ?', [detalle.cantidad, detalle.producto_id])
          : await conn.query(
            'UPDATE productos SET stock = stock - ? WHERE id = ? AND activo = 1 AND stock >= ?',
            [detalle.cantidad, detalle.producto_id, detalle.cantidad]);
        if (inventario.affectedRows === 0) {
          await conn.rollback();
          transaccionIniciada = false;
          return res.status(409).json({ error: 'No hay stock suficiente para reactivar el pedido' });
        }
      }
    }
    await conn.query('UPDATE pedidos SET estado = ? WHERE id = ?', [estado, id]);
    if (estado === 'entregado') {
      await conn.query(
        `INSERT INTO entregas (pedido_id, hora_salida, hora_entrega, estado)
         VALUES (?, NOW(), NOW(), 'entregado')
         ON DUPLICATE KEY UPDATE
           hora_salida = COALESCE(hora_salida, NOW()),
           hora_entrega = NOW(),
           estado = 'entregado'`,
        [id]);
    }
    await conn.commit();
    transaccionIniciada = false;
    res.json({ id, estado });
  } catch (error) {
    if (conn && transaccionIniciada) await conn.rollback();
    console.error(error);
    res.status(500).json({ error: 'Error al actualizar el pedido' });
  } finally {
    if (conn) conn.release();
  }
});

module.exports = router;
