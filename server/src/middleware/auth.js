const { sha256, verifyToken } = require('../lib/security')

const getBearerToken = (request) => request.headers.authorization?.replace(/^Bearer\s+/i, '')

const requireRole = (role) => (request, response, next) => {
  try {
    const token = getBearerToken(request)
    request.auth = verifyToken(token)
    if (request.auth.role !== role) throw new Error('Invalid role')
    // Derive the anonymous database key from the stable pseudonymous subject,
    // not from the short-lived token. This keeps a student's own reports
    // available after login issues a fresh token without exposing their roll.
    if (role === 'student') request.credentialHash = sha256(request.auth.sub)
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
