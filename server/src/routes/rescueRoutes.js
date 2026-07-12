const express = require('express')
const { createIncident, updateIncident, convertToComplaint, listIncidents } = require('../lib/rescueStore')

const router = express.Router()
const emit = (request, type, incident) => request.app.locals.broadcastRescue?.({ type, incident })

router.get('/', (_request, response) => response.json({ incidents: listIncidents() }))

router.post('/', (request, response, next) => {
  try {
    const result = createIncident(request.body)
    if (!result.duplicate) emit(request, 'sos:created', result.incident)
    response.status(result.duplicate ? 200 : 201).json(result)
  } catch (error) { next(error) }
})

router.patch('/:eventId', (request, response, next) => {
  try {
    const incident = updateIncident(request.params.eventId, request.body.action, request.body.captain)
    emit(request, `sos:${incident.status}`, incident)
    response.json({ incident })
  } catch (error) { next(error) }
})

router.post('/:eventId/complaint', (request, response, next) => {
  try {
    const incident = convertToComplaint(request.params.eventId)
    emit(request, 'sos:converted', incident)
    response.status(201).json({ incident, complaintId: incident.complaintId })
  } catch (error) { next(error) }
})

module.exports = router
