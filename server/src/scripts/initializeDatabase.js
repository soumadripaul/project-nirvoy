const { connectDatabase, disconnectDatabase } = require('../config/db')
const models = require('../models')
const { validateEnv } = require('../config/env')

const defaultFoods = [
  { name: 'Singara', aliases: ['samosa'], servingSize: '1 piece', caloriesPerServing: 180, editable: true, sourceNote: 'Development estimate; replace with an approved nutrition source', active: true },
  { name: 'Jhalmuri', aliases: ['muri mix'], servingSize: '1 packet', caloriesPerServing: 250, editable: true, sourceNote: 'Development estimate; replace with an approved nutrition source', active: true },
  { name: 'Banana', aliases: ['kola'], servingSize: '1 medium fruit', caloriesPerServing: 105, editable: true, sourceNote: 'Generic nutrition estimate', active: true },
]
const defaultRules = [
  { ruleCode: 'SAFETY-001', title: 'Corporal punishment is prohibited', normalizedTitle: 'corporal punishment is prohibited', claimPatterns: ['teachers may physically punish students'], exactKeywords: ['corporal punishment', 'physical punishment'], ruleText: 'Corporal punishment and physical abuse of students are prohibited.', ruleOutcome: 'FALSE', section: 'Student Safety', pageNumber: 4, version: 'demo-1', effectiveFrom: new Date('2026-01-01'), active: true },
  { ruleCode: 'FIN-001', title: 'Receipts are required for payments', normalizedTitle: 'receipts are required for payments', claimPatterns: ['school payments require a receipt'], exactKeywords: ['receipt', 'payment'], ruleText: 'An official receipt must be issued for every payment collected by the school.', ruleOutcome: 'TRUE', section: 'Financial Conduct', pageNumber: 8, version: 'demo-1', effectiveFrom: new Date('2026-01-01'), active: true },
  { ruleCode: 'LIB-001', title: 'Library access depends on opening hours', normalizedTitle: 'library access depends on opening hours', claimPatterns: ['students can always use the library'], exactKeywords: ['library', 'opening hours'], ruleText: 'Students may use the library during published opening hours, subject to supervised-access rules.', ruleOutcome: 'CONDITIONAL', section: 'Facilities', pageNumber: 12, version: 'demo-1', effectiveFrom: new Date('2026-01-01'), active: true },
]

async function upsertDefaults() {
  let created = 0; let skipped = 0
  const upsert = async (Model, filter, update) => {
    const result = await Model.updateOne(filter, { $setOnInsert: update }, { upsert: true })
    if (result.upsertedCount) created += 1; else skipped += 1
  }
  await upsert(models.SystemSetting, { key: 'complaint.categories' }, { key: 'complaint.categories', value: require('../constants/complaintCategories'), description: 'Supported anonymous complaint categories', category: 'SHADOW_STRIKE', isPublic: true })
  await upsert(models.SystemSetting, { key: 'sos.locations' }, { key: 'sos.locations', value: require('../constants/sosLocations'), description: 'Supported SOS locations', category: 'RESCUE_FLARE', isPublic: true })
  await upsert(models.SystemSetting, { key: 'auth.roles' }, { key: 'auth.roles', value: require('../constants/roles'), description: 'Supported authorization roles', category: 'AUTH', isPublic: false })
  for (const food of defaultFoods) await upsert(models.FoodCatalog, { name: food.name }, food)
  for (const rule of defaultRules) await upsert(models.RelationalRule, { ruleCode: rule.ruleCode, version: rule.version }, rule)
  await upsert(models.ConversionRate, { currency: 'BDT', effectiveFrom: new Date('2026-01-01') }, { currency: 'BDT', cricketBatPrice: 2500, jhalmuriPacketPrice: 30, effectiveFrom: new Date('2026-01-01') })
  await upsert(models.ImpeachmentState, { targetKey: 'default' }, { targetKey: 'default', warningCount: 0, maximumWarnings: 3, strikesLeft: 3, isImpeached: false, version: 0 })
  return { created, skipped }
}

async function initializeDatabase({ disconnect = true } = {}) {
  validateEnv()
  const report = { database: '', initializedCollections: [], validatorsApplied: 0, indexes: 0, seeded: 0, skipped: 0, errors: [] }
  try {
    const connection = await connectDatabase(); report.database = connection.name
    for (const Model of Object.values(models)) {
      const collectionName = Model.collection.collectionName
      const validator = { $jsonSchema: Model.schema.toJSONSchema({ useBsonType: true }) }
      try {
        const exists = await connection.db.listCollections({ name: collectionName }, { nameOnly: true }).hasNext()
        if (exists) await connection.db.command({ collMod: collectionName, validator, validationLevel: 'moderate', validationAction: 'error' })
        else await connection.db.createCollection(collectionName, { validator, validationLevel: 'moderate', validationAction: 'error' })
        report.initializedCollections.push(collectionName); report.validatorsApplied += 1
      } catch (error) {
        report.errors.push(`${Model.modelName} collection/validator: ${error.message}`)
      }
      try { const before = await Model.collection.indexes(); await Model.createIndexes(); const after = await Model.collection.indexes(); report.indexes += Math.max(0, after.length - before.length) } catch (error) { report.errors.push(`${Model.modelName} indexes: ${error.message}`) }
    }
    const seeded = await upsertDefaults(); report.seeded = seeded.created; report.skipped = seeded.skipped
    return report
  } finally { if (disconnect) await disconnectDatabase() }
}

if (require.main === module) initializeDatabase().then((report) => { console.log(JSON.stringify(report, null, 2)); process.exitCode = report.errors.length ? 1 : 0 }).catch((error) => { console.error(`Database initialization failed: ${error.message}`); process.exitCode = 1 })
module.exports = { initializeDatabase, defaultFoods, defaultRules }
