const crypto = require('crypto')
const { decryptText } = require('./security')

class ShadowStore {
  constructor() {
    this.complaints = []
    this.strikes = 0
    this.impeachedAt = null
    this.lock = Promise.resolve()
  }

  add(record) {
    const complaint = { id: `SS-${crypto.randomBytes(4).toString('hex').toUpperCase()}`, ...record, status: 'Submitted', createdAt: new Date().toISOString() }
    this.complaints.unshift(complaint)
    return complaint
  }

  publicRecord(c) {
    return { id: c.id, category: c.category, status: c.status, createdAt: c.createdAt, evidenceHash: c.evidenceHash || null, duplicateOf: c.duplicateOf || null }
  }

  async verifyAtomic(id, decision) {
    const operation = this.lock.then(() => {
      const complaint = this.complaints.find((item) => item.id === id)
      if (!complaint) throw new Error('Complaint not found')
      if (!['Submitted', 'Under Review'].includes(complaint.status)) throw new Error('Complaint already decided')
      if (decision === 'review') complaint.status = 'Under Review'
      if (decision === 'reject') complaint.status = 'Rejected'
      if (decision === 'duplicate') complaint.status = 'Duplicate'
      if (decision === 'verify') {
        complaint.status = 'Verified'
        if (this.strikes < 3) this.strikes += 1
        if (this.strikes === 3 && !this.impeachedAt) this.impeachedAt = new Date().toISOString()
      }
      complaint.updatedAt = new Date().toISOString()
      return { complaint: this.publicRecord(complaint), strikes: this.strikes, impeachedAt: this.impeachedAt }
    })
    this.lock = operation.catch(() => {})
    return operation
  }

  verifierQueue() {
    return this.complaints.map((c) => ({ ...this.publicRecord(c), description: decryptText(c.encryptedDescription), incidentDate: c.incidentDate, evidence: Boolean(c.evidenceHash) }))
  }
}

module.exports = new ShadowStore()
