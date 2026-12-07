const router = require('express').Router();
const pool = require('../db');
const auth = require('../middleware/auth');
const admin = require('../middleware/admin');

// PÚBLICA: bancos disponibles
// GET /api/banco
router.get('/', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT * FROM banco ORDER BY id DESC`);
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: 'Error al consultar bancos disponibles' });
  }
});

// ADMIN: todas (incluye inactivas)
// GET /api/banco/admin
router.get('/admin', auth, admin, async (req, res) => {
  const [rows] = await pool.query(
    'SELECT * FROM banco ORDER BY id DESC');
  res.json(rows);
});


// ADMIN: crear   body: { nombre }
router.post('/', auth, admin, async (req, res) => {
  const nombre = (req.body.nombre || '').trim();
  if (!nombre) return res.status(400).json({ error: 'El nombre del banco es obligatorio' });
  try {
    const [r] = await pool.query(
      'INSERT INTO banco (nombre, activo) VALUES (?, 1)', [nombre]);
    res.status(201).json({ id: r.insertId, nombre, activo: 1 });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY')
      return res.status(409).json({ error: 'Ese banco ya existe' });
    res.status(500).json({ error: 'Error al crear el banco' });
  }
});

// ADMIN: editar   body: { nombre, activo }
router.put('/:id', auth, admin, async (req, res) => {
  const nombre = (req.body.nombre || '').trim();
  const activo = req.body.activo ? 1 : 0;
  if (!nombre) return res.status(400).json({ error: 'El nombre del banco es obligatorio' });
  try {
    const [r] = await pool.query(
      'UPDATE banco SET nombre = ?, activo = ? WHERE id = ?',
      [nombre, activo, req.params.id]);
    if (r.affectedRows === 0) {
      const [rows] = await pool.query(
        'SELECT id FROM banco WHERE id = ?', [req.params.id]);
      if (rows.length === 0)
        return res.status(404).json({ error: 'Banco no encontrado' });
    }
    res.json({ id: Number(req.params.id), nombre, activo });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY')
      return res.status(409).json({ error: 'Ya existe un banco con ese nombre' });
    res.status(500).json({ error: 'Error al actualizar' });
  }
});

// ADMIN: desactivar (borrado lógico, no se pierde el historial)
router.delete('/:id', auth, admin, async (req, res) => {
  const [r] = await pool.query(
    'UPDATE banco SET activo = 0 WHERE id = ?', [req.params.id]);
  if (r.affectedRows === 0)
    return res.status(404).json({ error: 'Banco no encontrado' });
  res.json({ mensaje: 'Banco desactivado' });
});


module.exports = router;

