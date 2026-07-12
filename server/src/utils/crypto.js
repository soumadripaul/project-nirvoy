const crypto = require('crypto')

const hmac = (value, secret) => crypto.createHmac('sha256', secret).update(String(value)).digest('hex')
const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex')
const timingSafeEqual = (a, b) => {
  const left = Buffer.from(String(a)); const right = Buffer.from(String(b))
  return left.length === right.length && crypto.timingSafeEqual(left, right)
}
module.exports = { hmac, sha256, timingSafeEqual }
