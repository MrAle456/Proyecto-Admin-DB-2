const router = require('express').Router();
const pool = require('../db');
const auth = require('../middleware/auth');
const admin = require('../middleware/admin');

// PÚBLICA: zonas activas
// GET /api/zonas_entrega
router.get('/', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT * FROM zonas_entrega WHERE activa = 1 ORDER BY id DESC`);
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: 'Error al consultar zonas de entrega' });
  }
});

// ADMIN: todas (incluye inactivas)
// GET /api/zonas_entrega/admin
router.get('/admin', auth, admin, async (req, res) => {
  const [rows] = await pool.query(
    'SELECT id, nombre, costo_envio, pedido_minimo, activa FROM zonas_entrega ORDER BY id DESC');
  res.json(rows);
});

// ADMIN: crear
router.post('/', auth, admin, async (req, res) => {
  const nombre = (req.body.nombre || '').trim();
  const costoEnvio = Number(req.body.costo_envio);
  const pedidoMinimo = Number(req.body.pedido_minimo);
  if (!nombre) return res.status(400).json({ error: 'El nombre es obligatorio' });
  if (!Number.isFinite(costoEnvio) || costoEnvio < 0)
    return res.status(400).json({ error: 'El costo de envío no es válido' });
  if (!Number.isFinite(pedidoMinimo) || pedidoMinimo < 0)
    return res.status(400).json({ error: 'El pedido mínimo no es válido' });
  try {
    const [r] = await pool.query(
      'INSERT INTO zonas_entrega (nombre, costo_envio, pedido_minimo, activa) VALUES (?, ?, ?, 1)',
      [nombre, costoEnvio, pedidoMinimo]);
    res.status(201).json({
      id: r.insertId,
      nombre,
      costo_envio: costoEnvio,
      pedido_minimo: pedidoMinimo,
      activa: 1
    });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY')
      return res.status(409).json({ error: 'Esa zona de entrega ya existe' });
    res.status(500).json({ error: 'Error al crear la zona de entrega' });
  }
});

// ADMIN: editar
router.put('/:id', auth, admin, async (req, res) => {
  const nombre = (req.body.nombre || '').trim();
  const costoEnvio = Number(req.body.costo_envio);
  const pedidoMinimo = Number(req.body.pedido_minimo);
  const activa = req.body.activa ? 1 : 0;
  if (!nombre) return res.status(400).json({ error: 'El nombre es obligatorio' });
  if (!Number.isFinite(costoEnvio) || costoEnvio < 0)
    return res.status(400).json({ error: 'El costo de envío no es válido' });
  if (!Number.isFinite(pedidoMinimo) || pedidoMinimo < 0)
    return res.status(400).json({ error: 'El pedido mínimo no es válido' });
  try {
    const [r] = await pool.query(
      'UPDATE zonas_entrega SET nombre = ?, costo_envio = ?, pedido_minimo = ?, activa = ? WHERE id = ?',
      [nombre, costoEnvio, pedidoMinimo, activa, req.params.id]);
    if (r.affectedRows === 0)
      return res.status(404).json({ error: 'Zona de entrega no encontrada' });
    res.json({
      id: Number(req.params.id),
      nombre,
      costo_envio: costoEnvio,
      pedido_minimo: pedidoMinimo,
      activa
    });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY')
      return res.status(409).json({ error: 'Ya existe una zona de entrega con ese nombre' });
    res.status(500).json({ error: 'Error al actualizar' });
  }
});

// ADMIN: desactivar (borrado lógico, no se pierde el historial)
router.delete('/:id', auth, admin, async (req, res) => {
  const [r] = await pool.query(
    'UPDATE zonas_entrega SET activa = 0 WHERE id = ?', [req.params.id]);
  if (r.affectedRows === 0)
    return res.status(404).json({ error: 'Zona de entrega no encontrada' });
  res.json({ mensaje: 'Zona de entrega desactivada' });
});

module.exports = router;