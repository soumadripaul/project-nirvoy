const { sanitizeEvidence } = require('../lib/evidence')
const evidenceCache = require('../lib/evidenceCache')
const { Complaint } = require('../models/shadowStrike')
const categories = require('../constants/categories')
const { encryptText } = require('./encryptionService')
const { createAnonymousReporterKey, createDuplicateFingerprint, createEvidenceHash } = require('./hashingService')

const normalizeDescription = (description) => description.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const categoryCodes = Object.fromEntries(categories.map((category) => [category, category.toUpperCase().replace(/ /g, '_')]))
const publicStatuses = { SUBMITTED: 'Submitted', UNDER_REVIEW: 'Under Review', VERIFIED: 'Verified', REJECTED: 'Rejected', DUPLICATE: 'Duplicate' }

function publicRecord(complaint) {
  const record = complaint.toObject ? complaint.toObject() : complaint
  return {
    id: String(record._id),
    category: categories.find((name) => categoryCodes[name] === record.category) || record.category,
    status: publicStatuses[record.status] || record.status,
    createdAt: record.submittedAt || record.createdAt,
    evidenceHash: evidenceCache.get(String(record._id))?.hash || null,
    duplicateOf: record.duplicateOf ? String(record.duplicateOf) : null,
  }
}

async function createComplaint({ body, file, credentialHash }) {
  const category = String(body.category || '')
  const description = String(body.description || '').trim()
  const incidentDate = String(body.incidentDate || '')

  if (!categories.includes(category)) throw Object.assign(new Error('Choose a valid complaint category.'), { status: 400 })
  if (description.length < 20 || description.length > 3000) throw Object.assign(new Error('Description must be 20-3000 characters.'), { status: 400 })
  if (!/^\d{4}-\d{2}-\d{2}$/.test(incidentDate)) throw Object.assign(new Error('Choose a valid incident date.'), { status: 400 })
  const incidentAt = new Date(`${incidentDate}T00:00:00.000Z`)
  if (Number.isNaN(incidentAt.getTime()) || incidentAt.toISOString().slice(0, 10) !== incidentDate) {
    throw Object.assign(new Error('Choose a valid incident date.'), { status: 400 })
  }
  const sanitized = sanitizeEvidence(file)

  const anonymousReporterKey = createAnonymousReporterKey(credentialHash)
  const windowStart = new Date(Date.now() - 24 * 60 * 60 * 1000)
  const recentCount = await Complaint.countDocuments({ anonymousReporterKey, submittedAt: { $gte: windowStart }, softDeleted: false })
  if (recentCount >= 3) throw Object.assign(new Error('Anonymous daily quota reached. Try again after the 24-hour window.'), { status: 429 })

  const descriptionFingerprint = createDuplicateFingerprint(`${category}|${incidentDate}|${normalizeDescription(description)}`)
  const existing = await Complaint.findOne({ descriptionFingerprint, status: { $nin: ['REJECTED', 'DUPLICATE'] }, softDeleted: false }).select('_id').lean()
  const encrypted = encryptText(description)
  const complaint = await Complaint.create({
    category: categoryCodes[category], incidentAt,
    encryptedDescription: encrypted.encryptedText, encryptionIv: encrypted.iv, encryptionAuthTag: encrypted.authTag,
    anonymousReporterKey, descriptionFingerprint, duplicateOf: existing?._id || null,
    status: existing ? 'DUPLICATE' : 'SUBMITTED',
  })

  if (sanitized) evidenceCache.set(String(complaint._id), { mime: sanitized.mime, data: sanitized.data, hash: createEvidenceHash(sanitized.data) })
  return complaint
}

module.exports = { createComplaint, publicRecord, categoryCodes, publicStatuses }
