const router = require('express').Router();
const pool = require('../db');
const bcrypt = require('bcryptjs');
const ROLES = ['cliente', 'admin', 'empleado'];
const auth = require('../middleware/auth');
const admin = require('../middleware/admin');

console.log(typeof auth, typeof admin);
router.get('/', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT c.id, c.nombre, COUNT(p.id) AS total_productos
       FROM categorias c
       LEFT JOIN productos p
         ON p.categoria_id = c.id AND p.activo = 1 AND p.stock > 0
       WHERE c.activa = 1
       GROUP BY c.id, c.nombre
       ORDER BY c.id DESC`);
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: 'Error al consultar categorías' });
  }
});

router.get('/admin', auth, admin, async (req, res) => {
  const [rows] = await pool.query(
    'SELECT id, nombre, activa FROM categorias ORDER BY id DESC');
  res.json(rows);
});

router.post('/', auth, admin, async (req, res) => {
  const nombre = (req.body.nombre || '').trim();
  if (!nombre) return res.status(400).json({ error: 'El nombre es obligatorio' });
  try {
    const [r] = await pool.query(
      'INSERT INTO categorias (nombre) VALUES (?)', [nombre]);
    res.status(201).json({ id: r.insertId, nombre, activa: 1 });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY')
      return res.status(409).json({ error: 'Esa categoría ya existe' });
    res.status(500).json({ error: 'Error al crear la categoría' });
  }
});

router.put('/:id', auth, admin, async (req, res) => {
  const nombre = (req.body.nombre || '').trim();
  const activa = req.body.activa ? 1 : 0;
  if (!nombre) return res.status(400).json({ error: 'El nombre es obligatorio' });
  try {
    const [r] = await pool.query(
      'UPDATE categorias SET nombre = ?, activa = ? WHERE id = ?',
      [nombre, activa, req.params.id]);
    if (r.affectedRows === 0)
      return res.status(404).json({ error: 'Categoría no encontrada' });
    res.json({ id: Number(req.params.id), nombre, activa });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY')
      return res.status(409).json({ error: 'Ya existe una categoría con ese nombre' });
    res.status(500).json({ error: 'Error al actualizar' });
  }
});

router.delete('/:id', auth, admin, async (req, res) => {
  const [r] = await pool.query(
    'UPDATE categorias SET activa = 0 WHERE id = ?', [req.params.id]);
  if (r.affectedRows === 0)
    return res.status(404).json({ error: 'Categoría no encontrada' });
  res.json({ mensaje: 'Categoría desactivada' });
});

module.exports = router;