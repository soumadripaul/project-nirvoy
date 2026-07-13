const categories = require('../../constants/complaintCategories')
const statuses = require('../../constants/complaintStatuses')
const { Schema, objectId, hash, options, model } = require('../schemaHelpers')

const credentialSchema = new Schema({ credentialHash: { ...hash(), select: false }, eligibilityMappingId: objectId('StudentIdentityMapping', true), credentialVersion: { type: Number, required: true, min: 1 }, issuedAt: { type: Date, default: Date.now }, expiresAt: { type: Date, required: true }, revokedAt: Date, usageCount: { type: Number, default: 0, min: 0 }, submissionQuota: { type: Number, default: 3, min: 1, max: 100 }, quotaWindowStartedAt: { type: Date, default: Date.now }, lastUsedAt: Date }, options('anonymous_credentials', { timestamps: false }))
credentialSchema.index({ credentialHash: 1 }, { unique: true }); credentialSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); credentialSchema.index({ eligibilityMappingId: 1, credentialVersion: 1 })

const complaintSchema = new Schema({
  anonymousReporterKey: hash(), category: { type: String, enum: categories, required: true }, encryptedDescription: { type: String, required: true, select: false }, encryptionIv: { type: String, required: true, select: false }, encryptionAuthTag: { type: String, required: true, select: false }, descriptionFingerprint: hash(),
  incidentAt: Date,
  status: { type: String, enum: statuses, default: 'SUBMITTED' }, duplicateOf: objectId('Complaint'), duplicateScore: { type: Number, min: 0, max: 1 }, truthLensCheckIds: [{ type: String, trim: true }], submittedAt: { type: Date, default: Date.now }, reviewedAt: Date, verifiedAt: Date, rejectedAt: Date, rejectionReasonCode: { type: String, trim: true }, strikeIssued: { type: Boolean, default: false }, strikeId: objectId('Strike'), softDeleted: { type: Boolean, default: false },
}, options('complaints'))
complaintSchema.index({ category: 1, status: 1, submittedAt: -1 }); complaintSchema.index({ descriptionFingerprint: 1 }); complaintSchema.index({ strikeIssued: 1, status: 1 }); complaintSchema.index({ submittedAt: -1 })

const evidenceSchema = new Schema({ complaintId: objectId('Complaint', true), cloudinaryPublicId: { type: String, required: true }, secureUrl: { type: String, required: true, match: /^https:\/\// }, resourceType: { type: String, enum: ['image', 'video', 'raw'], required: true }, originalFormat: String, sanitizedFormat: { type: String, required: true }, fileSize: { type: Number, required: true, min: 1 }, width: { type: Number, min: 1 }, height: { type: Number, min: 1 }, exifRemoved: { type: Boolean, required: true, validate: { validator: Boolean, message: 'Evidence must have EXIF removed' } }, integritySha256: hash(), uploadedAt: { type: Date, default: Date.now }, deletedAt: Date }, options('complaint_evidence', { timestamps: false }))
evidenceSchema.index({ complaintId: 1, uploadedAt: -1 }); evidenceSchema.index({ cloudinaryPublicId: 1 }, { unique: true })

const reviewSchema = new Schema({ complaintId: objectId('Complaint', true), reviewerId: objectId('User', true), decision: { type: String, enum: ['APPROVE', 'REJECT', 'MARK_DUPLICATE', 'REQUEST_MORE_REVIEW'], required: true }, reason: { type: String, required: true, maxlength: 1000 }, internalNotes: { type: String, select: false, maxlength: 5000 }, reviewedAt: { type: Date, default: Date.now } }, options('complaint_reviews', { timestamps: false }))
reviewSchema.index({ complaintId: 1, reviewedAt: -1 })

const strikeSchema = new Schema({ complaintId: objectId('Complaint', true), strikeNumber: { type: Number, required: true, min: 1 }, issuedBy: objectId('User', true), issuedAt: { type: Date, default: Date.now }, transactionKey: { type: String, required: true }, active: { type: Boolean, default: true }, reversedAt: Date, reversalReason: String }, options('strikes', { timestamps: false }))
strikeSchema.index({ complaintId: 1 }, { unique: true }); strikeSchema.index({ transactionKey: 1 }, { unique: true }); strikeSchema.index({ strikeNumber: 1 }, { unique: true })

const impeachmentSchema = new Schema({ targetKey: { type: String, required: true }, warningCount: { type: Number, default: 0, min: 0 }, maximumWarnings: { type: Number, default: 3, min: 1 }, strikesLeft: { type: Number, default: 3, min: 0 }, isImpeached: { type: Boolean, default: false }, impeachedAt: Date, version: { type: Number, default: 0, min: 0 } }, options('impeachment_states'))
impeachmentSchema.index({ targetKey: 1 }, { unique: true }); impeachmentSchema.set('optimisticConcurrency', true)

const analyticsSchema = new Schema({ date: { type: Date, required: true }, categoryCounts: { type: Map, of: Number, default: {} }, verifiedCount: { type: Number, min: 0, default: 0 }, rejectedCount: { type: Number, min: 0, default: 0 }, duplicateCount: { type: Number, min: 0, default: 0 }, strikeCount: { type: Number, min: 0, default: 0 }, generatedAt: { type: Date, default: Date.now } }, options('complaint_analytics_snapshots', { timestamps: false }))
analyticsSchema.index({ date: 1 }, { unique: true })

module.exports = { AnonymousCredential: model('AnonymousCredential', credentialSchema), Complaint: model('Complaint', complaintSchema), ComplaintEvidence: model('ComplaintEvidence', evidenceSchema), ComplaintReview: model('ComplaintReview', reviewSchema), Strike: model('Strike', strikeSchema), ImpeachmentState: model('ImpeachmentState', impeachmentSchema), ComplaintAnalyticsSnapshot: model('ComplaintAnalyticsSnapshot', analyticsSchema) }
