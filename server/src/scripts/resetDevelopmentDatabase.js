const { connectDatabase, disconnectDatabase } = require('../config/db')
const { initializeDatabase } = require('./initializeDatabase')
const { seedDatabase } = require('./seedDatabase')

async function resetDevelopmentDatabase() {
  if (process.env.NODE_ENV !== 'development') throw new Error('Database reset is allowed only when NODE_ENV=development')
  if (process.env.ALLOW_DATABASE_RESET !== 'true') throw new Error('Set ALLOW_DATABASE_RESET=true to confirm the development reset')
  const connection = await connectDatabase()
  const configuredName = process.env.MONGODB_DB_NAME || 'nirvoy'
  if (connection.name !== configuredName || /prod(uction)?/i.test(connection.name)) throw new Error(`Refusing to reset unsafe database name: ${connection.name}`)
  await connection.dropDatabase()
  await initializeDatabase({ disconnect: false })
  const report = await seedDatabase({ disconnect: false })
  await disconnectDatabase()
  return report
}

if (require.main === module) resetDevelopmentDatabase().then((report) => console.log(JSON.stringify({ reset: true, ...report }, null, 2))).catch(async (error) => { console.error(`Development reset failed: ${error.message}`); await disconnectDatabase(); process.exitCode = 1 })
module.exports = { resetDevelopmentDatabase }
