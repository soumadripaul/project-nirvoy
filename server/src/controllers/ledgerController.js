const { LedgerEntry, FoodCatalog } = require('../models/justiceLedger')
const { createAnonymousReporterKey, createDuplicateFingerprint } = require('../services/hashingService')

const typeToCode = { cash: 'CASH_EXTORTION', washroom: 'WASHROOM_TOLL', food: 'STOLEN_FOOD' }
const codeToType = Object.fromEntries(Object.entries(typeToCode).map(([key, value]) => [value, key]))
const titleCase = (value) => String(value || '').toLowerCase().replace(/(^|\s)\w/g, (letter) => letter.toUpperCase())

function publicRecord(entry) {
  const item = entry.toObject ? entry.toObject() : entry
  const food = item.foodItemId?.name || item.customFoodName || null
  const quantity = item.foodQuantity || 0
  return {
    id: String(item._id), type: codeToType[item.entryType], cashAmount: item.amount || 0,
    food, quantity, caloriesPerItem: quantity ? Math.round((item.estimatedCalories || 0) / quantity) : 0,
    location: titleCase(item.location), incidentAt: item.occurredAt, complaintRef: item.linkedComplaintId ? String(item.linkedComplaintId) : null,
    note: item.notes || '', status: String(item.verificationStatus || 'UNVERIFIED').toLowerCase(),
    duplicateOf: item.duplicateOf ? String(item.duplicateOf) : null,
    anomaly: item.entryType === 'CASH_EXTORTION' && (item.amount || 0) >= 100,
    createdAt: item.createdAt,
  }
}

async function listIncidents(request, response, next) {
  try {
    const filter = request.query.status && request.query.status !== 'all'
      ? { verificationStatus: String(request.query.status).toUpperCase() }
      : {}
    const incidents = await LedgerEntry.find(filter).populate('foodItemId', 'name caloriesPerServing').sort({ occurredAt: -1 }).lean()
    response.json(incidents.map(publicRecord))
  } catch (error) { next(error) }
}

async function createIncident(request, response, next) {
  const body = request.body || {}
  if (!typeToCode[body.type]) return response.status(400).json({ error: 'Choose a valid incident type.' })
  const location = String(body.location || '').trim()
  if (!location) return response.status(400).json({ error: 'Location is required.' })
  const occurredAt = new Date(body.incidentAt)
  if (Number.isNaN(occurredAt.getTime()) || occurredAt > new Date()) return response.status(400).json({ error: 'Enter a valid incident time.' })
  try {
    const quantity = body.type === 'food' ? Math.min(50, Math.max(1, Number(body.quantity) || 1)) : 0
    const food = body.type === 'food' ? await FoodCatalog.findOne({ name: String(body.food || ''), active: true }).lean() : null
    const caloriesPerItem = body.type === 'food' ? Math.min(2500, Math.max(1, Number(body.caloriesPerItem) || food?.caloriesPerServing || 200)) : 0
    const amount = body.type === 'washroom' ? 2 : body.type === 'cash' ? Math.min(100000, Math.max(1, Number(body.cashAmount) || 0)) : 0
    if (body.type === 'cash' && !amount) return response.status(400).json({ error: 'Cash amount is required.' })
    const fingerprint = createDuplicateFingerprint([body.type, location, amount, body.food || '', quantity, occurredAt.toISOString().slice(0, 13)].join('|'))
    const duplicate = await LedgerEntry.findOne({ duplicateFingerprint: fingerprint, verificationStatus: { $ne: 'REJECTED' } }).select('_id').lean()
    const incident = await LedgerEntry.create({
      anonymousReporterKey: createAnonymousReporterKey(`ledger:${request.ip || 'local'}`), entryType: typeToCode[body.type], amount,
      foodItemId: food?._id, foodQuantity: quantity, customFoodName: body.type === 'food' && !food ? String(body.food || 'Other').slice(0, 60) : undefined,
      estimatedCalories: caloriesPerItem * quantity, location: location.toUpperCase(), occurredAt,
      linkedComplaintId: /^[a-f\d]{24}$/i.test(String(body.complaintRef || '')) ? body.complaintRef : undefined,
      notes: String(body.note || '').trim().slice(0, 240), duplicateFingerprint: fingerprint,
      duplicateOf: duplicate?._id, verificationStatus: duplicate ? 'DUPLICATE' : 'UNVERIFIED',
    })
    response.status(201).json(publicRecord(await incident.populate('foodItemId', 'name caloriesPerServing')))
  } catch (error) { next(error) }
}

async function getCatalog(_request, response, next) {
  try {
    const foods = await FoodCatalog.find({ active: true }).sort({ name: 1 }).lean()
    response.json(Object.fromEntries(foods.map((food) => [food.name, food.caloriesPerServing])))
  } catch (error) { next(error) }
}

module.exports = { listIncidents, createIncident, getCatalog, publicRecord }
