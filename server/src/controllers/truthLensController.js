const store = require('../lib/store')
const { truthLensStore } = require('../lib/truthLensStore')
const { checkClaim } = require('../services/truthLensService')

function check(request, response) {
  try { return response.status(201).json(checkClaim(request.body.claim)) }
  catch (error) { return response.status(error.status || 400).json({ error: error.message }) }
}

function history(_request, response) { response.json(truthLensStore.history) }
function rules(_request, response) {
  response.json(truthLensStore.rules.map(({ embedding, normalizedQuote, assertions, ...rule }) => ({ ...rule, assertionCount: assertions.length })))
}
function share(request, response) {
  const entry = truthLensStore.history.find((item) => item.id === request.params.id)
  if (!entry) return response.status(404).json({ error: 'Fact check not found.' })
  const token = truthLensStore.createShare(entry)
  return response.status(201).json({ token, path: `#/truthlens/share/${token}` })
}
function shared(request, response) {
  const entry = truthLensStore.shares.get(request.params.token)
  return entry ? response.json(entry) : response.status(404).json({ error: 'Shared validation not found.' })
}
function ingest(request, response) {
  if (!request.body.text || String(request.body.text).trim().length < 20) return response.status(400).json({ error: 'Rulebook text is too short.' })
  return response.status(201).json(truthLensStore.ingest(request.body))
}
function attach(request, response) {
  const entry = truthLensStore.history.find((item) => item.id === request.params.id)
  const complaint = store.complaints.find((item) => item.id === request.body.complaintId && item.credentialHash === request.credentialHash)
  if (!entry || !complaint) return response.status(404).json({ error: 'Fact check or complaint not found.' })
  complaint.truthLensChecks = [...(complaint.truthLensChecks || []), entry.id]
  return response.json({ attached: true, complaintId: complaint.id, factCheckId: entry.id })
}

module.exports = { check, history, rules, share, shared, ingest, attach }
