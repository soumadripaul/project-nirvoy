const { rollAccessMap, verifierCode } = require('../config')
const { issueToken, pseudonymizeRoll } = require('../lib/security')

function loginStudent(request, response) {
  const roll = String(request.body.roll || '').trim().toUpperCase()
  const accessCode = String(request.body.accessCode || '')
  if (!rollAccessMap[roll] || rollAccessMap[roll] !== accessCode) {
    return response.status(401).json({ error: 'Roll number and access code do not match the secure class register.' })
  }
  const anonymousId = pseudonymizeRoll(roll)
  return response.json({ token: issueToken({ role: 'student', sub: anonymousId }), expiresIn: 28800 })
}

function loginVerifier(request, response) {
  if (String(request.body.code || '') !== verifierCode) {
    return response.status(401).json({ error: 'Invalid verifier code.' })
  }
  return response.json({ token: issueToken({ role: 'verifier', sub: 'authorized-verifier' }, 60 * 60) })
}

module.exports = { loginStudent, loginVerifier }
