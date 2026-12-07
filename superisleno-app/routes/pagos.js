const router = require('express').Router();
const pool = require('../db');
const auth = require('../middleware/auth');
const admin = require('../middleware/admin');

const ESTADOS = ['pendiente', 'completo', 'fallido'];
router.use(auth, admin);

function validarPago(body = {}) {
  const pedidoId = Number(body.pedido_id);
  const bancoId = body.banco_id == null || body.banco_id === '' ? null : Number(body.banco_id);
  const metodoId = Number(body.metodo_id);
  const monto = body.monto === '' || body.monto == null ? NaN : Number(body.monto);
  const referencia = typeof body.referencia_transaccion === 'string'
    ? body.referencia_transaccion.trim()
    : '';
  const estado = body.estado;

  if (!Number.isInteger(pedidoId) || pedidoId < 1)
    return { error: 'Selecciona un pedido válido' };
  if (bancoId !== null && (!Number.isInteger(bancoId) || bancoId < 1))
    return { error: 'Selecciona un banco válido' };
  if (!Number.isInteger(metodoId) || metodoId < 1)
    return { error: 'Selecciona un método de pago válido' };
  if (!Number.isFinite(monto) || monto <= 0 || monto > 99999999.99)
    return { error: 'El monto debe ser mayor que cero y válido' };
  if (Number(monto.toFixed(2)) !== monto)
    return { error: 'El monto permite hasta 2 decimales' };
  if (!ESTADOS.includes(estado))
    return { error: 'El estado del pago no es válido' };
  if (referencia.length > 100)
    return { error: 'La referencia no puede exceder 100 caracteres' };

  return { value: { pedidoId, bancoId, metodoId, monto, referencia: referencia || null, estado } };
}

function responderError(res, error) {
  if (error.code === 'ER_NO_REFERENCED_ROW_2')
    return res.status(400).json({ error: 'El pedido, banco o método de pago seleccionado no existe' });
  console.error(error);
  return res.status(500).json({ error: 'Error al procesar el pago' });
}

router.get('/opciones', async (req, res) => {
  try {
    const [pedidos] = await pool.query(
      `SELECT p.id, p.estado, u.nombre, u.apellido
       FROM pedidos p
       JOIN usuarios u ON u.id = p.usuario_id
       ORDER BY p.id DESC`);
    const [bancos] = await pool.query(
      'SELECT id, nombre, activo FROM banco ORDER BY nombre');
    const [metodos] = await pool.query(
      'SELECT id, nombre, activo FROM metodo_pago ORDER BY nombre');
    res.json({ pedidos, bancos, metodos });
  } catch (error) {
    responderError(res, error);
  }
});

router.get('/admin', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT pa.id, pa.pedido_id, pa.banco_id, pa.metodo_id, pa.monto,
              pa.estado, pa.referencia_transaccion, pa.fecha,
              b.nombre AS banco_nombre, m.nombre AS metodo_nombre,
              u.nombre AS usuario_nombre, u.apellido AS usuario_apellido
       FROM pagos pa
       JOIN pedidos p ON p.id = pa.pedido_id
       JOIN usuarios u ON u.id = p.usuario_id
       LEFT JOIN banco b ON b.id = pa.banco_id
       JOIN metodo_pago m ON m.id = pa.metodo_id
       ORDER BY pa.fecha DESC, pa.id DESC`);
    res.json(rows);
  } catch (error) {
    responderError(res, error);
  }
});

router.post('/', async (req, res) => {
  const validacion = validarPago(req.body);
  if (validacion.error) return res.status(400).json({ error: validacion.error });
  const pago = validacion.value;
  try {
    const [result] = await pool.query(
      `INSERT INTO pagos
         (pedido_id, banco_id, metodo_id, monto, estado, referencia_transaccion, fecha)
       VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
      [pago.pedidoId, pago.bancoId, pago.metodoId, pago.monto, pago.estado, pago.referencia]);
    res.status(201).json({ id: result.insertId, mensaje: 'Pago creado' });
  } catch (error) {
    responderError(res, error);
  }
});

router.put('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1)
    return res.status(400).json({ error: 'Id de pago inválido' });
  const validacion = validarPago(req.body);
  if (validacion.error) return res.status(400).json({ error: validacion.error });
  const pago = validacion.value;
  try {
    const [result] = await pool.query(
      `UPDATE pagos
       SET pedido_id = ?, banco_id = ?, metodo_id = ?, monto = ?, estado = ?,
           referencia_transaccion = ?
       WHERE id = ?`,
      [pago.pedidoId, pago.bancoId, pago.metodoId, pago.monto, pago.estado, pago.referencia, id]);
    if (result.affectedRows === 0) {
      const [rows] = await pool.query('SELECT id FROM pagos WHERE id = ?', [id]);
      if (rows.length === 0) return res.status(404).json({ error: 'Pago no encontrado' });
    }
    res.json({ id, mensaje: 'Pago actualizado' });
  } catch (error) {
    responderError(res, error);
  }
});

module.exports = router;
