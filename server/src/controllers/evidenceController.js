const evidenceCache = require('../lib/evidenceCache')

function getEvidence(request, response) {
  const evidence = evidenceCache.get(request.params.id)
  if (!evidence) return response.status(404).json({ error: 'Evidence not found.' })
  return response.type(evidence.mime).send(evidence.data)
}

module.exports = { getEvidence }
