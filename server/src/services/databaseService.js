const mongoose = require('mongoose')

const isDuplicateKeyError = (error) => error && error.code === 11000
async function withRetry(operation, { attempts = 3, baseDelayMs = 100 } = {}) {
  let lastError
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try { return await operation(attempt) } catch (error) {
      lastError = error
      if (isDuplicateKeyError(error) || !['MongoNetworkError', 'MongoServerSelectionError', 'MongoWriteConcernError'].includes(error.name) || attempt === attempts) throw error
      await new Promise((resolve) => setTimeout(resolve, baseDelayMs * 2 ** (attempt - 1)))
    }
  }
  throw lastError
}

async function withTransaction(work, { allowDevelopmentFallback = false } = {}) {
  const session = await mongoose.startSession()
  try {
    let result
    await session.withTransaction(async () => { result = await work(session) }, { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' } })
    return result
  } catch (error) {
    const unsupported = /Transaction numbers are only allowed|replica set|transactions are not supported/i.test(error.message)
    if (unsupported && allowDevelopmentFallback && process.env.NODE_ENV === 'development') return work(null)
    throw error
  } finally { await session.endSession() }
}

function duplicateKeyDetails(error) {
  if (!isDuplicateKeyError(error)) return null
  return { fields: Object.keys(error.keyPattern || {}), values: error.keyValue || {} }
}
module.exports = { withTransaction, withRetry, isDuplicateKeyError, duplicateKeyDetails }
