const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') })

const required = ['MONGODB_URI', 'JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET', 'ROLL_HASH_PEPPER', 'ROLL_FINGERPRINT_SECRET', 'ANONYMOUS_CREDENTIAL_SECRET', 'ANONYMOUS_REPORTER_SECRET', 'IP_HASH_SECRET', 'DUPLICATE_FINGERPRINT_SECRET', 'DATA_ENCRYPTION_KEY', 'CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET']

function validateEnv(names = required) {
  const missing = names.filter((name) => !process.env[name])
  if (missing.length) throw new Error(`Missing required environment variables: ${missing.join(', ')}`)
  const raw = process.env.DATA_ENCRYPTION_KEY
  if (names.includes('DATA_ENCRYPTION_KEY') && raw) {
    let key
    try { key = Buffer.from(raw, 'base64') } catch { key = Buffer.alloc(0) }
    if (key.length !== 32) throw new Error('DATA_ENCRYPTION_KEY must be base64 that decodes to exactly 32 bytes')
  }
}

module.exports = { env: process.env, validateEnv, required }
