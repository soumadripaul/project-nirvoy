const roles = require('../../constants/roles')
const locations = require('../../constants/sosLocations')
const { Schema, objectId, hash, options, model } = require('../schemaHelpers')

const alertSchema = new Schema({ eventId: { type: String, required: true, match: /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i }, anonymousReporterKey: hash(), location: { type: String, enum: locations, required: true }, customDetails: { type: String, maxlength: 2000 }, status: { type: String, enum: ['QUEUED', 'ACTIVE', 'ACKNOWLEDGED', 'ESCALATED', 'RESOLVED', 'CANCELLED'], default: 'QUEUED' }, priority: { type: Number, min: 1, max: 5, default: 3 }, clientCreatedAt: { type: Date, required: true }, serverReceivedAt: { type: Date, default: Date.now }, acknowledgedAt: Date, resolvedAt: Date, acknowledgedBy: objectId('User'), resolvedBy: objectId('User'), resolutionNote: { type: String, maxlength: 2000 }, connectionStateAtCreation: { type: String, enum: ['ONLINE', 'OFFLINE', 'DEGRADED'], required: true }, convertedComplaintId: objectId('Complaint'), testMode: { type: Boolean, default: false } }, options('sos_alerts'))
alertSchema.index({ eventId: 1 }, { unique: true }); alertSchema.index({ status: 1, priority: -1, serverReceivedAt: 1 }); alertSchema.index({ location: 1, createdAt: -1 })

const acknowledgementSchema = new Schema({ sosAlertId: objectId('SosAlert', true), captainId: objectId('User', true), captainRole: { type: String, enum: roles, required: true }, acknowledgementType: { type: String, enum: ['RECEIVED', 'RESPONDING', 'ARRIVED'], required: true }, acknowledgedAt: { type: Date, default: Date.now }, deviceIdHash: hash() }, options('sos_acknowledgements', { timestamps: false }))
acknowledgementSchema.index({ sosAlertId: 1, captainId: 1, acknowledgementType: 1 }, { unique: true })

const syncSchema = new Schema({ eventId: { type: String, required: true }, clientIdHash: hash(), syncAttempt: { type: Number, min: 1, default: 1 }, requestHash: hash(), syncStatus: { type: String, enum: ['RECEIVED', 'CREATED', 'DUPLICATE', 'FAILED'], required: true }, firstReceivedAt: { type: Date, default: Date.now }, lastReceivedAt: { type: Date, default: Date.now } }, options('sos_sync_records', { timestamps: false }))
syncSchema.index({ eventId: 1, clientIdHash: 1 }, { unique: true }); syncSchema.index({ requestHash: 1 })

const deviceSchema = new Schema({ captainId: objectId('User', true), deviceIdHash: hash(), socketRoom: { type: String, required: true }, pushSubscription: { type: Schema.Types.Mixed, select: false }, lastConnectedAt: Date, active: { type: Boolean, default: true } }, options('captain_devices'))
deviceSchema.index({ captainId: 1, deviceIdHash: 1 }, { unique: true }); deviceSchema.index({ socketRoom: 1, active: 1 })

const escalationSchema = new Schema({ sosAlertId: objectId('SosAlert', true), escalationLevel: { type: Number, required: true, min: 1, max: 10 }, triggeredAt: { type: Date, default: Date.now }, reason: { type: String, required: true }, notifiedRoles: [{ type: String, enum: roles }], resolvedAt: Date }, options('sos_escalations', { timestamps: false }))
escalationSchema.index({ sosAlertId: 1, escalationLevel: 1 }, { unique: true })

const historySchema = new Schema({ date: { type: Date, required: true }, totalAlerts: { type: Number, min: 0, default: 0 }, acknowledgedAlerts: { type: Number, min: 0, default: 0 }, resolvedAlerts: { type: Number, min: 0, default: 0 }, averageAcknowledgementTimeMs: { type: Number, min: 0, default: 0 }, averageResolutionTimeMs: { type: Number, min: 0, default: 0 }, locationBreakdown: { type: Map, of: Number, default: {} }, generatedAt: { type: Date, default: Date.now } }, options('sos_history_snapshots', { timestamps: false }))
historySchema.index({ date: 1 }, { unique: true })

module.exports = { SosAlert: model('SosAlert', alertSchema), SosAcknowledgement: model('SosAcknowledgement', acknowledgementSchema), SosSyncRecord: model('SosSyncRecord', syncSchema), CaptainDevice: model('CaptainDevice', deviceSchema), SosEscalation: model('SosEscalation', escalationSchema), SosHistorySnapshot: model('SosHistorySnapshot', historySchema) }
