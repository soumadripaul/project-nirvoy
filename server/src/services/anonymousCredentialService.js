const crypto = require('crypto')
const { AnonymousCredential } = require('../models/shadowStrike')
const { hashAnonymousCredential } = require('./hashingService')

async function issueCredential(eligibilityMappingId, { version = 1, ttlMs = 24 * 60 * 60 * 1000, submissionQuota = 3 } = {}) {
  const credential = crypto.randomBytes(32).toString('base64url')
  await AnonymousCredential.create({ credentialHash: hashAnonymousCredential(credential), eligibilityMappingId, credentialVersion: version, expiresAt: new Date(Date.now() + ttlMs), submissionQuota })
  return credential
}
async function validateCredential(credential) {
  const record = await AnonymousCredential.findOne({ credentialHash: hashAnonymousCredential(credential), revokedAt: null, expiresAt: { $gt: new Date() } }).select('+credentialHash')
  if (!record) throw new Error('Invalid or expired anonymous credential')
  return record
}
async function consumeCredentialQuota(credential) {
  const credentialHash = hashAnonymousCredential(credential)
  const now = new Date()
  const record = await AnonymousCredential.findOneAndUpdate({ credentialHash, revokedAt: null, expiresAt: { $gt: now }, $expr: { $lt: ['$usageCount', '$submissionQuota'] } }, { $inc: { usageCount: 1 }, $set: { lastUsedAt: now } }, { new: true })
  if (!record) throw new Error('Credential is invalid, expired, revoked, or over quota')
  return record
}
async function revokeCredential(credential) { return AnonymousCredential.findOneAndUpdate({ credentialHash: hashAnonymousCredential(credential), revokedAt: null }, { $set: { revokedAt: new Date() } }, { new: true }) }
module.exports = { issueCredential, validateCredential, consumeCredentialQuota, revokeCredential }
