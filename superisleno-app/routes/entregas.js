const router = require('express').Router();
const pool = require('../db');
const auth = require('../middleware/auth');
const admin = require('../middleware/admin');

const ESTADOS = ['recibido', 'en proceso', 'en camino', 'entregado', 'cancelado'];
router.use(auth, admin);

function validarEntrega(body = {}) {
  const pedidoId = Number(body.pedido_id);
  const estado = body.estado || 'recibido';
  if (!Number.isInteger(pedidoId) || pedidoId < 1)
    return { error: 'Selecciona un pedido válido' };
  if (!ESTADOS.includes(estado))
    return { error: 'El estado de entrega no es válido' };

  function parsearFecha(valor, etiqueta) {
    if (valor == null || valor === '') return { value: null };
    if (typeof valor !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(valor) ||
        Number.isNaN(Date.parse(valor))) {
      return { error: `La fecha de ${etiqueta} no es válida` };
    }
    return { value: valor.replace('T', ' ').length === 16
      ? `${valor.replace('T', ' ')}:00`
      : valor.replace('T', ' ') };
  }

  const salida = parsearFecha(body.hora_salida, 'salida');
  if (salida.error) return salida;
  const entrega = parsearFecha(body.hora_entrega, 'entrega');
  if (entrega.error) return entrega;
  let horaSalida = salida.value;
  let horaEntrega = entrega.value;
  const fechaActual = new Date();
  const dos = (valor) => String(valor).padStart(2, '0');
  const ahora = `${fechaActual.getFullYear()}-${dos(fechaActual.getMonth() + 1)}-${dos(fechaActual.getDate())} ${dos(fechaActual.getHours())}:${dos(fechaActual.getMinutes())}:${dos(fechaActual.getSeconds())}`;
  if (estado === 'en camino' && !horaSalida) horaSalida = ahora;
  if (estado === 'entregado') {
    if (!horaSalida) horaSalida = ahora;
    if (!horaEntrega) horaEntrega = ahora;
  }
  if (horaSalida && horaEntrega && horaEntrega < horaSalida)
    return { error: 'La hora de entrega no puede ser anterior a la hora de salida' };

  return { value: { pedidoId, estado, horaSalida, horaEntrega } };
}

function responderError(res, error) {
  if (error.code === 'ER_DUP_ENTRY')
    return res.status(409).json({ error: 'Ese pedido ya tiene una entrega registrada' });
  if (error.code === 'ER_NO_REFERENCED_ROW_2')
    return res.status(400).json({ error: 'El pedido seleccionado no existe' });
  console.error(error);
  return res.status(500).json({ error: 'Error al procesar la entrega' });
}

router.get('/opciones', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT p.id, p.estado, u.nombre, u.apellido,
              CASE WHEN e.id IS NULL THEN 0 ELSE 1 END AS tiene_entrega
       FROM pedidos p
       JOIN usuarios u ON u.id = p.usuario_id
       LEFT JOIN entregas e ON e.pedido_id = p.id
       ORDER BY p.id DESC`);
    res.json(rows);
  } catch (error) {
    responderError(res, error);
  }
});

router.get('/admin', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT e.id, e.pedido_id, e.hora_salida, e.hora_entrega, e.estado,
              u.nombre AS usuario_nombre, u.apellido AS usuario_apellido
       FROM entregas e
       JOIN pedidos p ON p.id = e.pedido_id
       JOIN usuarios u ON u.id = p.usuario_id
       ORDER BY e.id DESC`);
    res.json(rows);
  } catch (error) {
    responderError(res, error);
  }
});

router.post('/', async (req, res) => {
  const validacion = validarEntrega(req.body);
  if (validacion.error) return res.status(400).json({ error: validacion.error });
  const entrega = validacion.value;
  try {
    const [result] = await pool.query(
      `INSERT INTO entregas (pedido_id, hora_salida, hora_entrega, estado)
       VALUES (?, ?, ?, ?)`,
      [entrega.pedidoId, entrega.horaSalida, entrega.horaEntrega, entrega.estado]);
    res.status(201).json({ id: result.insertId, mensaje: 'Entrega creada' });
  } catch (error) {
    responderError(res, error);
  }
});

router.put('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1)
    return res.status(400).json({ error: 'Id de entrega inválido' });
  const validacion = validarEntrega(req.body);
  if (validacion.error) return res.status(400).json({ error: validacion.error });
  const entrega = validacion.value;
  try {
    const [result] = await pool.query(
      `UPDATE entregas SET pedido_id = ?, hora_salida = ?, hora_entrega = ?, estado = ?
       WHERE id = ?`,
      [entrega.pedidoId, entrega.horaSalida, entrega.horaEntrega, entrega.estado, id]);
    if (result.affectedRows === 0) {
      const [rows] = await pool.query('SELECT id FROM entregas WHERE id = ?', [id]);
      if (rows.length === 0) return res.status(404).json({ error: 'Entrega no encontrada' });
    }
    res.json({ id, mensaje: 'Entrega actualizada' });
  } catch (error) {
    responderError(res, error);
  }
});

module.exports = router;
