const fs = require('fs')
const path = require('path')
const mongoose = require('mongoose')
const pdfParse = require('pdf-parse')
const { TruthLensEmbedding } = require('../models/truthLens')
const { generateEmbedding, DIMENSIONS } = require('./embeddingService')

const DATA_DIR = path.resolve(__dirname, '../../data')
const DEFAULT_CHUNK_SIZE = 600
const DEFAULT_CHUNK_OVERLAP = 80

function normalizeText(value = '') {
    return String(value || '').replace(/\s+/g, ' ').trim()
}

function splitIntoChunks(text, { chunkSize = DEFAULT_CHUNK_SIZE, chunkOverlap = DEFAULT_CHUNK_OVERLAP } = {}) {
    const normalized = normalizeText(text)
    if (!normalized) return []

    const words = normalized.split(/\s+/).filter(Boolean)
    const chunks = []
    let start = 0

    while (start < words.length) {
        const end = Math.min(words.length, start + chunkSize)
        const chunkWords = words.slice(start, end)
        const chunkText = chunkWords.join(' ')
        if (chunkText.length >= 80) chunks.push(chunkText)
        if (end >= words.length) break
        start += Math.max(1, chunkSize - chunkOverlap)
    }

    return chunks
}

function listPdfFiles(folderPath = DATA_DIR) {
    if (!fs.existsSync(folderPath)) return []
    return fs.readdirSync(folderPath)
        .filter((fileName) => fileName.toLowerCase().endsWith('.pdf'))
        .map((fileName) => path.join(folderPath, fileName))
}

async function ensureVectorSearchIndex() {
    if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) return false
    const db = mongoose.connection.db
    const collection = db.collection('truthlens_embeddings')

    try {
        const indexes = await collection.listIndexes().toArray()
        if (indexes.some((item) => item.name === 'truthLensVectorIndex')) return true

        await db.command({
            createSearchIndexes: 'truthlens_embeddings',
            indexes: [{
                name: 'truthLensVectorIndex',
                type: 'vectorSearch',
                definition: {
                    fields: [{ type: 'vector', path: 'embedding', numDimensions: DIMENSIONS, similarity: 'cosine' }],
                },
            }],
        })
        return true
    } catch (error) {
        console.warn('Unable to create Atlas vector-search index:', error.message)
        return false
    }
}

async function extractTextFromPdfBuffer(buffer, fileName = 'uploaded.pdf') {
    try {
        const parsed = await pdfParse(buffer)
        return normalizeText(parsed.text || '')
    } catch (error) {
        console.warn(`Unable to read PDF ${fileName}:`, error.message)
        return ''
    }
}

async function extractTextFromPdf(filePath) {
    const extension = path.extname(filePath).toLowerCase()
    if (extension !== '.pdf') return ''

    try {
        const dataBuffer = fs.readFileSync(filePath)
        return extractTextFromPdfBuffer(dataBuffer, path.basename(filePath))
    } catch (error) {
        console.warn(`Unable to read PDF ${filePath}:`, error.message)
        return ''
    }
}

async function ingestPdfDocuments({ documents, fileName, sourceType = 'pdf' }) {
    if (!documents.length) {
        return { ingestedFiles: 0, chunks: 0, documents: [] }
    }

    if (mongoose.connection.readyState !== 1) {
        return { ingestedFiles: 1, chunks: documents.length, documents, warning: 'MongoDB is not connected yet; embeddings were generated but not stored.' }
    }

    await ensureVectorSearchIndex()
    const filter = sourceType === 'upload'
        ? { 'metadata.sourceFile': fileName, 'metadata.sourceType': sourceType }
        : { 'metadata.sourceType': 'pdf' }
    await TruthLensEmbedding.deleteMany(filter)
    if (documents.length) {
        await TruthLensEmbedding.insertMany(documents, { ordered: false })
    }

    return { ingestedFiles: 1, chunks: documents.length, documents }
}

async function buildDocumentsFromText(text, fileName, sourceType = 'pdf') {
    const chunks = splitIntoChunks(text)
    const documents = []

    for (let index = 0; index < chunks.length; index += 1) {
        const chunkText = chunks[index]
        const embedding = await generateEmbedding(`${fileName}\n${chunkText}`)
        documents.push({
            text: chunkText,
            embedding,
            metadata: {
                sourceFile: fileName,
                chunkIndex: index + 1,
                sourceType,
            },
        })
    }

    return documents
}

async function ingestPdfBuffer(buffer, options = {}) {
    const { fileName = 'uploaded.pdf', sourceType = 'upload' } = options
    const text = await extractTextFromPdfBuffer(buffer, fileName)
    if (!text) {
        return { ingestedFiles: 1, chunks: 0, documents: [], warning: 'No readable text could be extracted from the PDF.' }
    }

    const documents = await buildDocumentsFromText(text, fileName, sourceType)
    return ingestPdfDocuments({ documents, fileName, sourceType })
}

async function ingestPdfDirectory(folderPath = DATA_DIR) {
    const files = listPdfFiles(folderPath)
    if (!files.length) return { ingestedFiles: 0, chunks: 0, documents: [] }

    const documents = []
    for (const filePath of files) {
        const text = await extractTextFromPdf(filePath)
        if (!text) continue

        const fileName = path.basename(filePath)
        const fileDocuments = await buildDocumentsFromText(text, fileName, 'pdf')
        documents.push(...fileDocuments)
    }

    return ingestPdfDocuments({ documents, fileName: 'directory', sourceType: 'pdf' })
}

module.exports = { ingestPdfDirectory, ingestPdfBuffer, splitIntoChunks, extractTextFromPdf, listPdfFiles }
