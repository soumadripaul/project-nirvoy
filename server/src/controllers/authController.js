const crypto = require('crypto')
const { rollAccessMap, verifierCode } = require('../config')
const { issueToken, pseudonymizeRoll } = require('../lib/security')
const { StudentIdentityMapping } = require('../models/auth')
const {
  comparePrivateAccessCode,
  createRollFingerprint,
  createRollHash,
  createSecretRollFingerprint,
  hashPrivateAccessCode,
} = require('../services/hashingService')

const normalizeCredential = (value) => String(value || '').trim().toUpperCase()
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const randomGroup = (length) => Array.from(crypto.randomBytes(length), (byte) => alphabet[byte % alphabet.length]).join('')

function createStudentCredentials() {
  return {
    secretRoll: `SSR-${randomGroup(4)}-${randomGroup(4)}`,
    accessCode: `${randomGroup(4)}-${randomGroup(4)}-${randomGroup(4)}`,
  }
}

async function signupStudent(request, response, next) {
  try {
    if (StudentIdentityMapping.db.readyState !== 1) {
      return response.status(503).json({ error: 'Secure signup is temporarily unavailable. Please try again shortly.' })
    }
    const classRoll = normalizeCredential(request.body.classRoll)
    if (!/^\d{4,20}$/.test(classRoll) || !Object.hasOwn(rollAccessMap, classRoll)) {
      return response.status(403).json({ error: 'This class roll could not be verified against the eligible class register.' })
    }

    const rollFingerprint = createRollFingerprint(classRoll)
    const existing = await StudentIdentityMapping.findOne({ rollFingerprint }).select('_id').lean()
    if (existing) {
      return response.status(409).json({ error: 'A secure identity has already been issued for this class roll.' })
    }

    let credentials
    let secretRollFingerprint
    do {
      credentials = createStudentCredentials()
      secretRollFingerprint = createSecretRollFingerprint(credentials.secretRoll)
    } while (await StudentIdentityMapping.exists({ secretRollFingerprint }))

    const [rollHash, privateAccessCodeHash] = await Promise.all([
      createRollHash(classRoll),
      hashPrivateAccessCode(credentials.accessCode),
    ])
    await StudentIdentityMapping.create({
      rollHash,
      rollFingerprint,
      secretRollFingerprint,
      privateAccessCodeHash,
      classCode: process.env.SHADOWSTRIKE_CLASS_CODE || 'NIRVOY-DEMO',
      department: process.env.SHADOWSTRIKE_DEPARTMENT || 'GENERAL',
      academicSession: process.env.SHADOWSTRIKE_ACADEMIC_SESSION || '2026',
      lastCredentialIssuedAt: new Date(),
    })

    response.status(201).json({
      secretRoll: credentials.secretRoll,
      accessCode: credentials.accessCode,
      message: 'Save both credentials now. The private access code cannot be shown again.',
    })
  } catch (error) {
    if (error?.code === 11000) return response.status(409).json({ error: 'A secure identity has already been issued for this class roll.' })
    next(error)
  }
}

async function loginStudent(request, response, next) {
  const roll = normalizeCredential(request.body.roll)
  const accessCode = String(request.body.accessCode || '')
  try {
    if (StudentIdentityMapping.db.readyState === 1) {
      const secretRollFingerprint = createSecretRollFingerprint(roll)
      const identity = await StudentIdentityMapping.findOne({ secretRollFingerprint, isRevoked: false, eligibilityStatus: 'ELIGIBLE' }).select('+privateAccessCodeHash').lean()
      if (identity && await comparePrivateAccessCode(accessCode, identity.privateAccessCodeHash)) {
        const anonymousId = pseudonymizeRoll(roll)
        return response.json({ token: issueToken({ role: 'student', sub: anonymousId }), expiresIn: 28800 })
      }
    }
  } catch (error) {
    if (error?.name !== 'MongooseError') return next(error)
  }

  // Keep the original demo credentials available for local presentations.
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

module.exports = { createStudentCredentials, signupStudent, loginStudent, loginVerifier }
