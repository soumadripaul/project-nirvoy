const store = require('../lib/store')
const complaintService = require('../services/complaintService')

function getMyComplaints(request, response) {
  const complaints = store.complaints
    .filter((complaint) => complaint.credentialHash === request.credentialHash)
    .map((complaint) => store.publicRecord(complaint))
  response.json(complaints)
}

function submitComplaint(request, response) {
  try {
    const complaint = complaintService.createComplaint({
      body: request.body,
      file: request.file,
      credentialHash: request.credentialHash,
    })
    response.status(201).json(store.publicRecord(complaint))
  } catch (error) {
    response.status(error.status || 400).json({ error: error.message })
  }
}

module.exports = { getMyComplaints, submitComplaint }
