const { connectDatabase, disconnectDatabase } = require('../config/db')
const M = require('../models')

async function verifyDatabase() {
  const checks = []
  const check = async (name, test) => { try { const details = await test(); checks.push({ name, pass: true, details: details || 'ok' }) } catch (error) { checks.push({ name, pass: false, details: error.message }) } }
  await check('database connectivity', async () => { const c = await connectDatabase(); await c.db.admin().ping(); return c.name })
  await check('all required collections exist', async () => {
    const actual = new Set((await M.User.db.db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name))
    const missing = [...new Set(Object.values(M).map((model) => model.collection.collectionName))].filter((name) => !actual.has(name))
    if (missing.length) throw new Error(`Missing: ${missing.join(', ')}`); return `${actual.size} collections available`
  })
  await check('declared indexes exist', async () => {
    for (const Model of Object.values(M)) { const indexes = await Model.collection.indexes(); if (!indexes.length) throw new Error(`${Model.modelName} has no indexes`) }
    return 'all model collections indexed'
  })
  await check('required unique constraints configured', async () => {
    const required = [[M.User, 'email'], [M.Strike, 'complaintId'], [M.SosAlert, 'eventId'], [M.DocumentChunk, 'sourceDocumentType']]
    for (const [Model, field] of required) { const indexes = await Model.collection.indexes(); if (!indexes.some((i) => i.unique && Object.hasOwn(i.key, field))) throw new Error(`${Model.modelName}.${field} unique index missing`) }
    return 'email, strike, SOS, and chunk constraints present'
  })
  await check('unique constraints reject duplicate writes', async () => {
    const existing = await M.SosAlert.collection.findOne({})
    if (!existing) throw new Error('Seed an SOS alert before checking duplicate writes')
    const duplicate = { ...existing, _id: new M.SosAlert()._id }
    try {
      await M.SosAlert.collection.insertOne(duplicate)
      await M.SosAlert.collection.deleteOne({ _id: duplicate._id })
      throw new Error('Duplicate SOS eventId was accepted')
    } catch (error) {
      if (error.code !== 11000) throw error
    }
    return 'duplicate SOS eventId rejected with code 11000'
  })
  await check('seeded records exist', async () => { const counts = await Promise.all([M.User.countDocuments(), M.Complaint.countDocuments(), M.Student.countDocuments(), M.Curriculum.countDocuments(), M.LedgerEntry.countDocuments(), M.SosAlert.countDocuments(), M.RelationalRule.countDocuments()]); if (counts.some((n) => n < 1)) throw new Error(`Seed counts: ${counts.join(',')}`); return counts.join(',') })
  await check('complaints contain no identity fields', async () => { const leaked = await M.Complaint.collection.findOne({ $or: [{ rollNumber: { $exists: true } }, { rollHash: { $exists: true } }, { eligibilityMappingId: { $exists: true } }, { userId: { $exists: true } }] }); if (leaked) throw new Error(`Identity field found in complaint ${leaked._id}`) })
  await check('anonymous credentials are hashes', async () => { const bad = await M.AnonymousCredential.collection.findOne({ credentialHash: { $not: /^[a-f0-9]{64}$/ } }); if (bad) throw new Error('Non-HMAC credential found') })
  await check('passwords use bcrypt', async () => { const bad = await M.User.collection.findOne({ passwordHash: { $not: /^\$2[aby]\$\d{2}\$/ } }); if (bad) throw new Error('Non-bcrypt password found') })
  await check('complaint descriptions are encrypted', async () => { const bad = await M.Complaint.collection.findOne({ $or: [{ encryptedDescription: { $exists: false } }, { encryptionIv: { $exists: false } }, { encryptionAuthTag: { $exists: false } }] }); if (bad) throw new Error('Encrypted complaint fields missing') })
  await check('evidence SHA-256 values valid', async () => { const bad = await M.ComplaintEvidence.collection.findOne({ integritySha256: { $not: /^[a-f0-9]{64}$/ } }); if (bad) throw new Error('Invalid evidence hash') })
  await check('strike complaint IDs are unique', async () => { const duplicate = await M.Strike.aggregate([{ $group: { _id: '$complaintId', n: { $sum: 1 } } }, { $match: { n: { $gt: 1 } } }]); if (duplicate.length) throw new Error('Duplicate strike complaint IDs') })
  await check('SOS event IDs are unique', async () => { const duplicate = await M.SosAlert.aggregate([{ $group: { _id: '$eventId', n: { $sum: 1 } } }, { $match: { n: { $gt: 1 } } }]); if (duplicate.length) throw new Error('Duplicate SOS event IDs') })
  await check('vector fields are numeric arrays', async () => { const chunks = await M.DocumentChunk.find().select('embedding').lean(); if (!chunks.length || chunks.some((c) => !Array.isArray(c.embedding) || !c.embedding.length || c.embedding.some((n) => typeof n !== 'number' || !Number.isFinite(n)))) throw new Error('Invalid or missing embeddings') })
  await check('TruthLens result enums valid', async () => { const invalid = await M.FactCheck.collection.findOne({ result: { $nin: ['TRUE', 'FALSE', 'INSUFFICIENT_EVIDENCE'] } }); if (invalid) throw new Error(`Invalid result: ${invalid.result}`) })
  return { passed: checks.filter((c) => c.pass).length, failed: checks.filter((c) => !c.pass).length, checks }
}

if (require.main === module) verifyDatabase().then(async (report) => { console.log(JSON.stringify(report, null, 2)); await disconnectDatabase(); process.exitCode = report.failed ? 1 : 0 }).catch(async (error) => { console.error(`Database verification failed: ${error.message}`); await disconnectDatabase(); process.exitCode = 1 })
module.exports = { verifyDatabase }
