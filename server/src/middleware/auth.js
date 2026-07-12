const { sha256, verifyToken } = require('../lib/security')

const getBearerToken = (request) => request.headers.authorization?.replace(/^Bearer\s+/i, '')

const requireRole = (role) => (request, response, next) => {
  try {
    const token = getBearerToken(request)
    request.auth = verifyToken(token)
    if (request.auth.role !== role) throw new Error('Invalid role')
    if (role === 'student') request.credentialHash = sha256(token)
    next()
  } catch {
    const error = role === 'student'
      ? 'A valid anonymous eligibility credential is required.'
      : 'Verifier authorization required.'
    response.status(401).json({ error })
  }
}

module.exports = {
  requireStudent: requireRole('student'),
  requireVerifier: requireRole('verifier'),
}
