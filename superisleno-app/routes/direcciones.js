const router = require('express').Router();
const pool = require('../db');
const auth = require('../middleware/auth');
const admin = require('../middleware/admin');

router.use(auth, admin);

function validarDireccion(body = {}) {
  const usuarioId = Number(body.usuario_id);
  const zonaId = Number(body.zona_id);
  const alias = typeof body.alias === 'string' ? body.alias.trim() : '';
  const direccion = typeof body.direccion === 'string' ? body.direccion.trim() : '';
  const colonia = typeof body.colonia === 'string' ? body.colonia.trim() : '';
  const referencias = typeof body.referencias === 'string' ? body.referencias.trim() : '';
  const latitud = body.latitud === '' || body.latitud == null ? NaN : Number(body.latitud);
  const longitud = body.longitud === '' || body.longitud == null ? NaN : Number(body.longitud);
  const esPrincipal = body.es_principal === true || body.es_principal === 1;

  if (!Number.isInteger(usuarioId) || usuarioId < 1)
    return { error: 'Selecciona un usuario válido' };
  if (!Number.isInteger(zonaId) || zonaId < 1)
    return { error: 'Selecciona una zona de entrega válida' };
  if (!alias || alias.length > 30)
    return { error: 'El alias es obligatorio y no puede exceder 30 caracteres' };
  if (!direccion || direccion.length > 255)
    return { error: 'La dirección es obligatoria y no puede exceder 255 caracteres' };
  if (!colonia || colonia.length > 80)
    return { error: 'La colonia es obligatoria y no puede exceder 80 caracteres' };
  if (!Number.isFinite(latitud) || latitud < -90 || latitud > 90)
    return { error: 'La latitud debe estar entre -90 y 90' };
  if (!Number.isFinite(longitud) || longitud < -180 || longitud > 180)
    return { error: 'La longitud debe estar entre -180 y 180' };
  if (Number(latitud.toFixed(6)) !== latitud || Number(longitud.toFixed(6)) !== longitud)
    return { error: 'Las coordenadas permiten hasta 6 decimales' };
  if (typeof body.es_principal !== 'boolean' && body.es_principal !== 0 && body.es_principal !== 1)
    return { error: 'El estado de dirección principal no es válido' };

  return {
    value: { usuarioId, zonaId, alias, direccion, colonia, referencias, latitud, longitud, esPrincipal }
  };
}

function responderError(res, error) {
  if (error.code === 'ER_NO_REFERENCED_ROW_2')
    return res.status(400).json({ error: 'El usuario o la zona seleccionada ya no existe' });
  if (error.code === 'ER_ROW_IS_REFERENCED_2')
    return res.status(409).json({ error: 'No se puede eliminar una dirección asociada a un pedido' });
  console.error(error);
  return res.status(500).json({ error: 'Error al procesar la dirección' });
}

// Opciones para los selectores de claves foráneas del panel administrativo.
router.get('/opciones', async (req, res) => {
  try {
    const [usuarios] = await pool.query(
      'SELECT id, nombre, apellido, activo FROM usuarios ORDER BY apellido, nombre');
    const [zonas] = await pool.query(
      'SELECT id, nombre, activa FROM zonas_entrega ORDER BY nombre');
    res.json({ usuarios, zonas });
  } catch (error) {
    responderError(res, error);
  }
});

router.get('/admin', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT d.id, d.usuario_id, d.zona_id, d.alias, d.direccion, d.colonia,
              d.referencias, d.latitud, d.longitud, d.es_principal,
              u.nombre AS usuario_nombre, u.apellido AS usuario_apellido,
              z.nombre AS zona_nombre
       FROM direcciones d
       JOIN usuarios u ON u.id = d.usuario_id
       LEFT JOIN zonas_entrega z ON z.id = d.zona_id
       ORDER BY d.id DESC`);
    res.json(rows);
  } catch (error) {
    responderError(res, error);
  }
});

router.post('/', async (req, res) => {
  const validacion = validarDireccion(req.body);
  if (validacion.error) return res.status(400).json({ error: validacion.error });
  const d = validacion.value;
  let conn;
  let transaccionIniciada = false;
  try {
    conn = await pool.getConnection();
    await conn.beginTransaction();
    transaccionIniciada = true;
    if (d.esPrincipal)
      await conn.query('UPDATE direcciones SET es_principal = 0 WHERE usuario_id = ?', [d.usuarioId]);
    const [result] = await conn.query(
      `INSERT INTO direcciones
         (usuario_id, zona_id, alias, direccion, colonia, referencias, latitud, longitud, es_principal)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [d.usuarioId, d.zonaId, d.alias, d.direccion, d.colonia, d.referencias,
        d.latitud, d.longitud, d.esPrincipal ? 1 : 0]);
    await conn.commit();
    transaccionIniciada = false;
    res.status(201).json({ id: result.insertId, mensaje: 'Dirección creada' });
  } catch (error) {
    if (conn && transaccionIniciada) await conn.rollback();
    responderError(res, error);
  } finally {
    if (conn) conn.release();
  }
});

router.put('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1)
    return res.status(400).json({ error: 'Id de dirección inválido' });
  const validacion = validarDireccion(req.body);
  if (validacion.error) return res.status(400).json({ error: validacion.error });
  const d = validacion.value;
  let conn;
  let transaccionIniciada = false;
  try {
    conn = await pool.getConnection();
    await conn.beginTransaction();
    transaccionIniciada = true;
    const [existentes] = await conn.query(
      'SELECT id FROM direcciones WHERE id = ? FOR UPDATE', [id]);
    if (existentes.length === 0) {
      await conn.rollback();
      transaccionIniciada = false;
      return res.status(404).json({ error: 'Dirección no encontrada' });
    }
    if (d.esPrincipal)
      await conn.query(
        'UPDATE direcciones SET es_principal = 0 WHERE usuario_id = ? AND id <> ?',
        [d.usuarioId, id]);
    await conn.query(
      `UPDATE direcciones
       SET usuario_id = ?, zona_id = ?, alias = ?, direccion = ?, colonia = ?,
           referencias = ?, latitud = ?, longitud = ?, es_principal = ?
       WHERE id = ?`,
      [d.usuarioId, d.zonaId, d.alias, d.direccion, d.colonia, d.referencias,
        d.latitud, d.longitud, d.esPrincipal ? 1 : 0, id]);
    await conn.commit();
    transaccionIniciada = false;
    res.json({ id, mensaje: 'Dirección actualizada' });
  } catch (error) {
    if (conn && transaccionIniciada) await conn.rollback();
    responderError(res, error);
  } finally {
    if (conn) conn.release();
  }
});

router.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1)
    return res.status(400).json({ error: 'Id de dirección inválido' });
  try {
    const [result] = await pool.query('DELETE FROM direcciones WHERE id = ?', [id]);
    if (result.affectedRows === 0)
      return res.status(404).json({ error: 'Dirección no encontrada' });
    res.json({ mensaje: 'Dirección eliminada' });
  } catch (error) {
    responderError(res, error);
  }
});

module.exports = router;
