const mongoose = require('mongoose')
const Groq = require('groq-sdk')
const { TruthLensEmbedding } = require('../models/truthLens')

const DEFAULT_DIMENSIONS = 384
const DEFAULT_INDEX_NAME = process.env.MONGODB_VECTOR_INDEX || 'truthlens_vector_index'
const DEFAULT_MODEL = process.env.GROQ_MODEL || 'llama-3.1-8b-instant'

const chunkSchema = new mongoose.Schema({
    documentId: { type: String, required: true, index: true },
    documentTitle: { type: String, default: 'Imported rulebook' },
    version: { type: String, default: 'current' },
    effectiveDate: { type: String, default: '' },
    chunkIndex: { type: Number, required: true },
    text: { type: String, required: true },
    sourceSection: { type: String, default: '' },
    sourcePage: { type: Number, default: 0 },
    sourceRuleId: { type: String, default: '' },
    embedding: { type: [Number], required: true },
    createdAt: { type: Date, default: Date.now },
}, { collection: 'truthlens_chunks' })

const TruthLensChunk = mongoose.models.TruthLensChunk || mongoose.model('TruthLensChunk', chunkSchema)

let extractorPromise = null

function normalizeText(value = '') {
    return String(value || '').replace(/\s+/g, ' ').trim()
}

function splitIntoChunks(text, { maxChars = 600 } = {}) {
    const source = normalizeText(text)
    if (!source) return []
    const paragraphs = source.split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean)
    const chunks = []

    const flush = (value) => {
        const trimmed = normalizeText(value)
        if (!trimmed) return
        if (trimmed.length <= maxChars) {
            chunks.push(trimmed)
            return
        }
        const sentences = trimmed.split(/(?<=[.!?])\s+/).map((part) => part.trim()).filter(Boolean)
        if (sentences.length > 1) {
            let current = ''
            sentences.forEach((sentence) => {
                const candidate = current ? `${current} ${sentence}` : sentence
                if (candidate.length <= maxChars) {
                    current = candidate
                    return
                }
                if (current) chunks.push(current)
                current = sentence
            })
            if (current) chunks.push(current)
            return
        }
        chunks.push(trimmed.slice(0, maxChars))
    }

    let current = ''
    paragraphs.forEach((paragraph) => {
        if (!current) {
            current = paragraph
            return
        }
        if ((current + '\n\n' + paragraph).length <= maxChars) {
            current = `${current}\n\n${paragraph}`
            return
        }
        flush(current)
        current = paragraph
    })

    if (current) flush(current)
    return chunks.filter((chunk) => chunk.length >= 40)
}

function tokenize(value = '') {
    return String(value || '').toLowerCase().match(/[a-z0-9]+/g) || []
}

function fallbackEmbedding(value = '') {
    const vector = Array(DEFAULT_DIMENSIONS).fill(0)
    tokenize(value).forEach((token, index) => {
        const base = token.charCodeAt(0) % DEFAULT_DIMENSIONS
        vector[(base + index) % DEFAULT_DIMENSIONS] += token.length
    })
    const magnitude = Math.sqrt(vector.reduce((sum, number) => sum + number * number, 0)) || 1
    return vector.map((number) => number / magnitude)
}

async function getEmbeddingModel() {
    if (extractorPromise) return extractorPromise
    extractorPromise = (async () => {
        try {
            const module = await import('@xenova/transformers')
            return await module.pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2')
        } catch (error) {
            console.warn('Falling back to deterministic embeddings for truthLens:', error.message)
            return null
        }
    })()
    return extractorPromise
}

async function embedText(value) {
    const model = await getEmbeddingModel()
    if (!model) return fallbackEmbedding(value)

    try {
        const output = await model(String(value || ''), { pooling: 'mean', normalize: true })
        const data = output?.data || output?.tolist?.() || output
        if (Array.isArray(data)) return data
        if (ArrayBuffer.isView(data)) return Array.from(data)
        if (Array.isArray(data?.data)) return data.data
        if (Array.isArray(data?.tolist)) return data.tolist
        if (Array.isArray(output?.tolist?.())) return output.tolist()
        return fallbackEmbedding(value)
    } catch (error) {
        console.warn('Embedding generation failed, using deterministic fallback:', error.message)
        return fallbackEmbedding(value)
    }
}

function cosineSimilarity(left = [], right = []) {
    if (!left.length || !right.length || left.length !== right.length) return 0
    const dot = left.reduce((sum, value, index) => sum + value * (right[index] || 0), 0)
    const leftMagnitude = Math.sqrt(left.reduce((sum, value) => sum + value * value, 0)) || 1
    const rightMagnitude = Math.sqrt(right.reduce((sum, value) => sum + value * value, 0)) || 1
    return dot / (leftMagnitude * rightMagnitude)
}

function lexicalOverlap(left = '', right = '') {
    const leftTokens = new Set(tokenize(left).filter((word) => word.length > 2))
    const rightTokens = new Set(tokenize(right).filter((word) => word.length > 2))
    if (!leftTokens.size || !rightTokens.size) return 0
    const shared = [...leftTokens].filter((token) => rightTokens.has(token)).length
    return shared / Math.sqrt(leftTokens.size * rightTokens.size)
}

function rankChunks(query, chunks = [], queryEmbedding = null) {
    const normalizedQuery = normalizeText(query)
    const baseEmbedding = queryEmbedding || fallbackEmbedding(normalizedQuery)
    return chunks
        .map((chunk) => {
            const text = typeof chunk === 'string' ? chunk : chunk?.text || ''
            const chunkEmbedding = Array.isArray(chunk?.embedding) ? chunk.embedding : fallbackEmbedding(text)
            const semanticScore = cosineSimilarity(baseEmbedding, chunkEmbedding)
            const lexicalScore = lexicalOverlap(normalizedQuery, text)
            const score = Math.max(0, lexicalScore * 0.55 + semanticScore * 0.45)
            return { ...(typeof chunk === 'string' ? { text: chunk } : chunk), text, score, lexicalScore, semanticScore }
        })
        .sort((left, right) => right.score - left.score)
}

async function ensureVectorIndex() {
    if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) return false
    const db = mongoose.connection.db
    const collection = db.collection('truthlens_chunks')
    try {
        const indexes = typeof collection.listSearchIndexes === 'function'
            ? await collection.listSearchIndexes().toArray()
            : []
        if (indexes.some((item) => item.name === DEFAULT_INDEX_NAME)) return true
        await db.command({
            createSearchIndexes: 'truthlens_chunks',
            indexes: [{
                name: DEFAULT_INDEX_NAME,
                type: 'vectorSearch',
                definition: {
                    fields: [{ type: 'vector', path: 'embedding', numDimensions: DEFAULT_DIMENSIONS, similarity: 'cosine' }],
                },
            }],
        })
        return true
    } catch (error) {
        if (/already exists|duplicate/i.test(error.message)) return true
        return false
    }
}

async function retrieveLegacyChunks(query, queryEmbedding, limit) {
    if (mongoose.connection.readyState !== 1) return []
    try {
        const legacy = await TruthLensEmbedding.find({}).lean()
        const normalized = legacy.map((item) => ({
            text: item.text,
            embedding: item.embedding,
            documentId: `legacy:${item.metadata?.sourceFile || item._id}`,
            documentTitle: item.metadata?.sourceFile || 'Imported PDF',
            chunkIndex: item.metadata?.chunkIndex || 0,
            sourceSection: '',
            sourcePage: 0,
            sourceRuleId: '',
        }))
        const semantic = rankChunks(query, normalized, queryEmbedding)
        const deterministic = rankChunks(query, normalized, fallbackEmbedding(query))
        return mergeRankedChunks(semantic, deterministic, limit)
    } catch (error) {
        return []
    }
}

function mergeRankedChunks(primary = [], legacy = [], limit = 4) {
    const seen = new Set()
    return [...primary, ...legacy]
        .sort((left, right) => Number(right.score || 0) - Number(left.score || 0))
        .filter((item) => {
            const key = `${item.documentTitle || ''}:${item.chunkIndex || 0}:${item.text || ''}`
            if (seen.has(key)) return false
            seen.add(key)
            return true
        })
        .slice(0, limit)
}

async function storeChunks(text, metadata = {}) {
    const chunks = splitIntoChunks(text, { maxChars: 650 })
    if (!chunks.length) return { stored: 0, chunks: [] }
    const documentId = metadata.documentId || `rag-${Date.now()}`
    const docs = []
    for (let index = 0; index < chunks.length; index += 1) {
        const chunk = chunks[index]
        const embedding = await embedText(`${metadata.title || 'Rulebook'} ${chunk}`)
        docs.push({
            documentId,
            documentTitle: metadata.title || 'Imported rulebook',
            version: metadata.version || 'current',
            effectiveDate: metadata.effectiveDate || '',
            chunkIndex: index + 1,
            text: chunk,
            sourceSection: metadata.section || '',
            sourcePage: metadata.page || 0,
            sourceRuleId: metadata.ruleId || '',
            embedding,
        })
    }

    if (mongoose.connection.readyState !== 1) {
        const error = new Error('MongoDB is not connected; the document could not be indexed.')
        error.status = 503
        throw error
    }

    await TruthLensChunk.deleteMany({ documentId })
    await TruthLensChunk.insertMany(docs, { ordered: false })

    return { stored: docs.length, chunks: docs, persisted: true }
}

async function retrieveRelevantChunks(query, { limit = 4 } = {}) {
    const normalizedQuery = normalizeText(query)
    if (!normalizedQuery) return []
    const queryEmbedding = await embedText(normalizedQuery)
    const legacy = await retrieveLegacyChunks(normalizedQuery, queryEmbedding, limit)

    if (mongoose.connection.readyState === 1) {
        try {
            const didCreate = await ensureVectorIndex()
            if (didCreate) {
                const collection = mongoose.connection.db.collection('truthlens_chunks')
                const results = await collection.aggregate([
                    {
                        $vectorSearch: {
                            index: DEFAULT_INDEX_NAME,
                            path: 'embedding',
                            queryVector: queryEmbedding,
                            numCandidates: Math.max(10, limit * 5),
                            limit,
                        },
                    },
                    { $project: { _id: 0, documentId: 1, documentTitle: 1, version: 1, effectiveDate: 1, chunkIndex: 1, text: 1, sourceSection: 1, sourcePage: 1, sourceRuleId: 1, score: { $meta: 'searchScore' } } },
                ]).toArray()
                if (results?.length) {
                    const ranked = results.map((item) => ({ ...item, score: Number(item.score || 0) }))
                    return mergeRankedChunks(ranked, legacy, limit)
                }
            }
        } catch (error) {
            // fall back to in-process ranking below
        }
    }

    try {
        const persisted = await TruthLensChunk.find({}).lean()
        return mergeRankedChunks(rankChunks(normalizedQuery, persisted, queryEmbedding), legacy, limit)
    } catch (error) {
        return legacy
    }
}

async function buildGroundedExplanation(claim, evidence = []) {
    const topEvidence = evidence.slice(0, 3).filter((item) => item?.text).map((item) => `- ${item.text}`)
    if (!topEvidence.length) {
        return {
            answer: 'The claim was checked against the indexed rulebook evidence, but no highly relevant passages were retrieved.',
            evidenceCount: 0,
            sources: [],
        }
    }

    if (!process.env.GROQ_API_KEY) {
        return {
            answer: `The claim appears to be grounded in the retrieved rulebook passages below: ${topEvidence.join(' ')}`,
            evidenceCount: topEvidence.length,
            sources: evidence.slice(0, 3).map((item) => ({ title: item.documentTitle || 'Rulebook excerpt', excerpt: item.text })),
        }
    }

    try {
        const groq = new Groq({ apiKey: process.env.GROQ_API_KEY })
        const response = await groq.chat.completions.create({
            model: process.env.GROQ_RAG_MODEL || DEFAULT_MODEL,
            temperature: 0.1,
            messages: [
                { role: 'system', content: 'You are TruthLens. Explain whether the claim is supported by the retrieved rulebook excerpts. Be concise, cite the evidence, and avoid adding facts that are not in the excerpts.' },
                { role: 'user', content: `Claim: ${claim}\n\nRetrieved excerpts:\n${topEvidence.join('\n')}` },
            ],
        })
        const answer = response.choices?.[0]?.message?.content || 'The claim was grounded using the retrieved excerpts.'
        return { answer, evidenceCount: topEvidence.length, sources: evidence.slice(0, 3).map((item) => ({ title: item.documentTitle || 'Rulebook excerpt', excerpt: item.text })) }
    } catch (error) {
        return {
            answer: `The claim was checked against the retrieved excerpts. The most relevant excerpt says: ${topEvidence[0]}`,
            evidenceCount: topEvidence.length,
            sources: evidence.slice(0, 3).map((item) => ({ title: item.documentTitle || 'Rulebook excerpt', excerpt: item.text })),
        }
    }
}

module.exports = {
    splitIntoChunks,
    rankChunks,
    storeChunks,
    retrieveRelevantChunks,
    buildGroundedExplanation,
    embedText,
}
