// routes/checkout.js
// Rutas del cliente para finalizar su compra:
//   GET  /api/checkout/opciones      zonas, métodos de pago y bancos activos
//   GET  /api/checkout/direcciones   direcciones guardadas del cliente
//   POST /api/checkout/direcciones   registrar una dirección nueva
//   POST /api/checkout/pedido        crea pedido + detalle + pago (y la dirección, si es nueva)
//
// Se usa el prefijo /api/checkout para no chocar con las rutas de administración
// (/api/direcciones, /api/pedidos, /api/pagos...) que ya tengas.

const router = require('express').Router();
const pool = require('../db');
const auth = require('../middleware/auth');
const notificarPedido = require('../services/notificar-pedido');

router.use(auth);   // todas las rutas exigen sesión iniciada

// ---------- Utilidades ----------
class ErrorNegocio extends Error {
  constructor(mensaje, estado = 400) {
    super(mensaje);
    this.estado = estado;
  }
}

const texto = (v) => (typeof v === 'string' ? v.trim() : '');
const sinTildes = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const dinero = (centavos) => `L ${(centavos / 100).toFixed(2)}`;

// Métodos que obligan a indicar banco y número de referencia (por nombre, sin tildes).
// La tabla metodo_pago no tiene una columna para esto, por eso se define aquí.
const METODOS_CON_REFERENCIA = ['transferencia', 'deposito bancario'];
const requiereReferencia = (nombre) => METODOS_CON_REFERENCIA.includes(sinTildes(nombre));

async function conTransaccion(fn) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const resultado = await fn(conn);
    await conn.commit();
    return resultado;
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}

function responderError(res, e, mensajeGenerico) {
  if (e instanceof ErrorNegocio) return res.status(e.estado).json({ error: e.message });
  console.error(e);
  return res.status(500).json({ error: mensajeGenerico });
}

//Direcciones
function validarDireccion(b) {
  const zonaId = Number(b.zona_id);
  const alias = texto(b.alias) || 'Casa';
  const direccion = texto(b.direccion);
  const colonia = texto(b.colonia);
  const referencias = texto(b.referencias);

  if (!Number.isInteger(zonaId) || zonaId < 1) throw new ErrorNegocio('Selecciona tu zona de entrega');
  if (alias.length > 30) throw new ErrorNegocio('El nombre de la dirección no puede exceder 30 caracteres');
  if (!direccion || direccion.length > 255) throw new ErrorNegocio('Escribe tu dirección (máximo 255 caracteres)');
  if (!colonia || colonia.length > 80) throw new ErrorNegocio('Escribe tu barrio o colonia (máximo 80 caracteres)');
  if (referencias.length > 1000) throw new ErrorNegocio('Las referencias son demasiado largas');

  return {
    zonaId, alias, direccion, colonia,
    referencias: referencias || null,
    esPrincipal: b.es_principal === true || b.es_principal === 1 || b.es_principal === '1'
  };
}

// Inserta la dirección usando la conexión (y transacción) recibida
async function crearDireccion(conn, usuarioId, d) {
  const [[zona]] = await conn.query('SELECT id, activa FROM zonas_entrega WHERE id = ?', [d.zonaId]);
  if (!zona || !zona.activa) throw new ErrorNegocio('La zona seleccionada no está disponible');

  const [[{ total }]] = await conn.query(
    'SELECT COUNT(*) AS total FROM direcciones WHERE usuario_id = ?', [usuarioId]);
  if (total >= 10) throw new ErrorNegocio('Alcanzaste el máximo de 10 direcciones guardadas');

  const principal = d.esPrincipal || total === 0;     // la primera dirección es la principal
  if (principal) await conn.query('UPDATE direcciones SET es_principal = 0 WHERE usuario_id = ?', [usuarioId]);

  const [r] = await conn.query(
    `INSERT INTO direcciones (usuario_id, zona_id, alias, direccion, colonia, referencias, es_principal)
     VALUES (?,?,?,?,?,?,?)`,
    [usuarioId, d.zonaId, d.alias, d.direccion, d.colonia, d.referencias, principal ? 1 : 0]);
  return r.insertId;
}

// ---------- GET /opciones ----------
router.get('/opciones', async (req, res) => {
  try {
    const [zonas] = await pool.query(
      `SELECT id, nombre, costo_envio, pedido_minimo
       FROM zonas_entrega WHERE activa = 1 ORDER BY costo_envio, nombre`);
    const [metodos] = await pool.query('SELECT id, nombre FROM metodo_pago WHERE activo = 1 ORDER BY id');
    const [bancos] = await pool.query('SELECT id, nombre FROM banco WHERE activo = 1 ORDER BY nombre');
    res.json({
      zonas,
      metodos_pago: metodos.map((m) => ({ ...m, requiere_referencia: requiereReferencia(m.nombre) })),
      bancos
    });
  } catch (e) {
    responderError(res, e, 'Error al cargar las opciones de pago');
  }
});

// ---------- GET /direcciones ----------
router.get('/direcciones', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT d.id, d.alias, d.direccion, d.colonia, d.referencias, d.es_principal,
              d.zona_id, z.nombre AS zona_nombre, z.costo_envio, z.pedido_minimo,
              z.activa AS zona_activa
       FROM direcciones d
       JOIN zonas_entrega z ON z.id = d.zona_id
       WHERE d.usuario_id = ?
       ORDER BY d.es_principal DESC, d.id DESC`, [req.user.id]);
    res.json(rows);
  } catch (e) {
    responderError(res, e, 'Error al consultar tus direcciones');
  }
});

// ---------- POST /direcciones ----------
// body: { zona_id, alias, colonia, direccion, referencias, es_principal }
router.post('/direcciones', async (req, res) => {
  try {
    const datos = validarDireccion(req.body || {});
    const id = await conTransaccion((conn) => crearDireccion(conn, req.user.id, datos));
    res.status(201).json({ id });
  } catch (e) {
    responderError(res, e, 'No se pudo guardar la dirección');
  }
});

// ---------- POST /pedido ----------
// body: {
//   direccion_id  (dirección guardada)  ó  direccion: { zona_id, alias, colonia, direccion, referencias, es_principal },
//   metodo_id, banco_id?, referencia?, sustitucion?, notas?,
//   items: [{ producto_id, cantidad }]
// }
function normalizarItems(items) {
  if (!Array.isArray(items) || items.length === 0) throw new ErrorNegocio('Tu carrito está vacío');
  if (items.length > 100) throw new ErrorNegocio('El carrito tiene demasiados productos');

  const acumulado = new Map();   // si un producto llega repetido, se suman las cantidades
  for (const it of items) {
    const id = Number(it && it.producto_id);
    const cantidad = Number(it && it.cantidad);
    if (!Number.isInteger(id) || id < 1) throw new ErrorNegocio('Hay un producto inválido en el carrito');
    if (!Number.isFinite(cantidad) || cantidad <= 0 || cantidad > 1000)
      throw new ErrorNegocio('Hay una cantidad inválida en el carrito');
    const milesimas = Math.round(cantidad * 1000);
    if (milesimas < 1 || Math.abs(milesimas - cantidad * 1000) > 1e-6)
      throw new ErrorNegocio('Las cantidades permiten hasta 3 decimales');
    acumulado.set(id, (acumulado.get(id) || 0) + milesimas);
  }
  return [...acumulado].map(([id, milesimas]) => ({ id, milesimas }));
}

async function crearPedido(conn, usuarioId, body) {
  const lineas = normalizarItems(body.items);

  // 1) Método de pago (y banco + referencia cuando corresponde)
  const metodoId = Number(body.metodo_id);
  if (!Number.isInteger(metodoId) || metodoId < 1) throw new ErrorNegocio('Selecciona un método de pago');
  const [[metodo]] = await conn.query('SELECT id, nombre FROM metodo_pago WHERE id = ? AND activo = 1', [metodoId]);
  if (!metodo) throw new ErrorNegocio('El método de pago seleccionado no está disponible');

  let bancoId = null;
  let referencia = null;
  if (requiereReferencia(metodo.nombre)) {
    bancoId = Number(body.banco_id);
    referencia = texto(body.referencia);
    if (!Number.isInteger(bancoId) || bancoId < 1) throw new ErrorNegocio('Selecciona el banco que usaste para pagar');
    const [[banco]] = await conn.query('SELECT id FROM banco WHERE id = ? AND activo = 1', [bancoId]);
    if (!banco) throw new ErrorNegocio('El banco seleccionado no está disponible');
    if (referencia.length < 3 || referencia.length > 100)
      throw new ErrorNegocio('Escribe el número de referencia de tu pago (entre 3 y 100 caracteres)');
  }

  const sustitucion = body.sustitucion === 'omitir' ? 'omitir' : 'sustituir';
  const notas = texto(body.notas);
  if (notas.length > 500) throw new ErrorNegocio('Las notas no pueden exceder 500 caracteres');

  // 2) Dirección: una guardada, o una nueva que se registra en esta misma transacción
  let direccionId;
  if (body.direccion_id !== undefined && body.direccion_id !== null && body.direccion_id !== '') {
    direccionId = Number(body.direccion_id);
    if (!Number.isInteger(direccionId) || direccionId < 1) throw new ErrorNegocio('Dirección inválida');
  } else if (body.direccion && typeof body.direccion === 'object') {
    direccionId = await crearDireccion(conn, usuarioId, validarDireccion(body.direccion));
  } else {
    throw new ErrorNegocio('Elige o registra una dirección de entrega');
  }

  const [[dir]] = await conn.query(
    `SELECT d.id, z.nombre AS zona, z.costo_envio, z.pedido_minimo, z.activa
     FROM direcciones d
     JOIN zonas_entrega z ON z.id = d.zona_id
     WHERE d.id = ? AND d.usuario_id = ?`, [direccionId, usuarioId]);
  if (!dir) throw new ErrorNegocio('La dirección seleccionada no existe', 404);
  if (!dir.activa) throw new ErrorNegocio('Tu zona de entrega ya no tiene cobertura. Elige otra dirección');

  // 3) Productos: se bloquean las filas (FOR UPDATE) para que dos compras
  //    simultáneas no vendan el mismo stock. ORDER BY id evita bloqueos cruzados.
  const [productos] = await conn.query(
    `SELECT id, nombre, precio, stock, unidad_medida, activo
     FROM productos WHERE id IN (?) ORDER BY id FOR UPDATE`, [lineas.map((l) => l.id)]);
  const porId = new Map(productos.map((p) => [p.id, p]));

  // Los importes se calculan en enteros (centavos × milésimas) para evitar errores de decimales
  let sumaMicro = 0;
  for (const l of lineas) {
    const p = porId.get(l.id);
    if (!p || !p.activo) throw new ErrorNegocio('Uno de los productos de tu carrito ya no está disponible', 409);
    if (['unidad', 'litro'].includes(p.unidad_medida) && l.milesimas % 1000 !== 0)
      throw new ErrorNegocio(`"${p.nombre}" solo se vende por unidades completas`);
    if (l.milesimas > Math.round(Number(p.stock) * 1000))
      throw new ErrorNegocio(`Stock insuficiente de "${p.nombre}". Disponible: ${Number(p.stock)}`, 409);
    sumaMicro += Math.round(Number(p.precio) * 100) * l.milesimas;
  }
  const subtotal = Math.round(sumaMicro / 1000);               // centavos
  const envio = Math.round(Number(dir.costo_envio) * 100);
  const minimo = Math.round(Number(dir.pedido_minimo) * 100);
  if (subtotal < minimo)
    throw new ErrorNegocio(`El pedido mínimo para la zona ${dir.zona} es ${dinero(minimo)}`);
  const total = subtotal + envio;

  // 4) Pedido
  const [ped] = await conn.query(
    `INSERT INTO pedidos (usuario_id, direccion_id, estado, costo_envio, descuento, fecha_pedido, notas)
     VALUES (?, ?, 'pendiente', ?, 0, NOW(), ?)`,
    [usuarioId, direccionId, Number(dir.costo_envio), notas || null]);
  const pedidoId = ped.insertId;

  // 5) Detalle (con el precio vigente en este momento) y descuento de stock
  const filas = lineas.map((l) => {
    const p = porId.get(l.id);
    return [pedidoId, p.id, l.milesimas / 1000, Number(p.precio), sustitucion];
  });
  await conn.query(
    'INSERT INTO pedidos_detalles (pedido_id, producto_id, cantidad, precio_unitario, sustitucion) VALUES ?', [filas]);

  for (const l of lineas) {
    const cantidad = l.milesimas / 1000;
    const [r] = await conn.query(
      'UPDATE productos SET stock = stock - ? WHERE id = ? AND stock >= ?', [cantidad, l.id, cantidad]);
    if (r.affectedRows === 0) throw new ErrorNegocio('El stock cambió mientras comprabas. Intenta de nuevo', 409);
  }

  // 6) Pago (queda pendiente hasta que el administrador lo confirme)
  await conn.query(
    `INSERT INTO pagos (pedido_id, metodo_id, banco_id, monto, estado, referencia_transaccion, fecha)
     VALUES (?, ?, ?, ?, 'pendiente', ?, NOW())`,
    [pedidoId, metodo.id, bancoId, total / 100, referencia]);

  return {
    pedido_id: pedidoId,
    subtotal: subtotal / 100,
    costo_envio: envio / 100,
    total: total / 100,
    metodo: metodo.nombre,
    requiere_referencia: requiereReferencia(metodo.nombre),
    zona: dir.zona,
    estado: 'pendiente',
    estado_pago: 'pendiente',
    productos: lineas.map((linea) => {
      const producto = porId.get(linea.id);
      return {
        nombre: producto.nombre,
        cantidad: linea.milesimas / 1000,
        precio: Number(producto.precio)
      };
    })
  };
}

router.post('/pedido', async (req, res) => {
  try {
    const resultado = await conTransaccion((conn) => crearPedido(conn, req.user.id, req.body || {}));
    const { productos, ...confirmacion } = resultado;
    let notificacionEmail = false;
    try {
      const [[cliente]] = await pool.query(
        'SELECT correo FROM usuarios WHERE id = ? AND activo = 1',
        [req.user.id]);
      if (!cliente?.correo) throw new Error('No se encontró el correo del cliente');
      await notificarPedido({ ...confirmacion, usuario_id: req.user.id, productos }, cliente.correo);
      notificacionEmail = true;
    } catch (error) {
      console.error(`El pedido ${confirmacion.pedido_id} se creó, pero no se pudo enviar su notificación por correo.`, error);
    }
    res.status(201).json({ ...confirmacion, notificacion_email: notificacionEmail });
  } catch (e) {
    responderError(res, e, 'No se pudo crear el pedido');
  }
});

module.exports = router;