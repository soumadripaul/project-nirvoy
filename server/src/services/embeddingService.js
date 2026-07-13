const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') })

const DIMENSIONS = 384
let extractorPromise = null

function tokenize(value = '') {
    return String(value || '').toLowerCase().match(/[a-z0-9]+/g) || []
}

function fallbackEmbedding(value = '') {
    const vector = Array(DIMENSIONS).fill(0)
    tokenize(value).forEach((token, index) => {
        const base = token.charCodeAt(0) % DIMENSIONS
        vector[(base + index) % DIMENSIONS] += token.length
    })
    const magnitude = Math.sqrt(vector.reduce((sum, number) => sum + number * number, 0)) || 1
    return vector.map((number) => number / magnitude)
}

async function generateEmbedding(text) {
    if (!text || !String(text).trim()) return Array(DIMENSIONS).fill(0)

    if (!extractorPromise) {
        extractorPromise = (async () => {
            try {
                const module = await import('@xenova/transformers')
                return await module.pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2')
            } catch (error) {
                console.warn('Falling back to deterministic embedding generation:', error.message)
                return null
            }
        })()
    }

    const model = await extractorPromise
    if (!model) return fallbackEmbedding(text)

    try {
        const output = await model(String(text), { pooling: 'mean', normalize: true })
        const data = output?.data || output?.tolist?.() || output
        if (Array.isArray(data)) return data
        if (ArrayBuffer.isView(data)) return Array.from(data)
        if (Array.isArray(data?.data)) return data.data
        if (Array.isArray(data?.tolist)) return data.tolist
        if (Array.isArray(output?.tolist?.())) return output.tolist()
        return fallbackEmbedding(text)
    } catch (error) {
        console.warn('Embedding generation failed, using deterministic fallback:', error.message)
        return fallbackEmbedding(text)
    }
}

module.exports = { generateEmbedding, DIMENSIONS }
