const store = require('../lib/store')
const categories = require('../constants/categories')

function getDashboard(_request, response) {
  const counts = Object.fromEntries(categories.map((category) => [
    category,
    store.complaints.filter((complaint) => complaint.category === category).length,
  ]))

  response.json({
    strikes: store.strikes,
    strikesLeft: Math.max(0, 3 - store.strikes),
    impeachedAt: store.impeachedAt,
    categories: counts,
    totalReports: store.complaints.length,
  })
}

module.exports = { getDashboard }
