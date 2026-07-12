require('dotenv').config()
const app = require('./src/app')
const { port } = require('./src/config')
const http = require('http')
const attachRescueSocket = require('./src/realtime/rescueSocket')

const server = http.createServer(app)
attachRescueSocket(server, app)

if (require.main === module) {
  server.listen(port, () => console.log(`Nirvoy API + RescueFlare socket listening on http://localhost:${port}`))
}

module.exports = app
