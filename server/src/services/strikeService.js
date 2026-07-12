const { randomUUID } = require('crypto')
const { Complaint, Strike, ImpeachmentState } = require('../models')
const { withTransaction, isDuplicateKeyError } = require('./databaseService')

async function issueStrikeAtomic({ complaintId, issuedBy, targetKey = 'default', transactionKey = randomUUID() }) {
  try {
    return await withTransaction(async (session) => {
      const queryOptions = session ? { session } : {}
      const complaint = await Complaint.findOne({ _id: complaintId, status: 'VERIFIED', strikeIssued: false, softDeleted: false }, null, queryOptions)
      if (!complaint) throw new Error('Complaint is not eligible for a strike')
      const last = await Strike.findOne({}, { strikeNumber: 1 }, { ...queryOptions, sort: { strikeNumber: -1 } })
      const [strike] = await Strike.create([{ complaintId, strikeNumber: (last?.strikeNumber || 0) + 1, issuedBy, transactionKey, active: true }], queryOptions)
      const state = await ImpeachmentState.findOneAndUpdate({ targetKey, isImpeached: false, strikesLeft: { $gt: 0 } }, [{ $set: { warningCount: { $add: ['$warningCount', 1] }, strikesLeft: { $subtract: ['$strikesLeft', 1] }, isImpeached: { $gte: [{ $add: ['$warningCount', 1] }, '$maximumWarnings'] }, impeachedAt: { $cond: [{ $gte: [{ $add: ['$warningCount', 1] }, '$maximumWarnings'] }, '$$NOW', '$impeachedAt'] }, version: { $add: ['$version', 1] }, updatedAt: '$$NOW' } }], { ...queryOptions, new: true })
      if (!state) throw new Error('Impeachment state cannot accept another strike')
      const updated = await Complaint.findOneAndUpdate({ _id: complaintId, strikeIssued: false }, { $set: { strikeIssued: true, strikeId: strike._id } }, { ...queryOptions, new: true })
      if (!updated) throw new Error('Complaint strike state changed concurrently')
      return { complaint: updated, strike, impeachmentState: state }
    })
  } catch (error) {
    if (isDuplicateKeyError(error)) throw new Error('A strike already exists for this complaint or transaction')
    throw error
  }
}
module.exports = { issueStrikeAtomic }
