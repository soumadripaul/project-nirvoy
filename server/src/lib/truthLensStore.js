const crypto = require('crypto')

const normalize = (value = '') => value.toLowerCase().normalize('NFKD')
  .replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim()

const tokenize = (value) => normalize(value).split(' ').filter((word) => word.length > 2)

function embedding(value, size = 96) {
  const vector = Array(size).fill(0)
  tokenize(value).forEach((token) => {
    const digest = crypto.createHash('sha256').update(token).digest()
    const index = digest.readUInt16BE(0) % size
    vector[index] += digest[2] % 2 ? 1 : -1
  })
  const magnitude = Math.sqrt(vector.reduce((sum, number) => sum + number * number, 0)) || 1
  return vector.map((number) => number / magnitude)
}

const seededRules = [
  {
    id: 'ATT-4.2', section: '4.2', page: 18, title: 'Attendance eligibility', version: '2026.1', effectiveDate: '2026-01-01',
    quote: 'A student must maintain at least 75% attendance to be eligible to sit the final examination.',
    assertions: [
      ['students need 75 percent attendance to sit the final examination', true],
      ['a student below 75 percent attendance may sit the final examination', false],
      ['attendance is not required for the final examination', false],
    ],
  },
  {
    id: 'SAFE-2.1', section: '2.1', page: 7, title: 'Freedom from corporal punishment', version: '2026.1', effectiveDate: '2026-01-01',
    quote: 'Corporal punishment, including hitting, slapping, or forced painful posture, is prohibited in all school activities.',
    assertions: [
      ['teachers may physically punish students', false],
      ['corporal punishment is allowed at school', false],
      ['hitting a student is prohibited', true],
    ],
  },
  {
    id: 'FEE-6.3', section: '6.3', page: 26, title: 'Fees and receipts', version: '2026.1', effectiveDate: '2026-01-01',
    quote: 'Every payment collected by the school must follow the approved fee schedule and must be acknowledged with an official receipt.',
    assertions: [
      ['the school must provide a receipt for every payment', true],
      ['teachers may collect unapproved fees without a receipt', false],
      ['school payments do not need official receipts', false],
    ],
  },
  {
    id: 'ASSESS-5.4', section: '5.4', page: 23, title: 'Assessment review', version: '2026.1', effectiveDate: '2026-01-01',
    quote: 'A student may request a review of a marked assessment within five school days after the result is published.',
    assertions: [
      ['students can request an assessment review within five school days', true],
      ['students are never allowed to question a marked assessment', false],
    ],
  },
  {
    id: 'PRIV-8.2', section: '8.2', page: 34, title: 'Student record privacy', version: '2026.1', effectiveDate: '2026-01-01',
    quote: 'Student disciplinary and health records must not be disclosed publicly without lawful authority or informed consent.',
    assertions: [
      ['the school may publish student health records without consent', false],
      ['student health and disciplinary records are private', true],
    ],
  },
  {
    id: 'GRIEV-9.1', section: '9.1', page: 38, title: 'Protection from retaliation', version: '2026.1', effectiveDate: '2026-01-01',
    quote: 'No student may be punished, threatened, or disadvantaged for making a good-faith complaint.',
    assertions: [
      ['a student cannot be punished for making a good faith complaint', true],
      ['teachers may retaliate against students who file complaints', false],
    ],
  },
]

class TruthLensStore {
  constructor() {
    this.rules = seededRules.map((rule) => this.prepare(rule))
    this.history = []
    this.shares = new Map()
    this.embeddingGeneration = 1
  }

  prepare(rule) {
    const searchText = [rule.title, rule.quote, ...(rule.assertions || []).map(([text]) => text)].join(' ')
    return { ...rule, normalizedQuote: normalize(rule.quote), embedding: embedding(searchText) }
  }

  addHistory(result) {
    const entry = { ...result, id: `TL-${crypto.randomBytes(4).toString('hex').toUpperCase()}`, checkedAt: new Date().toISOString() }
    this.history.unshift(entry)
    this.history = this.history.slice(0, 100)
    return entry
  }

  createShare(entry) {
    const token = crypto.randomBytes(8).toString('hex')
    this.shares.set(token, entry)
    return token
  }

  ingest({ text, title = 'Administrative circular', version = 'custom', effectiveDate = new Date().toISOString().slice(0, 10) }) {
    const chunks = String(text).split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean)
    const added = chunks.map((quote, index) => this.prepare({
      id: `CUSTOM-${Date.now()}-${index + 1}`, section: `Imported ${index + 1}`, page: index + 1,
      title, version, effectiveDate, quote, assertions: [],
    }))
    this.rules.push(...added)
    this.embeddingGeneration += 1
    return { chunks: added.length, rules: this.rules.length, embeddingGeneration: this.embeddingGeneration }
  }
}

module.exports = { truthLensStore: new TruthLensStore(), normalize, tokenize, embedding }
