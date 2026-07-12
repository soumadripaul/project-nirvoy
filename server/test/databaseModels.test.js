const assert = require('assert')
const { connectDatabase, disconnectDatabase } = require('../src/config/db')
const models = require('../src/models')
const { encryptText, decryptText } = require('../src/services/encryptionService')

process.env.DATA_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString('base64')

;(async () => {
  const encrypted = encryptText('database layer secret')
  assert.strictEqual(decryptText(encrypted.encryptedText, encrypted.iv, encrypted.authTag), 'database layer secret')
  assert.strictEqual(new Set(Object.values(models).map((m) => m.collection.collectionName)).size, 43)
  assert(models.User.schema.indexes().some(([key, options]) => key.email === 1 && options.unique))
  assert(models.AnonymousCredential.schema.indexes().some(([key, options]) => key.expiresAt === 1 && options.expireAfterSeconds === 0))
  assert(models.Strike.schema.indexes().some(([key, options]) => key.complaintId === 1 && options.unique))
  assert(models.SosAlert.schema.indexes().some(([key, options]) => key.eventId === 1 && options.unique))
  assert(models.DocumentChunk.schema.path('embedding'))
  assert.deepStrictEqual(models.FactCheck.schema.path('result').enumValues, ['TRUE', 'FALSE', 'INSUFFICIENT_EVIDENCE'])

  const insufficientEvidenceCheck = new models.FactCheck({
    claim: 'A claim without enough evidence',
    normalizedClaim: 'a claim without enough evidence',
    result: 'INSUFFICIENT_EVIDENCE',
    confidence: 0.1,
    confidenceExplanation: 'The retrieved evidence did not meet the threshold.',
    rulebookVersion: 'demo-1',
    insufficientEvidenceReason: 'No matching authoritative rule was retrieved.'
  })
  assert.strictEqual(await insufficientEvidenceCheck.validate(), undefined)

  await connectDatabase()
  try {
    const saved = await models.FactCheck.findOneAndUpdate(
      { claim: 'upsert-validation-regression' },
      {
        $set: {
          claim: 'upsert-validation-regression',
          normalizedClaim: 'upsert validation regression',
          result: 'INSUFFICIENT_EVIDENCE',
          confidence: 0.1,
          confidenceExplanation: 'The retrieved evidence did not meet the threshold.',
          rulebookVersion: 'demo-1',
          insufficientEvidenceReason: 'No matching authoritative rule was retrieved.'
        }
      },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
    )
    assert(saved)
  } finally {
    await disconnectDatabase()
  }

  const json = new models.User({ fullName: 'Test', email: 'test@example.com', passwordHash: 'hidden', role: 'STUDENT' }).toJSON()
  assert(!Object.hasOwn(json, 'passwordHash'))
  console.log('database model, index, encryption, enum, and serialization checks passed')
})().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
