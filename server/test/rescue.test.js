const assert = require('assert')
const http = require('http')
const WebSocket = require('ws')
const app = require('../src/app')
const attachRescueSocket = require('../src/realtime/rescueSocket')

const server = http.createServer(app)
attachRescueSocket(server, app)

server.listen(0, '127.0.0.1', async () => {
  const port = server.address().port
  const base = `http://127.0.0.1:${port}/api/rescue`
  const socket = new WebSocket(`ws://127.0.0.1:${port}/ws/rescue?role=captain&captain=Biltu&token=NIRVOY-CAPTAIN-DEMO`)
  await new Promise((resolve, reject) => { socket.once('open', resolve); socket.once('error', reject) })

  const eventId = `integration-${Date.now()}`
  const delivered = new Promise((resolve) => socket.once('message', (data) => resolve(JSON.parse(data))))
  const created = await fetch(base, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ eventId, location: 'Canteen', note: 'Test event', testMode: true }) })
  assert.equal(created.status, 201)
  const broadcast = await delivered
  assert.equal(broadcast.type, 'sos:created')
  assert.equal(broadcast.incident.eventId, eventId)

  const duplicate = await fetch(base, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ eventId, location: 'Canteen' }) })
  assert.equal(duplicate.status, 200)
  assert.equal((await duplicate.json()).duplicate, true)

  const acknowledged = await fetch(`${base}/${eventId}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'acknowledge', captain: 'Biltu' }) }).then((response) => response.json())
  assert.equal(acknowledged.incident.status, 'acknowledged')
  const resolved = await fetch(`${base}/${eventId}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'resolve', captain: 'Miltu' }) }).then((response) => response.json())
  assert.equal(resolved.incident.status, 'resolved')
  const complaint = await fetch(`${base}/${eventId}/complaint`, { method: 'POST' }).then((response) => response.json())
  assert.match(complaint.complaintId, /^CMP-/)

  socket.close(); server.close()
  console.log('RescueFlare WebSocket, idempotency, captain workflow, and conversion checks passed')
})
