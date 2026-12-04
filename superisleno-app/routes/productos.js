const router = require('express').Router();
const pool = require('../db');

// GET /api/productos?categoria=3&q=leche
router.get('/', async (req, res) => {
  try {
    const { categoria, q } = req.query;
    let sql = `SELECT id, nombre, precio, unidad_medida, stock, imagen_url
               FROM productos WHERE activo = 1 AND stock > 0`;
    const params = [];
    if (categoria) { sql += ' AND categoria_id = ?'; params.push(categoria); }
    if (q)         { sql += ' AND nombre LIKE ?';    params.push(`%${q}%`); }
    const [rows] = await pool.query(sql, params);
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: 'Error al consultar productos' });
  }
});

module.exports = router;