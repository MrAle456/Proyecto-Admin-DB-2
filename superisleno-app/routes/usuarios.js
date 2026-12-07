const router = require('express').Router();
const pool = require('../db');
const bcrypt = require('bcryptjs');        // para encriptar contraseñas
const ROLES = ['cliente', 'admin', 'empleado'];        // roles válidos
const auth = require('../middleware/auth');
const admin = require('../middleware/admin');

router.use(auth, admin);   // todas las rutas requieren autenticación

console.log(typeof auth, typeof admin);   // ambos deben decir "function"

router.get('/' ,async (req, res) => {

    try{
        const [rows] = await pool.query(
            'SELECT id, nombre, apellido, correo, telefono, rol, activo, fecha_registro FROM usuarios');
        res.json(rows);
    }catch(err){
        console.error(err);
        res.status(500).json({message: 'Error al obtener los usuarios'});
    }
});

/*con los permisoss de administrador */
router.get('/admin', auth, admin, async (req, res) => {
    try{
        const [rows] = await pool.query(
            'SELECT id, nombre, apellido, correo, telefono, rol, activo, fecha_registro FROM superisleno.usuarios WHERE activo = 1');
        res.json(rows);
    }
    catch(err){
        console.error(err);
        res.status(500).json({message: 'Error al obtener los usuarios activos'});
    }
});

router.post('/', async (req, res) => {
  try {
    const { nombre, apellido, correo, telefono, password } = req.body;
    if (req.user.rol !== 'admin' && req.body.rol !== 'cliente')
      return res.status(403).json({ error: 'Solo un administrador puede asignar roles de empleado o administrador' });
    const rol = ROLES.includes(req.body.rol) ? req.body.rol : 'cliente';

    if (!nombre || !apellido || !correo || !password)
      return res.status(400).json({ error: 'Nombre, apellido, correo y contraseña son obligatorios' });
    if (password.length < 6)
      return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres' });

    const hash = await bcrypt.hash(password, 10);
    const [r] = await pool.query(
      `INSERT INTO usuarios (nombre, apellido, correo, telefono, contrasena, rol)
       VALUES (?,?,?,?,?,?)`,
      [nombre.trim(), apellido.trim(), correo.trim().toLowerCase(), telefono || null, hash, rol]);

    res.status(201).json({ id: r.insertId });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY')
      return res.status(409).json({ error: 'Ese correo ya está registrado' });
    console.error(e);
    res.status(500).json({ error: 'Error al crear el usuario'+e.message });
  }
});

// PUT /api/usuarios/:id  -> editar datos (la contraseña es opcional)
router.put('/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { nombre, apellido, correo, telefono, password, rol } = req.body;

    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Id inválido' });
    if (!nombre || !apellido || !correo)
      return res.status(400).json({ error: 'Nombre, apellido y correo son obligatorios' });
    if (!ROLES.includes(rol)) return res.status(400).json({ error: 'Rol inválido' });
    if (req.user.rol !== 'admin') {
      const [[usuarioActual]] = await pool.query('SELECT rol FROM usuarios WHERE id = ?', [id]);
      if (!usuarioActual) return res.status(404).json({ error: 'Usuario no encontrado' });
      if (usuarioActual.rol !== 'cliente' && id !== req.user.id)
        return res.status(403).json({ error: 'Solo un administrador puede modificar cuentas de empleados o administradores' });
      if (usuarioActual.rol !== rol)
        return res.status(403).json({ error: 'Solo un administrador puede cambiar roles' });
    }
    if (id === req.user.id && rol !== req.user.rol)
      return res.status(400).json({ error: 'No puedes cambiar tu propio rol' });

    const campos = ['nombre = ?', 'apellido = ?', 'correo = ?', 'telefono = ?', 'rol = ?'];
    const params = [nombre.trim(), apellido.trim(), correo.trim().toLowerCase(), telefono || null, rol];

    if (password) {
      if (password.length < 6)
        return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres' });
      campos.push('contrasena = ?');
      params.push(await bcrypt.hash(password, 10));
    }

    params.push(id);
    const [r] = await pool.query(`UPDATE usuarios SET ${campos.join(', ')} WHERE id = ?`, params);
    if (r.affectedRows === 0) return res.status(404).json({ error: 'Usuario no encontrado' });
    res.json({ mensaje: 'Usuario actualizado' });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY')
      return res.status(409).json({ error: 'Ese correo ya pertenece a otro usuario' });
    console.error(e);
    res.status(500).json({ error: 'Error al actualizar el usuario' });
  }
});

// PATCH /api/usuarios/:id/estado  -> activar o desactivar
router.patch('/:id/estado', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const activo = req.body.activo ? 1 : 0;

    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Id inválido' });
    if (id === req.user.id && !activo)
      return res.status(400).json({ error: 'No puedes desactivar tu propia cuenta' });
    if (req.user.rol !== 'admin') {
      const [[usuarioActual]] = await pool.query('SELECT rol FROM usuarios WHERE id = ?', [id]);
      if (!usuarioActual) return res.status(404).json({ error: 'Usuario no encontrado' });
      if (usuarioActual.rol !== 'cliente')
        return res.status(403).json({ error: 'Solo un administrador puede modificar cuentas de empleados o administradores' });
    }

    const [r] = await pool.query('UPDATE usuarios SET activo = ? WHERE id = ?', [activo, id]);
    if (r.affectedRows === 0) return res.status(404).json({ error: 'Usuario no encontrado' });
    res.json({ mensaje: activo ? 'Usuario activado' : 'Usuario desactivado' });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Error al cambiar el estado' });
  }
});

// DELETE /api/usuarios/:id  -> desactiva (borrado lógico, conserva el historial)
router.delete('/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Id inválido' });
    if (id === req.user.id)
      return res.status(400).json({ error: 'No puedes eliminar tu propia cuenta' });
    if (req.user.rol !== 'admin') {
      const [[usuarioActual]] = await pool.query('SELECT rol FROM usuarios WHERE id = ?', [id]);
      if (!usuarioActual) return res.status(404).json({ error: 'Usuario no encontrado' });
      if (usuarioActual.rol !== 'cliente')
        return res.status(403).json({ error: 'Solo un administrador puede modificar cuentas de empleados o administradores' });
    }

    const [r] = await pool.query('UPDATE usuarios SET activo = 0 WHERE id = ?', [id]);
    if (r.affectedRows === 0) return res.status(404).json({ error: 'Usuario no encontrado' });
    res.json({ mensaje: 'Usuario desactivado' });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Error al eliminar el usuario' });
  }
});
module.exports = router;