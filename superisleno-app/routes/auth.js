const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../db');

router.post('/registro', async (req, res) => {
  try {
    const nombre = typeof req.body.nombre === 'string' ? req.body.nombre.trim() : '';
    const apellido = typeof req.body.apellido === 'string' ? req.body.apellido.trim() : '';
    const correo = typeof req.body.correo === 'string' ? req.body.correo.trim().toLowerCase() : '';
    const telefono = typeof req.body.telefono === 'string' ? req.body.telefono.trim() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (!nombre || !apellido || !correo || !telefono || !password)
      return res.status(400).json({ error: 'Completa todos los campos obligatorios' });
    if (nombre.length > 50 || apellido.length > 50 || correo.length > 100 || telefono.length > 20)
      return res.status(400).json({ error: 'Uno o más campos exceden el largo permitido' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo))
      return res.status(400).json({ error: 'Ingresa un correo electrónico válido' });
    if (password.length < 6)
      return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres' });

    const hash = await bcrypt.hash(password, 10);
    const [r] = await pool.query(
      `INSERT INTO usuarios (nombre, apellido, correo, telefono, contrasena, rol, activo, fecha_registro)
       VALUES (?, ?, ?, ?, ?, 'cliente', 1, NOW())`,
      [nombre, apellido, correo, telefono, hash]);
    const token = jwt.sign(
      { id: r.insertId, rol: 'cliente' },
      process.env.JWT_SECRET,
      { expiresIn: '8h' }
    );
    res.status(201).json({ id: r.insertId, token, nombre, rol: 'cliente' });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY')
      return res.status(409).json({ error: 'Ese correo ya está registrado' });
    console.error(e);
    res.status(500).json({ error: 'Error al registrar' });
  }
});

router.post('/login', async (req, res) => {
  const { correo, password } = req.body;
  const [[u]] = await pool.query(
    'SELECT id, nombre, rol, contrasena FROM usuarios WHERE correo = ? AND activo = 1',
    [correo]);
  if (!u || !(await bcrypt.compare(password, u.contrasena)))
    return res.status(401).json({ error: 'Correo o contraseña incorrectos' });

  const token = jwt.sign({ id: u.id, rol: u.rol }, process.env.JWT_SECRET, { expiresIn: '8h' });
  res.json({ token, nombre: u.nombre, rol: u.rol });
});

module.exports = router;