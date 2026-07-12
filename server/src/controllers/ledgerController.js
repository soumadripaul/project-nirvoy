const { ledgerStore, FOOD_CATALOG } = require('../lib/ledgerStore')

const TYPES = new Set(['cash', 'washroom', 'food'])

function listIncidents(request, response) {
  const status = request.query.status
  const incidents = status && status !== 'all'
    ? ledgerStore.incidents.filter((item) => item.status === status)
    : ledgerStore.incidents
  response.json(incidents.map((item) => ledgerStore.publicRecord(item)))
}

function createIncident(request, response) {
  const body = request.body || {}
  if (!TYPES.has(body.type)) return response.status(400).json({ error: 'Choose a valid incident type.' })
  const location = String(body.location || '').trim().slice(0, 80)
  if (!location) return response.status(400).json({ error: 'Location is required.' })
  const incidentAt = new Date(body.incidentAt)
  if (Number.isNaN(incidentAt.getTime()) || incidentAt > new Date()) return response.status(400).json({ error: 'Enter a valid incident time.' })

  const isFood = body.type === 'food'
  const food = isFood ? String(body.food || 'Other').slice(0, 60) : null
  const quantity = isFood ? Math.min(50, Math.max(1, Number(body.quantity) || 1)) : 0
  const catalogCalories = FOOD_CATALOG[food] || FOOD_CATALOG.Other
  const caloriesPerItem = isFood ? Math.min(2500, Math.max(1, Number(body.caloriesPerItem) || catalogCalories)) : 0
  const cashAmount = body.type === 'washroom' ? 2 : body.type === 'cash' ? Math.min(100000, Math.max(1, Number(body.cashAmount) || 0)) : 0
  if (body.type === 'cash' && !cashAmount) return response.status(400).json({ error: 'Cash amount is required.' })

  const incident = ledgerStore.add({
    type: body.type,
    cashAmount,
    food,
    quantity,
    caloriesPerItem,
    location,
    incidentAt: incidentAt.toISOString(),
    complaintRef: String(body.complaintRef || '').trim().slice(0, 40) || null,
    note: String(body.note || '').trim().slice(0, 240),
  })
  response.status(201).json(ledgerStore.publicRecord(incident))
}

function getCatalog(_request, response) { response.json(FOOD_CATALOG) }

module.exports = { listIncidents, createIncident, getCatalog }
