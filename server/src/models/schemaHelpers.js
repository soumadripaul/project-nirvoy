const mongoose = require('mongoose')
const { Schema } = mongoose

const objectId = (ref, required = false) => ({ type: Schema.Types.ObjectId, ref, required })
const hash = (required = true) => ({ type: String, required, match: /^[a-f0-9]{64}$/ })
const encryptedTransform = (_doc, ret) => {
  delete ret.__v
  for (const field of ['passwordHash', 'tokenHash', 'replacedByTokenHash', 'encryptedRollReference', 'encryptedDescription', 'encryptionIv', 'encryptionAuthTag', 'internalNotes']) delete ret[field]
  return ret
}
const options = (collection, extra = {}) => ({ collection, timestamps: true, strict: 'throw', toJSON: { transform: encryptedTransform }, ...extra })
const model = (name, schema) => mongoose.models[name] || mongoose.model(name, schema)
const coordinateSchema = new Schema({ row: { type: Number, required: true, min: 0 }, column: { type: Number, required: true, min: 0 } }, { _id: false })

module.exports = { Schema, objectId, hash, options, model, coordinateSchema }
