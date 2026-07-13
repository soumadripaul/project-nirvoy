const { Complaint } = require('../models/shadowStrike')
const evidenceCache = require('../lib/evidenceCache')
const { decryptText } = require('../services/encryptionService')
const { publicRecord } = require('../services/complaintService')

async function getComplaints(_request, response, next) {
  try {
    const complaints = await Complaint.find({ softDeleted: false })
      .select('+encryptedDescription +encryptionIv +encryptionAuthTag')
      .sort({ submittedAt: -1 })
      .lean()
    response.json(complaints.map((complaint) => ({
      ...publicRecord(complaint),
      description: decryptText(complaint.encryptedDescription, complaint.encryptionIv, complaint.encryptionAuthTag),
      incidentDate: complaint.incidentAt ? new Date(complaint.incidentAt).toISOString().slice(0, 10) : '',
      evidence: evidenceCache.has(String(complaint._id)),
    })))
  } catch (error) { next(error) }
}

async function decideComplaint(request, response, next) {
  const transitions = {
    review: { status: 'UNDER_REVIEW', reviewedAt: new Date() },
    verify: { status: 'VERIFIED', verifiedAt: new Date(), strikeIssued: true },
    reject: { status: 'REJECTED', rejectedAt: new Date() },
    duplicate: { status: 'DUPLICATE', reviewedAt: new Date() },
  }
  const update = transitions[request.body.decision]
  if (!update) return response.status(400).json({ error: 'Invalid decision.' })
  try {
    const complaint = await Complaint.findOneAndUpdate(
      { _id: request.params.id, status: { $in: ['SUBMITTED', 'UNDER_REVIEW'] }, softDeleted: false },
      { $set: update },
      { new: true, runValidators: true },
    )
    if (!complaint) return response.status(409).json({ error: 'Complaint not found or already decided.' })
    const strikes = await Complaint.countDocuments({ status: 'VERIFIED', strikeIssued: true, softDeleted: false })
    const impeachment = strikes >= 3
      ? await Complaint.findOne({ status: 'VERIFIED', strikeIssued: true, softDeleted: false }).sort({ verifiedAt: 1 }).skip(2).select('verifiedAt').lean()
      : null
    return response.json({ complaint: publicRecord(complaint), strikes, impeachedAt: impeachment?.verifiedAt || null })
  } catch (error) {
    if (error.name === 'CastError') return response.status(404).json({ error: 'Complaint not found.' })
    next(error)
  }
}

module.exports = { decideComplaint, getComplaints }
