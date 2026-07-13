const { Complaint } = require('../models/shadowStrike')
const complaintService = require('../services/complaintService')
const { createAnonymousReporterKey } = require('../services/hashingService')

async function getMyComplaints(request, response, next) {
  try {
    const anonymousReporterKey = createAnonymousReporterKey(request.credentialHash)
    const complaints = await Complaint.find({ anonymousReporterKey, softDeleted: false }).sort({ submittedAt: -1 }).lean()
    response.json(complaints.map(complaintService.publicRecord))
  } catch (error) { next(error) }
}

async function submitComplaint(request, response, next) {
  try {
    const complaint = await complaintService.createComplaint({ body: request.body, file: request.file, credentialHash: request.credentialHash })
    response.status(201).json(complaintService.publicRecord(complaint))
  } catch (error) {
    if (error.status) return response.status(error.status).json({ error: error.message })
    next(error)
  }
}

module.exports = { getMyComplaints, submitComplaint }
