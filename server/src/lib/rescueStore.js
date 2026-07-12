const incidents = new Map()

const sanitize = (value = '') => String(value).trim().slice(0, 160)

const createIncident = (payload = {}) => {
  const eventId = sanitize(payload.eventId)
  if (!eventId) throw Object.assign(new Error('eventId is required'), { status: 400 })
  if (incidents.has(eventId)) return { incident: incidents.get(eventId), duplicate: true }

  const allowedLocations = ['Library', 'Playground', 'Corridor', 'Classroom', 'Canteen']
  const location = sanitize(payload.location)
  if (!allowedLocations.includes(location)) throw Object.assign(new Error('Choose a valid school location.'), { status: 400 })

  const incident = {
    eventId,
    location,
    note: sanitize(payload.note),
    testMode: Boolean(payload.testMode),
    status: 'active',
    createdAt: payload.createdAt || new Date().toISOString(),
    receivedAt: new Date().toISOString(),
    acknowledgedAt: null,
    acknowledgedBy: null,
    resolvedAt: null,
    resolvedBy: null,
    complaintId: null,
  }
  incidents.set(eventId, incident)
  return { incident, duplicate: false }
}

const updateIncident = (eventId, action, captain) => {
  const incident = incidents.get(eventId)
  if (!incident) throw Object.assign(new Error('SOS event not found.'), { status: 404 })
  if (!['Biltu', 'Miltu'].includes(captain)) throw Object.assign(new Error('Authorized captain required.'), { status: 403 })

  if (action === 'acknowledge' && incident.status === 'active') {
    incident.status = 'acknowledged'
    incident.acknowledgedAt = new Date().toISOString()
    incident.acknowledgedBy = captain
  } else if (action === 'resolve' && incident.status !== 'resolved') {
    incident.status = 'resolved'
    incident.resolvedAt = new Date().toISOString()
    incident.resolvedBy = captain
  }
  return incident
}

const convertToComplaint = (eventId) => {
  const incident = incidents.get(eventId)
  if (!incident) throw Object.assign(new Error('SOS event not found.'), { status: 404 })
  if (!incident.complaintId) incident.complaintId = `CMP-${eventId.slice(0, 8).toUpperCase()}`
  return incident
}

const listIncidents = () => [...incidents.values()].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))

module.exports = { createIncident, updateIncident, convertToComplaint, listIncidents }
