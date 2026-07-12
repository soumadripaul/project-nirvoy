const store = require('../lib/store')

function getComplaints(_request, response) {
  response.json(store.verifierQueue())
}

async function decideComplaint(request, response) {
  const { decision } = request.body
  if (!['review', 'verify', 'reject', 'duplicate'].includes(decision)) {
    return response.status(400).json({ error: 'Invalid decision.' })
  }
  try {
    return response.json(await store.verifyAtomic(request.params.id, decision))
  } catch (error) {
    return response.status(409).json({ error: error.message })
  }
}

module.exports = { decideComplaint, getComplaints }
