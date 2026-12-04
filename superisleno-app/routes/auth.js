const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../db');

router.post('/registro', async (req, res) => {
  try {
    const { nombre, apellido, correo, telefono, password } = req.body;
    const hash = await bcrypt.hash(password, 10);
    const [r] = await pool.query(
      `INSERT INTO usuarios (nombre, apellido, correo, telefono, contrasena)
       VALUES (?,?,?,?,?)`, [nombre, apellido, correo, telefono, hash]);
    res.status(201).json({ id: r.insertId });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY')
      return res.status(409).json({ error: 'Ese correo ya está registrado' });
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