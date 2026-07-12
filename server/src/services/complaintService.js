const store = require('../lib/store')
const { sanitizeEvidence } = require('../lib/evidence')
const { encryptText, sha256 } = require('../lib/security')
const categories = require('../constants/categories')
const quotaService = require('./quotaService')

const normalizeDescription = (description) => description.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

function createComplaint({ body, file, credentialHash }) {
  const category = String(body.category || '')
  const description = String(body.description || '').trim()
  const incidentDate = String(body.incidentDate || '')

  if (!categories.includes(category)) throw Object.assign(new Error('Choose a valid complaint category.'), { status: 400 })
  if (description.length < 20 || description.length > 3000) throw Object.assign(new Error('Description must be 20–3000 characters.'), { status: 400 })
  if (!quotaService.hasCapacity(credentialHash)) throw Object.assign(new Error('Anonymous daily quota reached. Try again after the 24-hour window.'), { status: 429 })

  const duplicateFingerprint = sha256(`${category}|${incidentDate}|${normalizeDescription(description)}`)
  const existing = store.complaints.find((complaint) => (
    complaint.duplicateFingerprint === duplicateFingerprint
    && !['Rejected', 'Duplicate'].includes(complaint.status)
  ))
  const sanitized = sanitizeEvidence(file)
  const evidenceHash = sanitized ? sha256(sanitized.data) : null
  const complaint = store.add({
    category,
    incidentDate,
    encryptedDescription: encryptText(description),
    credentialHash,
    duplicateFingerprint,
    evidenceHash,
    evidence: sanitized ? { mime: sanitized.mime, data: sanitized.data.toString('base64') } : null,
    duplicateOf: existing?.id || null,
  })

  if (existing) complaint.status = 'Duplicate'
  quotaService.recordSubmission(credentialHash)
  return complaint
}

module.exports = { createComplaint }
