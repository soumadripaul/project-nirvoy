const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000
const MAX_DAILY_REPORTS = 3
const submissions = new Map()

function recentSubmissions(credentialHash) {
  const now = Date.now()
  return (submissions.get(credentialHash) || []).filter((time) => now - time < DAY_IN_MILLISECONDS)
}

function hasCapacity(credentialHash) {
  return recentSubmissions(credentialHash).length < MAX_DAILY_REPORTS
}

function recordSubmission(credentialHash) {
  const recent = recentSubmissions(credentialHash)
  recent.push(Date.now())
  submissions.set(credentialHash, recent)
}

module.exports = { hasCapacity, recordSubmission }
