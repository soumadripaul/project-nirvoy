const crypto = require('crypto')

const IDENTITY_SECRET = process.env.IDENTITY_SECRET || 'shadowstrike-dev-identity-change-me'
const CREDENTIAL_SECRET = process.env.CREDENTIAL_SECRET || 'shadowstrike-dev-credential-change-me'
const CONTENT_KEY = crypto.createHash('sha256').update(process.env.CONTENT_KEY || 'shadowstrike-dev-content-change-me').digest()

const b64url = (value) => Buffer.from(value).toString('base64url')
const sign = (value, secret = CREDENTIAL_SECRET) => crypto.createHmac('sha256', secret).update(value).digest('base64url')

function pseudonymizeRoll(roll) {
  return crypto.createHmac('sha256', IDENTITY_SECRET).update(String(roll).trim().toUpperCase()).digest('hex')
}

function issueToken(payload, ttlSeconds = 60 * 60 * 8) {
  const body = b64url(JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + ttlSeconds }))
  return `${body}.${sign(body)}`
}

function verifyToken(token) {
  if (!token || !token.includes('.')) throw new Error('Invalid credential')
  const [body, signature] = token.split('.')
  const expected = sign(body)
  if (signature.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
    throw new Error('Invalid credential')
  }
  const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'))
  if (payload.exp < Math.floor(Date.now() / 1000)) throw new Error('Credential expired')
  return payload
}

function encryptText(plainText) {
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', CONTENT_KEY, iv)
  const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()])
  return { ciphertext: encrypted.toString('base64'), iv: iv.toString('base64'), tag: cipher.getAuthTag().toString('base64') }
}

function decryptText(record) {
  const decipher = crypto.createDecipheriv('aes-256-gcm', CONTENT_KEY, Buffer.from(record.iv, 'base64'))
  decipher.setAuthTag(Buffer.from(record.tag, 'base64'))
  return Buffer.concat([decipher.update(Buffer.from(record.ciphertext, 'base64')), decipher.final()]).toString('utf8')
}

const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex')

module.exports = { pseudonymizeRoll, issueToken, verifyToken, encryptText, decryptText, sha256 }
