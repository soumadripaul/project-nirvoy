const { truthLensStore } = require('../lib/truthLensStore')
const { Complaint } = require('../models/shadowStrike')
const { FactCheck, RelationalRule } = require('../models/truthLens')
const { checkClaim } = require('../services/truthLensService')
const { answerQuestion } = require('../services/ragService')
const { storeChunks } = require('../services/truthLensRagService')
const { createAnonymousReporterKey } = require('../services/hashingService')
const normalizeText = require('../utils/normalizeText')

function publicFactCheck(document) {
  const item = document.toObject ? document.toObject() : document
  const hasSource = item.result !== 'INSUFFICIENT_EVIDENCE' && item.exactQuotation
  return {
    id: String(item._id), claim: item.claim, verdict: item.result, confidence: Math.round(item.confidence * 100),
    contradictionScore: Math.round((item.contradictionScore || 0) * 100), components: (item.decomposedClaims || []).map((component) => ({ component, matched: hasSource })),
    confidenceExplanation: item.confidenceExplanation,
    retrieval: { score: Math.round((item.retrievalScore || 0) * 100), semanticScore: Math.round((item.retrievalScore || 0) * 100), matchType: hasSource ? 'Stored citation' : 'Insufficient evidence' },
    source: hasSource ? { ruleId: 'ATLAS', title: 'Official rulebook', section: item.sourceSection || 'Referenced section', page: item.sourcePage || 1, version: item.rulebookVersion, effectiveDate: '', quote: item.exactQuotation } : null,
    escalation: hasSource ? null : item.insufficientEvidenceReason,
    checkedAt: item.createdAt,
  }
}

async function check(request, response, next) {
  try {
    const result = await checkClaim(request.body.claim)
    const fact = await FactCheck.create({
      claim: result.claim, normalizedClaim: normalizeText(result.claim), decomposedClaims: result.components?.map((item) => item.component) || [],
      result: result.verdict, confidence: result.confidence / 100, confidenceExplanation: result.confidenceExplanation,
      contradictionScore: result.contradictionScore / 100, retrievalScore: result.retrieval.score / 100,
      exactQuotation: result.source?.quote, rulebookVersion: result.source?.version || '2026.1', sourceSection: result.source?.section,
      sourcePage: result.source?.page, insufficientEvidenceReason: result.source ? undefined : result.escalation,
    })
    response.status(201).json(publicFactCheck(fact))
  } catch (error) {
    if (error.status) return response.status(error.status).json({ error: error.message })
    next(error)
  }
}

async function ask(request, response, next) {
  try {
    const question = String(request.body?.question || '').trim()
    if (question.length < 3 || question.length > 1000) {
      return response.status(400).json({ error: 'Enter a question between 3 and 1,000 characters.' })
    }
    return response.json(await answerQuestion(question))
  } catch (error) {
    return next(error)
  }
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

async function ingest(request, response, next) {
  if (!request.body.text || String(request.body.text).trim().length < 20) return response.status(400).json({ error: 'Rulebook text is too short.' })
  try {
    const indexed = await storeChunks(request.body.text, {
      documentId: `admin-${Date.now()}`,
      title: request.body.title || 'Administrative circular',
      version: request.body.version || 'custom',
      effectiveDate: request.body.effectiveDate || new Date().toISOString().slice(0, 10),
    })
    const result = truthLensStore.ingest(request.body)
    return response.status(201).json({ ...result, indexedChunks: indexed.stored })
  } catch (error) {
    return next(error)
  }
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

module.exports = { check, ask, history, rules, share, shared, ingest, attach }
