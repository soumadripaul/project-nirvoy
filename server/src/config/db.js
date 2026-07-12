const mongoose = require('mongoose')
const { validateEnv } = require('./env')

async function connectDatabase() {
  validateEnv(['MONGODB_URI'])
  if (mongoose.connection.readyState === 1) return mongoose.connection
  mongoose.set('strictQuery', true)
  await mongoose.connect(process.env.MONGODB_URI, {
    dbName: process.env.MONGODB_DB_NAME || 'nirvoy',
    serverSelectionTimeoutMS: 10000,
    maxPoolSize: 20,
  })
  return mongoose.connection
}

async function disconnectDatabase() {
  if (mongoose.connection.readyState) await mongoose.disconnect()
}

module.exports = { connectDatabase, disconnectDatabase }
