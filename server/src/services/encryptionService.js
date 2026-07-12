const crypto = require('crypto')

function encryptionKey() {
  const key = Buffer.from(process.env.DATA_ENCRYPTION_KEY || '', 'base64')
  if (key.length !== 32) throw new Error('DATA_ENCRYPTION_KEY must decode to exactly 32 bytes')
  return key
}

function encryptText(plaintext) {
  if (typeof plaintext !== 'string' || !plaintext.length) throw new TypeError('plaintext must be a non-empty string')
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', encryptionKey(), iv)
  const encryptedText = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]).toString('base64')
  return { encryptedText, iv: iv.toString('base64'), authTag: cipher.getAuthTag().toString('base64') }
}

function decryptText(encryptedText, iv, authTag) {
  const decipher = crypto.createDecipheriv('aes-256-gcm', encryptionKey(), Buffer.from(iv, 'base64'))
  decipher.setAuthTag(Buffer.from(authTag, 'base64'))
  return Buffer.concat([decipher.update(Buffer.from(encryptedText, 'base64')), decipher.final()]).toString('utf8')
}
module.exports = { encryptText, decryptText }
