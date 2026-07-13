const { Schema, objectId, options, model } = require('../schemaHelpers')
const jobs = ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED']

const ruleSchema = new Schema({ ruleCode: { type: String, required: true, uppercase: true, trim: true }, title: { type: String, required: true }, normalizedTitle: { type: String, required: true }, claimPatterns: [{ type: String, required: true }], exactKeywords: [{ type: String, lowercase: true }], ruleText: { type: String, required: true }, ruleOutcome: { type: String, enum: ['TRUE', 'FALSE', 'CONDITIONAL'], required: true }, section: { type: String, required: true }, pageNumber: { type: Number, required: true, min: 1 }, version: { type: String, required: true }, effectiveFrom: { type: Date, required: true }, effectiveTo: Date, active: { type: Boolean, default: true } }, options('relational_rules'))
ruleSchema.index({ ruleCode: 1, version: 1 }, { unique: true }); ruleSchema.index({ normalizedTitle: 1, active: 1 }); ruleSchema.index({ exactKeywords: 1 })

const rulebookSchema = new Schema({ title: { type: String, required: true }, version: { type: String, required: true }, sourceFileUrl: { type: String, required: true, match: /^https:\/\// }, cloudinaryPublicId: { type: String, required: true }, effectiveFrom: { type: Date, required: true }, effectiveTo: Date, processingStatus: { type: String, enum: jobs, default: 'PENDING' }, uploadedBy: objectId('User', true), active: { type: Boolean, default: true } }, options('rulebooks'))
rulebookSchema.index({ title: 1, version: 1 }, { unique: true }); rulebookSchema.index({ cloudinaryPublicId: 1 }, { unique: true })

const factCheckSchema = new Schema({ claim: { type: String, required: true }, normalizedClaim: { type: String, required: true }, decomposedClaims: [String], result: { type: String, enum: ['TRUE', 'FALSE', 'INSUFFICIENT_EVIDENCE'], required: true }, confidence: { type: Number, required: true, min: 0, max: 1 }, confidenceExplanation: { type: String, required: true }, contradictionScore: { type: Number, min: 0, max: 1 }, retrievalScore: { type: Number, min: 0, max: 1 }, matchedRelationalRuleIds: [{ type: Schema.Types.ObjectId, ref: 'RelationalRule' }], retrievedChunkIds: [{ type: Schema.Types.ObjectId, ref: 'DocumentChunk' }], exactQuotation: { type: String }, rulebookVersion: { type: String, required: true }, sourceSection: String, sourcePage: { type: Number, min: 1 }, insufficientEvidenceReason: { type: String }, requestedBy: objectId('User'), attachedComplaintId: objectId('Complaint') }, options('fact_checks', { timestamps: { createdAt: true, updatedAt: false } }))

factCheckSchema.pre('validate', function validateFactCheckRequirements(next) {
  const result = this.result
  const hasExactQuotation = typeof this.exactQuotation === 'string' && this.exactQuotation.trim().length > 0
  const hasReason = typeof this.insufficientEvidenceReason === 'string' && this.insufficientEvidenceReason.trim().length > 0

  if (result === 'INSUFFICIENT_EVIDENCE') {
    if (!hasReason) {
      return next(new Error('insufficientEvidenceReason is required when result is INSUFFICIENT_EVIDENCE'))
    }
    if (hasExactQuotation) {
      return next(new Error('exactQuotation must be omitted when result is INSUFFICIENT_EVIDENCE'))
    }
  } else {
    if (!hasExactQuotation) {
      return next(new Error('exactQuotation is required for non-insufficient evidence results'))
    }
    if (hasReason) {
      return next(new Error('insufficientEvidenceReason must be omitted for non-insufficient evidence results'))
    }
  }

  next()
})
factCheckSchema.index({ normalizedClaim: 1 }); factCheckSchema.index({ result: 1, createdAt: -1 }); factCheckSchema.index({ rulebookVersion: 1, createdAt: -1 })

const ingestionSchema = new Schema({ rulebookId: objectId('Rulebook', true), status: { type: String, enum: jobs, default: 'PENDING' }, totalPages: { type: Number, min: 0, default: 0 }, totalChunks: { type: Number, min: 0, default: 0 }, embeddingModel: { type: String, required: true }, embeddingVersion: { type: String, required: true }, errorMessage: String, startedAt: Date, completedAt: Date }, options('rule_ingestion_jobs'))
ingestionSchema.index({ rulebookId: 1, createdAt: -1 })

const regenerationSchema = new Schema({ rulebookId: objectId('Rulebook', true), previousEmbeddingVersion: { type: String, required: true }, newEmbeddingVersion: { type: String, required: true }, status: { type: String, enum: jobs, default: 'PENDING' }, processedChunks: { type: Number, min: 0, default: 0 }, failedChunks: { type: Number, min: 0, default: 0 }, startedAt: Date, completedAt: Date }, options('embedding_regeneration_jobs'))
regenerationSchema.index({ rulebookId: 1, newEmbeddingVersion: 1 }, { unique: true })

const embeddingDocumentSchema = new Schema({
  text: { type: String, required: true },
  embedding: [{ type: Number, required: true }],
  metadata: { type: Schema.Types.Mixed, default: {} },
}, options('truthlens_embeddings'))
embeddingDocumentSchema.index({ text: 1 })

module.exports = {
  RelationalRule: model('RelationalRule', ruleSchema),
  Rulebook: model('Rulebook', rulebookSchema),
  FactCheck: model('FactCheck', factCheckSchema),
  RuleIngestionJob: model('RuleIngestionJob', ingestionSchema),
  EmbeddingRegenerationJob: model('EmbeddingRegenerationJob', regenerationSchema),
  TruthLensEmbedding: model('TruthLensEmbedding', embeddingDocumentSchema),
}
