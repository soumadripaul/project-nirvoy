const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') })
const mongoose = require('mongoose')

const INDEX_NAME = 'truthLensVectorIndex'
const COLLECTION_NAME = 'truthlens_embeddings'

async function searchSimilarDocuments(vector) {
    if (!Array.isArray(vector) || !vector.length) return []
    if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) return []

    try {
        const collection = mongoose.connection.db.collection(COLLECTION_NAME)
        const results = await collection.aggregate([
            {
                $vectorSearch: {
                    index: INDEX_NAME,
                    path: 'embedding',
                    queryVector: vector,
                    numCandidates: 20,
                    limit: 5,
                },
            },
            {
                $project: {
                    _id: 0,
                    text: 1,
                    metadata: 1,
                    score: { $meta: 'searchScore' },
                },
            },
        ]).toArray()

        return results || []
    } catch (error) {
        console.warn('truthLens vector search failed:', error.message)
        return []
    }
}

module.exports = { searchSimilarDocuments }
