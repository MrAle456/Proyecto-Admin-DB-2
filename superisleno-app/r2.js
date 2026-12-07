require('dotenv').config();
const { S3Client } = require('@aws-sdk/client-s3');

module.exports = new S3Client({
  region: 'auto',                                   // R2 lo exige pero no lo usa
  endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY
  },
  // Evita que versiones nuevas del SDK agreguen checksums opcionales a cada petición
  requestChecksumCalculation: 'WHEN_REQUIRED'
});