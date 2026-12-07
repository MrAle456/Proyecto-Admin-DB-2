const router = require('express').Router();
const pool = require('../db');
const auth = require('../middleware/auth');
const admin = require('../middleware/admin');

// PÚBLICA: métodos de pago disponibles
// GET /api/metodo
router.get('/', async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, nombre FROM metodo_pago WHERE activo = 1 ORDER BY nombre');
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: 'Error al consultar métodos de pago disponibles' });
  }
});

// ADMIN: todas (incluye inactivas)
// GET /api/metodo/admin
router.get('/admin', auth, admin, async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, nombre, activo FROM metodo_pago ORDER BY id DESC');
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: 'Error al consultar métodos de pago' });
  }
});


// ADMIN: crear   body: { nombre }
router.post('/', auth, admin, async (req, res) => {
  const nombre = typeof req.body.nombre === 'string' ? req.body.nombre.trim() : '';
  if (!nombre) return res.status(400).json({ error: 'El nombre del método es obligatorio' });
  if (nombre.length > 80)
    return res.status(400).json({ error: 'El nombre no puede exceder 80 caracteres' });
  try {
    const [r] = await pool.query(
      'INSERT INTO metodo_pago (nombre, activo) VALUES (?, 1)', [nombre]);
    res.status(201).json({ id: r.insertId, nombre, activo: 1 });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY')
      return res.status(409).json({ error: 'Ese método de pago ya existe' });
    res.status(500).json({ error: 'Error al crear el método de pago' });
  }
});

// ADMIN: editar   body: { nombre, activo }
router.put('/:id', auth, admin, async (req, res) => {
  const id = Number(req.params.id);
  const nombre = typeof req.body.nombre === 'string' ? req.body.nombre.trim() : '';
  if (!Number.isInteger(id) || id < 1)
    return res.status(400).json({ error: 'Id de método inválido' });
  if (!nombre) return res.status(400).json({ error: 'El nombre del método es obligatorio' });
  if (nombre.length > 80)
    return res.status(400).json({ error: 'El nombre no puede exceder 80 caracteres' });
  if (typeof req.body.activo !== 'boolean' && req.body.activo !== 0 && req.body.activo !== 1)
    return res.status(400).json({ error: 'El estado del método es inválido' });
  const activo = req.body.activo ? 1 : 0;
  try {
    const [r] = await pool.query(
      'UPDATE metodo_pago SET nombre = ?, activo = ? WHERE id = ?',
      [nombre, activo, id]);
    if (r.affectedRows === 0) {
      const [rows] = await pool.query('SELECT id FROM metodo_pago WHERE id = ?', [id]);
      if (rows.length === 0)
        return res.status(404).json({ error: 'Método de pago no encontrado' });
    }
    res.json({ id, nombre, activo });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY')
      return res.status(409).json({ error: 'Ya existe un método de pago con ese nombre' });
    res.status(500).json({ error: 'Error al actualizar el método de pago' });
  }
});

// ADMIN: desactivar (borrado lógico)
router.delete('/:id', auth, admin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1)
    return res.status(400).json({ error: 'Id de método inválido' });
  try {
    const [r] = await pool.query(
      'UPDATE metodo_pago SET activo = 0 WHERE id = ?', [id]);
    if (r.affectedRows === 0) {
      const [rows] = await pool.query('SELECT id FROM metodo_pago WHERE id = ?', [id]);
      if (rows.length === 0)
        return res.status(404).json({ error: 'Método de pago no encontrado' });
    }
    res.json({ mensaje: 'Método de pago desactivado' });
  } catch (e) {
    res.status(500).json({ error: 'Error al desactivar el método de pago' });
  }
});


module.exports = router;

