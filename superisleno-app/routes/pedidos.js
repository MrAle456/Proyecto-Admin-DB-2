const router = require('express').Router();
const pool = require('../db');
const auth = require('../middleware/auth');

// body: { direccion_id, metodo_id, notas, items: [{ producto_id, cantidad }] }
router.post('/', auth, async (req, res) => {
  const { direccion_id, metodo_id, notas, items } = req.body;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [[dir]] = await conn.query(
      `SELECT z.costo_envio FROM direcciones d
       JOIN zonas_entrega z ON z.id = d.zona_id
       WHERE d.id = ? AND d.usuario_id = ?`, [direccion_id, req.user.id]);
    if (!dir) throw new Error('Dirección inválida');

    const [ped] = await conn.query(
      'INSERT INTO pedidos (usuario_id, direccion_id, costo_envio, notas) VALUES (?,?,?,?)',
      [req.user.id, direccion_id, dir.costo_envio, notas || null]);

    let subtotal = 0;
    for (const it of items) {
      const [[prod]] = await conn.query(
        'SELECT precio FROM productos WHERE id = ? AND activo = 1', [it.producto_id]);
      if (!prod) throw new Error('Producto no disponible');

      const [upd] = await conn.query(
        'UPDATE productos SET stock = stock - ? WHERE id = ? AND stock >= ?',
        [it.cantidad, it.producto_id, it.cantidad]);
      if (upd.affectedRows === 0) throw new Error('Stock insuficiente');

      await conn.query(
        `INSERT INTO pedidos_detalles (pedido_id, producto_id, cantidad, precio_unitario)
         VALUES (?,?,?,?)`, [ped.insertId, it.producto_id, it.cantidad, prod.precio]);
      subtotal += prod.precio * it.cantidad;
    }

    await conn.query('INSERT INTO pagos (pedido_id, metodo_id, monto) VALUES (?,?,?)',
      [ped.insertId, metodo_id, subtotal + dir.costo_envio]);

    await conn.commit();
    res.status(201).json({ pedido_id: ped.insertId });
  } catch (e) {
    await conn.rollback();
    res.status(400).json({ error: e.message });
  } finally {
    conn.release();
  }
});

// Mis pedidos, con total calculado por la vista
router.get('/mis-pedidos', auth, async (req, res) => {
  const [rows] = await pool.query(
    `SELECT p.id, p.estado, p.fecha_pedido, t.total
     FROM pedidos p JOIN v_pedidos_totales t ON t.pedido_id = p.id
     WHERE p.usuario_id = ? ORDER BY p.fecha_pedido DESC`, [req.user.id]);
  res.json(rows);
});

module.exports = router;