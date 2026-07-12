const store = require('../lib/store')

function getEvidence(request, response) {
  const complaint = store.complaints.find((item) => item.id === request.params.id)
  if (!complaint?.evidence) return response.status(404).json({ error: 'Evidence not found.' })
  return response.type(complaint.evidence.mime).send(Buffer.from(complaint.evidence.data, 'base64'))
}

module.exports = { getEvidence }
