const router = require('express').Router();
const pool = require('../db');
const auth = require('../middleware/auth');
const admin = require('../middleware/admin');

const UNIDADES = ['unidad', 'libra', 'kg', 'litro'];

function validarProducto(body = {}) {
  const nombre = typeof body.nombre === 'string' ? body.nombre.trim() : '';
  const sku = typeof body.sku === 'string' ? body.sku.trim() : '';
  const codigoBarra = typeof body.codigo_barra === 'string' ? body.codigo_barra.trim() : '';
  const descripcion = typeof body.descripcion === 'string' ? body.descripcion.trim() : '';
  const imagenUrl = typeof body.imagen_url === 'string' ? body.imagen_url.trim() : '';
  const categoriaId = Number(body.categoria_id);
  const precio = body.precio === '' || body.precio == null ? NaN : Number(body.precio);
  const stock = body.stock === '' || body.stock == null ? NaN : Number(body.stock);
  const stockMinimo = body.stock_minimo === '' || body.stock_minimo == null ? NaN : Number(body.stock_minimo);
  const unidad = body.unidad_medida;

  if (!Number.isInteger(categoriaId) || categoriaId < 1)
    return { error: 'Selecciona una categoría válida' };
  if (!nombre || nombre.length > 150)
    return { error: 'El nombre es obligatorio y no puede exceder 150 caracteres' };
  if (!sku || sku.length > 50)
    return { error: 'El SKU es obligatorio y no puede exceder 50 caracteres' };
  if (codigoBarra.length > 20)
    return { error: 'El código de barras no puede exceder 20 caracteres' };
  if (!UNIDADES.includes(unidad))
    return { error: 'Selecciona una unidad de medida válida' };
  if (!Number.isFinite(precio) || precio < 0 || precio > 99999999.99)
    return { error: 'El precio no es válido' };
  if (Number(precio.toFixed(2)) !== precio)
    return { error: 'El precio permite hasta 2 decimales' };
  if (!Number.isFinite(stock) || stock < 0 || stock > 9999999.999)
    return { error: 'El stock no es válido' };
  if (Number(stock.toFixed(3)) !== stock)
    return { error: 'El stock permite hasta 3 decimales' };
  if (!Number.isFinite(stockMinimo) || stockMinimo < 0 || stockMinimo > 9999999.999)
    return { error: 'El stock mínimo no es válido' };
  if (Number(stockMinimo.toFixed(3)) !== stockMinimo)
    return { error: 'El stock mínimo permite hasta 3 decimales' };
  if (imagenUrl.length > 255)
    return { error: 'La URL de imagen no puede exceder 255 caracteres' };

  return {
    value: {
      categoriaId, nombre, sku, codigoBarra: codigoBarra || null, descripcion, imagenUrl,
      precio, stock, stockMinimo, unidad
    }
  };
}

function responderError(res, error) {
  if (error.code === 'ER_NO_REFERENCED_ROW_2')
    return res.status(400).json({ error: 'La categoría seleccionada no existe' });
  if (error.code === 'ER_DUP_ENTRY')
    return res.status(409).json({ error: 'Ya existe un producto con ese SKU' });
  if (error.code === 'ER_ROW_IS_REFERENCED_2')
    return res.status(409).json({ error: 'El producto está asociado a un detalle de pedido' });
  console.error(error);
  return res.status(500).json({ error: 'Error al procesar el producto' });
}

router.get('/', async (req, res) => {
  try {
    const categoria = req.query.categoria ? Number(req.query.categoria) : null;
    if (categoria !== null && (!Number.isInteger(categoria) || categoria < 1))
      return res.status(400).json({ error: 'La categoría no es válida' });
    const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    let sql = `SELECT id, categoria_id, nombre, sku, codigo_barra, precio,
                      unidad_medida, stock, stock_minimo, descripcion, imagen_url, activo
               FROM productos WHERE activo = 1 AND stock > 0`;
    const params = [];
    if (categoria) {
      sql += ' AND categoria_id = ?';
      params.push(categoria);
    }
    if (query) {
      sql += ' AND nombre LIKE ?';
      params.push(`%${query}%`);
    }
    sql += ' ORDER BY nombre';
    const [rows] = await pool.query(sql, params);
    res.json(rows);
  } catch (error) {
    responderError(res, error);
  }
});

router.get('/admin', auth, admin, async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT p.id, p.categoria_id, c.nombre AS categoria_nombre, p.nombre, p.sku,
              p.codigo_barra, p.precio, p.unidad_medida, p.stock, p.stock_minimo,
              p.descripcion, p.imagen_url, p.activo
       FROM productos p
       JOIN categorias c ON c.id = p.categoria_id
       ORDER BY p.id DESC`);
    res.json(rows);
  } catch (error) {
    responderError(res, error);
  }
});

router.post('/', auth, admin, async (req, res) => {
  const validacion = validarProducto(req.body);
  if (validacion.error) return res.status(400).json({ error: validacion.error });
  const p = validacion.value;
  try {
    const [result] = await pool.query(
      `INSERT INTO productos
         (categoria_id, nombre, sku, codigo_barra, precio, unidad_medida, stock,
          stock_minimo, descripcion, imagen_url, activo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [p.categoriaId, p.nombre, p.sku, p.codigoBarra, p.precio, p.unidad,
        p.stock, p.stockMinimo, p.descripcion || null, p.imagenUrl || null]);
    res.status(201).json({ id: result.insertId, mensaje: 'Producto creado' });
  } catch (error) {
    responderError(res, error);
  }
});

router.put('/:id', auth, admin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1)
    return res.status(400).json({ error: 'Id de producto inválido' });
  const validacion = validarProducto(req.body);
  if (validacion.error) return res.status(400).json({ error: validacion.error });
  if (typeof req.body.activo !== 'boolean' && req.body.activo !== 0 && req.body.activo !== 1)
    return res.status(400).json({ error: 'El estado del producto es inválido' });
  const p = validacion.value;
  const activo = req.body.activo ? 1 : 0;
  try {
    const [result] = await pool.query(
      `UPDATE productos
       SET categoria_id = ?, nombre = ?, sku = ?, codigo_barra = ?, precio = ?,
           unidad_medida = ?, stock = ?, stock_minimo = ?, descripcion = ?,
           imagen_url = ?, activo = ?
       WHERE id = ?`,
      [p.categoriaId, p.nombre, p.sku, p.codigoBarra, p.precio, p.unidad,
        p.stock, p.stockMinimo, p.descripcion || null, p.imagenUrl || null, activo, id]);
    if (result.affectedRows === 0) {
      const [rows] = await pool.query('SELECT id FROM productos WHERE id = ?', [id]);
      if (rows.length === 0) return res.status(404).json({ error: 'Producto no encontrado' });
    }
    res.json({ id, mensaje: 'Producto actualizado' });
  } catch (error) {
    responderError(res, error);
  }
});

router.delete('/:id', auth, admin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1)
    return res.status(400).json({ error: 'Id de producto inválido' });
  try {
    const [result] = await pool.query('UPDATE productos SET activo = 0 WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      const [rows] = await pool.query('SELECT id FROM productos WHERE id = ?', [id]);
      if (rows.length === 0) return res.status(404).json({ error: 'Producto no encontrado' });
    }
    res.json({ mensaje: 'Producto desactivado' });
  } catch (error) {
    responderError(res, error);
  }
});

module.exports = router;
