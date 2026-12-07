module.exports = (req, res, next) => {
  if (!['admin', 'empleado'].includes(req.user?.rol))
    return res.status(403).json({ error: 'Acceso solo para empleados y administradores' });
  next();
};