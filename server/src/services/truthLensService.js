const { truthLensStore, normalize, tokenize, embedding } = require('../lib/truthLensStore')
const { retrieveRelevantChunks, buildGroundedExplanation, storeChunks } = require('./truthLensRagService')

const STOP = new Set(['the', 'and', 'that', 'with', 'from', 'this', 'have', 'school', 'student', 'students'])
const dot = (a, b) => a.reduce((sum, value, index) => sum + value * b[index], 0)
const overlap = (a, b) => {
  const left = new Set(tokenize(a).filter((word) => !STOP.has(word)))
  const right = new Set(tokenize(b).filter((word) => !STOP.has(word)))
  if (!left.size || !right.size) return 0
  const shared = [...left].filter((word) => right.has(word)).length
  return shared / Math.sqrt(left.size * right.size)
}

function decompose(claim) {
  return claim.split(/\s+(?:and|but)\s+|[.;]+/i).map((part) => part.trim()).filter(Boolean).slice(0, 4)
}

async function checkClaim(rawClaim) {
  const claim = String(rawClaim || '').trim()
  if (claim.length < 8 || claim.length > 500) {
    const error = new Error('Enter a specific claim between 8 and 500 characters.')
    error.status = 400
    throw error
  }
  const normalized = normalize(claim)
  const claimEmbedding = embedding(claim)
  const candidates = []

  truthLensStore.rules.forEach((rule) => {
    const quoteLexical = overlap(claim, `${rule.title} ${rule.quote}`)
    const vectorScore = Math.max(0, dot(claimEmbedding, rule.embedding))
    const assertionMatches = (rule.assertions || []).map(([assertion, verdict]) => {
      const exact = normalized === normalize(assertion)
      const lexical = overlap(claim, assertion)
      const score = exact ? 1 : Math.min(.99, lexical * .72 + vectorScore * .28)
      return { assertion, verdict, exact, score }
    }).sort((a, b) => b.score - a.score)
    const best = assertionMatches[0]
    const retrievalScore = best ? Math.max(best.score, quoteLexical * .68 + vectorScore * .32) : quoteLexical * .68 + vectorScore * .32
    candidates.push({ rule, best, retrievalScore, semanticScore: vectorScore, lexicalScore: Math.max(quoteLexical, best?.score || 0) })
  })
  candidates.sort((a, b) => b.retrievalScore - a.retrievalScore)
  const top = candidates[0]
  const runnerUp = candidates[1]?.retrievalScore || 0
  const margin = top.retrievalScore - runnerUp
  const supported = Boolean(top.best) && (top.best.exact || top.retrievalScore >= .48) && margin >= .025
  const verdict = supported ? (top.best.verdict ? 'TRUE' : 'FALSE') : 'INSUFFICIENT_EVIDENCE'
  const contradictionScore = supported && !top.best.verdict ? Math.round(Math.min(99, (top.retrievalScore + .08) * 100)) : Math.round((1 - top.retrievalScore) * 18)
  const confidence = supported
    ? Math.round(Math.min(99, 58 + top.retrievalScore * 32 + Math.max(0, margin) * 25))
    : Math.round(Math.max(12, top.retrievalScore * 55))
  const components = decompose(claim).map((component) => ({ component, matched: overlap(component, top.rule.quote) >= .3 }))
  const evidence = await retrieveRelevantChunks(claim, { limit: 4 })
  const grounded = await buildGroundedExplanation(claim, evidence)
  const ragScore = evidence.length ? evidence.reduce((sum, item) => sum + (item.score || 0), 0) / evidence.length : 0
  const ragBoost = supported ? Math.min(0.16, ragScore * 0.08) : 0
  const adjustedConfidence = Math.min(99, Math.round(confidence + ragBoost * 100))
  const adjustedVerdict = supported && evidence.length && ragScore >= 0.18 ? verdict : (supported ? verdict : verdict)
  const result = {
    claim, verdict: adjustedVerdict, confidence: adjustedConfidence, contradictionScore, components,
    confidenceExplanation: supported
      ? `${top.best.exact ? 'Exact normalized match' : 'Hybrid lexical and semantic match'} with a ${Math.round(top.retrievalScore * 100)}% retrieval score and ${Math.round(margin * 100)}-point lead over the next rule. ${grounded.answer}`
      : `The best rule matched only ${Math.round(top.retrievalScore * 100)}%${margin < .025 ? ' and was too close to another section' : ''}. A binary verdict would not be reliable. ${grounded.answer}`,
    retrieval: {
      score: Math.round(top.retrievalScore * 100), semanticScore: Math.round(top.semanticScore * 100),
      matchType: top.best?.exact ? 'Exact normalized' : 'Hybrid semantic',
      ragScore: evidence.length ? Math.round(ragScore * 100) : 0,
      evidenceCount: evidence.length,
    },
    source: supported ? {
      ruleId: top.rule.id, title: top.rule.title, section: top.rule.section, page: top.rule.page,
      version: top.rule.version, effectiveDate: top.rule.effectiveDate, quote: top.rule.quote,
    } : null,
    evidence: evidence.slice(0, 3).map((item) => ({
      title: item.documentTitle || 'Rulebook excerpt',
      excerpt: item.text,
      section: item.sourceSection || '',
      page: item.sourcePage || null,
      ruleId: item.sourceRuleId || '',
      score: item.score,
    })),
    rag: {
      ...grounded,
      evidenceCount: evidence.length,
      ragScore: evidence.length ? Math.round(ragScore * 100) : 0,
    },
    escalation: supported ? null : 'Ask the school administration to clarify this claim or upload the governing circular to TruthLens.',
  }
  return truthLensStore.addHistory(result)
}

module.exports = { checkClaim }
