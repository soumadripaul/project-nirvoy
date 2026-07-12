const { WebSocketServer, WebSocket } = require('ws')

const attachRescueSocket = (server, app) => {
  const wss = new WebSocketServer({ noServer: true })
  const captainToken = process.env.RESCUE_CAPTAIN_TOKEN || 'NIRVOY-CAPTAIN-DEMO'

  server.on('upgrade', (request, socket, head) => {
    const url = new URL(request.url, 'http://localhost')
    if (url.pathname !== '/ws/rescue') return socket.destroy()
    const role = url.searchParams.get('role') || 'observer'
    const captain = url.searchParams.get('captain')
    const token = url.searchParams.get('token')
    const authorized = role === 'observer' || (role === 'captain' && ['Biltu', 'Miltu'].includes(captain) && token === captainToken)
    if (!authorized) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n')
      return socket.destroy()
    }
    wss.handleUpgrade(request, socket, head, (ws) => {
      ws.room = role === 'captain' ? 'captains' : 'observers'
      ws.captain = captain
      wss.emit('connection', ws)
    })
  })

  const broadcast = (message) => {
    const encoded = JSON.stringify(message)
    wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN && ['captains', 'observers'].includes(client.room)) client.send(encoded)
    })
  }
  app.locals.broadcastRescue = broadcast
  return wss
}

module.exports = attachRescueSocket
