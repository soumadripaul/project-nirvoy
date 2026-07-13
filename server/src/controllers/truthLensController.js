const { truthLensStore } = require('../lib/truthLensStore')
const { Complaint } = require('../models/shadowStrike')
const { FactCheck, RelationalRule } = require('../models/truthLens')
const { checkClaim } = require('../services/truthLensService')

function check(request, response) {
  try { return response.status(201).json(checkClaim(request.body.claim)) }
  catch (error) { return response.status(error.status || 400).json({ error: error.message }) }
}

async function history(_request, response, next) {
  try { response.json((await FactCheck.find().sort({ createdAt: -1 }).limit(100).lean()).map(publicFactCheck)) }
  catch (error) { next(error) }
}

async function rules(_request, response, next) {
  try {
    const rules = await RelationalRule.find({ active: true }).sort({ ruleCode: 1 }).lean()
    response.json(rules.map((rule) => ({ id: rule.ruleCode, title: rule.title, section: rule.section, page: rule.pageNumber, version: rule.version, quote: rule.ruleText, assertionCount: rule.claimPatterns.length })))
  } catch (error) { next(error) }
}

async function share(request, response, next) {
  try {
    const document = await FactCheck.findById(request.params.id).lean()
    if (!document) return response.status(404).json({ error: 'Fact check not found.' })
    const token = truthLensStore.createShare(publicFactCheck(document))
    response.status(201).json({ token, path: `#/truthlens/share/${token}` })
  } catch (error) {
    if (error.name === 'CastError') return response.status(404).json({ error: 'Fact check not found.' })
    next(error)
  }
}

function shared(request, response) {
  const entry = truthLensStore.shares.get(request.params.token)
  return entry ? response.json(entry) : response.status(404).json({ error: 'Shared validation not found.' })
}
function ingest(request, response) {
  if (!request.body.text || String(request.body.text).trim().length < 20) return response.status(400).json({ error: 'Rulebook text is too short.' })
  const ingested = truthLensStore.ingest(request.body)
  const stored = await require('../services/truthLensRagService').storeChunks(request.body.text, {
    documentId: `rulebook-${Date.now()}`,
    title: request.body.title || 'Administrative circular',
    version: request.body.version || 'custom',
    effectiveDate: request.body.effectiveDate || new Date().toISOString().slice(0, 10),
  })
  return response.status(201).json({ ...ingested, rag: { stored: stored.stored } })
}

async function attach(request, response, next) {
  try {
    const fact = await FactCheck.findById(request.params.id).select('_id').lean()
    if (!fact) return response.status(404).json({ error: 'Fact check or complaint not found.' })
    const complaint = await Complaint.findOneAndUpdate(
      { _id: request.body.complaintId, anonymousReporterKey: createAnonymousReporterKey(request.credentialHash), softDeleted: false },
      { $addToSet: { truthLensCheckIds: String(fact._id) } }, { returnDocument: 'after' },
    )
    if (!complaint) return response.status(404).json({ error: 'Fact check or complaint not found.' })
    response.json({ attached: true, complaintId: String(complaint._id), factCheckId: String(fact._id) })
  } catch (error) {
    if (error.name === 'CastError') return response.status(404).json({ error: 'Fact check or complaint not found.' })
    next(error)
  }
}

module.exports = { check, history, rules, share, shared, ingest, attach }
