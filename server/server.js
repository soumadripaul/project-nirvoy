const path = require('path')
require('dotenv').config({ path: path.join(__dirname, '.env') })
const mongoose = require('mongoose')
const connectDB = require("./config/db");
const app = require('./src/app')
const { port } = require('./src/config')
const attachRescueSocket = require('./src/realtime/rescueSocket')

let server
async function start() {
  await connectDB()
  server = app.listen(port, () => console.log(`Server is running on port ${port}`))
  attachRescueSocket(server, app)
}

async function shutdown(signal) {
  console.log(`${signal} received; shutting down`)
  if (server) await new Promise((resolve) => server.close(resolve))
  if (mongoose.connection.readyState) await mongoose.disconnect()
}

process.on('SIGINT', () => shutdown('SIGINT').then(() => process.exit(0)))
process.on('SIGTERM', () => shutdown('SIGTERM').then(() => process.exit(0)))

start().catch((error) => { console.error(`Server startup failed: ${error.message}`); process.exitCode = 1 })

