const { Complaint } = require('../models/shadowStrike')
const categories = require('../constants/categories')
const { categoryCodes } = require('../services/complaintService')

async function getDashboard(_request, response, next) {
  try {
    const grouped = await Complaint.aggregate([
      { $match: { softDeleted: false } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
    ])
    const countsByCode = Object.fromEntries(grouped.map(({ _id, count }) => [_id, count]))
    const categoriesResponse = Object.fromEntries(categories.map((category) => [category, countsByCode[categoryCodes[category]] || 0]))
    const strikes = await Complaint.countDocuments({ status: 'VERIFIED', strikeIssued: true, softDeleted: false })
    const impeachment = strikes >= 3
      ? await Complaint.findOne({ status: 'VERIFIED', strikeIssued: true, softDeleted: false }).sort({ verifiedAt: 1 }).skip(2).select('verifiedAt').lean()
      : null
    response.json({
      strikes,
      strikesLeft: Math.max(0, 3 - strikes),
      impeachedAt: impeachment?.verifiedAt || null,
      categories: categoriesResponse,
      totalReports: grouped.reduce((total, item) => total + item.count, 0),
    })
  } catch (error) { next(error) }
}

module.exports = { getDashboard }
