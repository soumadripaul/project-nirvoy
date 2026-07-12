const roles = require('../../constants/roles')
const missions = require('../../constants/missionTypes')
const { Schema, objectId, hash, options, model } = require('../schemaHelpers')

const userSchema = new Schema({
  fullName: { type: String, required: true, trim: true, maxlength: 150 },
  email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254, match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
  passwordHash: { type: String, required: true, select: false }, role: { type: String, enum: roles, required: true },
  isActive: { type: Boolean, default: true }, lastLoginAt: Date, passwordChangedAt: { type: Date, default: Date.now },
}, options('users'))
userSchema.index({ email: 1 }, { unique: true })

const identitySchema = new Schema({
  rollHash: { type: String, required: true, select: false }, rollFingerprint: { ...hash(), select: false },
  secretRollFingerprint: { ...hash(false), select: false }, privateAccessCodeHash: { type: String, select: false },
  encryptedRollReference: { type: String, select: false }, classCode: { type: String, required: true, trim: true, uppercase: true },
  department: { type: String, required: true, trim: true, uppercase: true }, academicSession: { type: String, required: true, trim: true },
  eligibilityStatus: { type: String, enum: ['ELIGIBLE', 'INELIGIBLE', 'SUSPENDED'], default: 'ELIGIBLE' },
  credentialVersion: { type: Number, default: 1, min: 1 }, isRevoked: { type: Boolean, default: false }, lastCredentialIssuedAt: Date,
}, options('student_identity_mappings'))
identitySchema.index({ rollFingerprint: 1, classCode: 1, academicSession: 1 }, { unique: true })
identitySchema.index({ secretRollFingerprint: 1 }, { unique: true, sparse: true })

const refreshTokenSchema = new Schema({
  userId: objectId('User', true), tokenHash: { ...hash(), select: false }, deviceInfo: { type: String, maxlength: 500 }, ipHash: hash(false),
  expiresAt: { type: Date, required: true }, revokedAt: Date, replacedByTokenHash: { ...hash(false), select: false },
}, options('refresh_tokens', { timestamps: { createdAt: true, updatedAt: false } }))
refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })
refreshTokenSchema.index({ tokenHash: 1 }, { unique: true })

const auditLogSchema = new Schema({
  actorId: objectId('User'), actorRole: { type: String, enum: roles }, action: { type: String, required: true, trim: true },
  targetCollection: { type: String, required: true }, targetId: Schema.Types.ObjectId, mission: { type: String, enum: missions, required: true },
  metadata: { type: Schema.Types.Mixed, default: {} }, ipHash: hash(false), userAgent: { type: String, maxlength: 1000 },
}, options('audit_logs', { timestamps: { createdAt: true, updatedAt: false } }))
auditLogSchema.index({ actorId: 1, createdAt: -1 }); auditLogSchema.index({ targetCollection: 1, targetId: 1 })

const settingSchema = new Schema({
  key: { type: String, required: true, trim: true, lowercase: true }, value: { type: Schema.Types.Mixed, required: true },
  description: { type: String, required: true, trim: true }, category: { type: String, required: true, trim: true, uppercase: true },
  isPublic: { type: Boolean, default: false }, updatedBy: objectId('User'),
}, options('system_settings'))
settingSchema.index({ key: 1 }, { unique: true })

module.exports = { User: model('User', userSchema), StudentIdentityMapping: model('StudentIdentityMapping', identitySchema), RefreshToken: model('RefreshToken', refreshTokenSchema), AuditLog: model('AuditLog', auditLogSchema), SystemSetting: model('SystemSetting', settingSchema) }
