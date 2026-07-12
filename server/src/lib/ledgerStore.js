const crypto = require('crypto')

const FOOD_CATALOG = {
  Singara: 180,
  Samosa: 210,
  'Egg roll': 320,
  Banana: 105,
  Biscuit: 70,
  Sandwich: 280,
  Jhalmuri: 240,
  'Lunch box': 650,
  Other: 200,
}

const LOCATIONS = ['Main gate', 'Academic building', 'Canteen', 'Ground floor washroom', 'Second floor', 'Playground']
const start = new Date()
start.setDate(start.getDate() - 13)

const seed = Array.from({ length: 24 }, (_, index) => {
  const type = index % 5 === 0 ? 'washroom' : index % 3 === 0 ? 'food' : 'cash'
  const date = new Date(start)
  date.setDate(start.getDate() + (index % 14))
  date.setHours(8 + (index % 8), index * 7 % 60, 0, 0)
  const food = type === 'food' ? Object.keys(FOOD_CATALOG)[index % 8] : null
  const cashAmount = type === 'cash' ? [20, 50, 100, 30][index % 4] : type === 'washroom' ? 2 : 0
  return {
    id: `JL-DEMO-${String(index + 1).padStart(3, '0')}`,
    type,
    cashAmount,
    food,
    quantity: type === 'food' ? (index % 7 === 0 ? 2 : 1) : 0,
    caloriesPerItem: food ? FOOD_CATALOG[food] : 0,
    location: LOCATIONS[index % LOCATIONS.length],
    incidentAt: date.toISOString(),
    complaintRef: index % 6 === 0 ? `SS-DEMO${index + 10}` : null,
    note: '',
    status: index % 4 === 0 ? 'unverified' : 'verified',
    duplicateOf: index === 22 ? 'JL-DEMO-009' : null,
    anomaly: type === 'cash' && cashAmount >= 100,
    createdAt: date.toISOString(),
  }
})

const fingerprint = (item) => crypto.createHash('sha256').update([
  item.type,
  item.location.toLowerCase(),
  item.cashAmount,
  item.food || '',
  item.quantity,
  item.incidentAt.slice(0, 13),
].join('|')).digest('hex')

class LedgerStore {
  constructor() { this.incidents = seed }

  add(input) {
    const record = {
      id: `JL-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      ...input,
      status: 'unverified',
      duplicateOf: null,
      anomaly: false,
      createdAt: new Date().toISOString(),
    }
    const match = this.incidents.find((item) => fingerprint(item) === fingerprint(record))
    record.duplicateOf = match?.id || null

    const comparable = this.incidents.filter((item) => item.type === record.type).map((item) => item.cashAmount || item.caloriesPerItem * item.quantity).sort((a, b) => a - b)
    const median = comparable.length ? comparable[Math.floor(comparable.length / 2)] : 0
    const value = record.cashAmount || record.caloriesPerItem * record.quantity
    record.anomaly = comparable.length >= 3 && value > Math.max(median * 2.5, record.type === 'food' ? 800 : 100)
    this.incidents.unshift(record)
    return record
  }

  publicRecord(item) {
    // Deliberately no reporter, token, IP, user-agent, or credential field.
    return { ...item }
  }
}

module.exports = { ledgerStore: new LedgerStore(), FOOD_CATALOG }
