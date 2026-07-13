const express = require('express')
const { SosAlert } = require('../models/rescueFlare')
const { User } = require('../models/auth')
const { Complaint } = require('../models/shadowStrike')
const { encryptText } = require('../services/encryptionService')
const { createAnonymousReporterKey, createDuplicateFingerprint } = require('../services/hashingService')

const router = express.Router()
const emit = (request, type, incident) => request.app.locals.broadcastRescue?.({ type, incident })
const captainRole = (captain) => `CAPTAIN_${String(captain || '').toUpperCase()}`
const captainName = (user) => user?.role === 'CAPTAIN_MILTU' ? 'Miltu' : user?.role === 'CAPTAIN_BILTU' ? 'Biltu' : null
const publicIncident = (alert) => {
  const item = alert.toObject ? alert.toObject() : alert
  return {
    eventId: item.eventId, location: String(item.location).toLowerCase().replace(/^./, (c) => c.toUpperCase()), note: item.customDetails || '',
    testMode: Boolean(item.testMode), status: String(item.status).toLowerCase(), createdAt: item.clientCreatedAt,
    receivedAt: item.serverReceivedAt, acknowledgedAt: item.acknowledgedAt || null,
    acknowledgedBy: captainName(item.acknowledgedBy), resolvedAt: item.resolvedAt || null,
    resolvedBy: captainName(item.resolvedBy), complaintId: item.convertedComplaintId ? String(item.convertedComplaintId) : null,
  }
}

router.get('/', async (_request, response, next) => {
  try {
    const alerts = await SosAlert.find().populate('acknowledgedBy resolvedBy', 'role').sort({ clientCreatedAt: -1 }).lean()
    response.json({ incidents: alerts.map(publicIncident) })
  } catch (error) { next(error) }
})

router.post('/', async (request, response, next) => {
  try {
    const eventId = String(request.body.eventId || '').trim()
    const existing = await SosAlert.findOne({ eventId }).populate('acknowledgedBy resolvedBy', 'role')
    if (existing) return response.json({ incident: publicIncident(existing), duplicate: true })
    const location = String(request.body.location || '').trim().toUpperCase()
    if (!['LIBRARY', 'PLAYGROUND', 'CORRIDOR', 'CLASSROOM', 'CANTEEN'].includes(location)) return response.status(400).json({ error: 'Choose a valid school location.' })
    const alert = await SosAlert.create({
      eventId, anonymousReporterKey: createAnonymousReporterKey(`sos:${eventId}`), location,
      customDetails: String(request.body.note || '').trim().slice(0, 160), status: 'ACTIVE', priority: 3,
      clientCreatedAt: new Date(request.body.createdAt || Date.now()), connectionStateAtCreation: 'ONLINE', testMode: Boolean(request.body.testMode),
    })
    const incident = publicIncident(alert); emit(request, 'sos:created', incident)
    response.status(201).json({ incident, duplicate: false })
  } catch (error) { next(error) }
})

router.patch('/:eventId', async (request, response, next) => {
  if (!['Biltu', 'Miltu'].includes(request.body.captain)) return response.status(403).json({ error: 'Authorized captain required.' })
  try {
    const captain = await User.findOne({ role: captainRole(request.body.captain), isActive: true }).select('_id role')
    if (!captain) return response.status(403).json({ error: 'Authorized captain required.' })
    const now = new Date()
    const update = request.body.action === 'acknowledge'
      ? { status: 'ACKNOWLEDGED', acknowledgedAt: now, acknowledgedBy: captain._id }
      : request.body.action === 'resolve'
        ? { status: 'RESOLVED', resolvedAt: now, resolvedBy: captain._id }
        : null
    if (!update) return response.status(400).json({ error: 'Invalid SOS action.' })
    const alert = await SosAlert.findOneAndUpdate({ eventId: request.params.eventId }, { $set: update }, { returnDocument: 'after', runValidators: true }).populate('acknowledgedBy resolvedBy', 'role')
    if (!alert) return response.status(404).json({ error: 'SOS event not found.' })
    const incident = publicIncident(alert); emit(request, `sos:${incident.status}`, incident)
    response.json({ incident })
  } catch (error) { next(error) }
})

router.post('/:eventId/complaint', async (request, response, next) => {
  try {
    const alert = await SosAlert.findOne({ eventId: request.params.eventId })
    if (!alert) return response.status(404).json({ error: 'SOS event not found.' })
    if (!alert.convertedComplaintId) {
      const description = `SOS follow-up at ${alert.location}: ${alert.customDetails || 'Immediate assistance was requested.'}`
      const encrypted = encryptText(description)
      const complaint = await Complaint.create({
        anonymousReporterKey: createAnonymousReporterKey(`sos:${alert.eventId}`), category: 'SEAT_ABUSE',
        encryptedDescription: encrypted.encryptedText, encryptionIv: encrypted.iv, encryptionAuthTag: encrypted.authTag,
        descriptionFingerprint: createDuplicateFingerprint(`sos:${alert.eventId}`), status: 'SUBMITTED', incidentAt: alert.clientCreatedAt,
      })
      alert.convertedComplaintId = complaint._id; await alert.save()
    }
    const populated = await alert.populate('acknowledgedBy resolvedBy', 'role')
    const incident = publicIncident(populated); emit(request, 'sos:converted', incident)
    response.status(201).json({ incident, complaintId: incident.complaintId })
  } catch (error) { next(error) }
})

module.exports = router
