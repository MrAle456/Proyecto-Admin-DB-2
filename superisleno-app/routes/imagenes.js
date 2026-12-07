// routes/imagenes.js
const router = require('express').Router();
const multer = require('multer');
const crypto = require('crypto');
const { PutObjectCommand } = require('@aws-sdk/client-s3');
const r2 = require('../r2');
const auth = require('../middleware/auth');
const admin = require('../middleware/admin');

const MAX_BYTES = 3 * 1024 * 1024;                       // 3 MB
const EXTENSIONES = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

// La imagen se queda en memoria (no se escribe en el disco del servidor)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_BYTES, files: 1 },
  fileFilter: (req, file, cb) =>
    EXTENSIONES[file.mimetype] ? cb(null, true) : cb(new Error('FORMATO'))
});

// El tipo que declara el navegador se puede falsificar: se comprueban los primeros bytes
function esImagenReal(buf, mimetype) {
  if (mimetype === 'image/jpeg') return buf[0] === 0xFF && buf[1] === 0xD8 && buf[2] === 0xFF;
  if (mimetype === 'image/png')  return buf.slice(0, 4).equals(Buffer.from([0x89, 0x50, 0x4E, 0x47]));
  if (mimetype === 'image/webp') return buf.slice(0, 4).toString() === 'RIFF' &&
                                        buf.slice(8, 12).toString() === 'WEBP';
  return false;
}

// POST /api/imagenes   (multipart/form-data, campo "imagen")  -> { url }
router.post('/', auth, admin, (req, res) => {
  upload.single('imagen')(req, res, async (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE')
        return res.status(400).json({ error: 'La imagen supera los 3 MB' });
      if (err.message === 'FORMATO')
        return res.status(400).json({ error: 'Formato no permitido. Usa JPG, PNG o WEBP' });
      return res.status(400).json({ error: 'No se pudo leer el archivo' });
    }
    if (!req.file)
      return res.status(400).json({ error: 'No se recibió ninguna imagen (campo "imagen")' });
    if (!esImagenReal(req.file.buffer, req.file.mimetype))
      return res.status(400).json({ error: 'El archivo no es una imagen válida' });

    try {
      // Nombre aleatorio: evita choques y no se usa el nombre que mandó el usuario
      const key = `productos/${crypto.randomUUID()}${EXTENSIONES[req.file.mimetype]}`;

      await r2.send(new PutObjectCommand({
        Bucket: process.env.R2_BUCKET,
        Key: key,
        Body: req.file.buffer,
        ContentType: req.file.mimetype,
        CacheControl: 'public, max-age=31536000, immutable'
      }));

      const base = process.env.R2_PUBLIC_URL.replace(/\/+$/, '');
      res.status(201).json({ url: `${base}/${key}` });
    } catch (e) {
      console.error('Error al subir a R2:', e);
      res.status(500).json({ error: 'No se pudo guardar la imagen' });
    }
  });
});

module.exports = router;