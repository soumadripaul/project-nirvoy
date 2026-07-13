const fs = require('fs')
const path = require('path')
const pdfParse = require('pdf-parse')
const { storeChunks } = require('./truthLensRagService')

const DATA_DIR = path.resolve(__dirname, '../../data')

function normalizeText(value = '') {
    return String(value || '').replace(/\s+/g, ' ').trim()
}

function listPdfFiles(folderPath = DATA_DIR) {
    if (!fs.existsSync(folderPath)) return []
    return fs.readdirSync(folderPath)
        .filter((fileName) => fileName.toLowerCase().endsWith('.pdf'))
        .map((fileName) => path.join(folderPath, fileName))
}

async function extractTextFromPdfBuffer(buffer, fileName = 'uploaded.pdf') {
    if (!Buffer.isBuffer(buffer) || !buffer.subarray(0, 1024).toString('latin1').includes('%PDF-')) {
        const error = new Error('The selected file is not a valid PDF.')
        error.status = 400
        throw error
    }
    try {
        const parsed = await pdfParse(buffer)
        return normalizeText(parsed.text || '')
    } catch (error) {
        const parseError = new Error(`Could not extract text from ${fileName}. The PDF may be scanned, encrypted, or damaged.`)
        parseError.status = 422
        throw parseError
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

async function ingestPdfBuffer(buffer, options = {}) {
    const { fileName = 'uploaded.pdf', sourceType = 'upload' } = options
    const text = await extractTextFromPdfBuffer(buffer, fileName)
    if (!text) {
        return { ingestedFiles: 1, chunks: 0, documents: [], warning: 'No readable text could be extracted from the PDF.' }
    }

    const indexed = await storeChunks(text, {
        documentId: `${sourceType}:${fileName.toLowerCase()}`,
        title: fileName,
        version: 'uploaded',
    })
    return {
        ingestedFiles: 1,
        chunks: indexed.stored,
        documents: indexed.chunks.map(({ documentId, documentTitle, chunkIndex, text: chunkText }) => ({
            documentId, documentTitle, chunkIndex, text: chunkText,
        })),
    }
}

async function ingestPdfDirectory(folderPath = DATA_DIR) {
    const files = listPdfFiles(folderPath)
    if (!files.length) return { ingestedFiles: 0, chunks: 0, documents: [] }

    const documents = []
    let totalChunks = 0
    let ingestedFiles = 0
    for (const filePath of files) {
        const text = await extractTextFromPdf(filePath)
        if (!text) continue

        const fileName = path.basename(filePath)
        const indexed = await storeChunks(text, {
            documentId: `pdf:${fileName.toLowerCase()}`,
            title: fileName,
            version: 'uploaded',
        })
        totalChunks += indexed.stored
        ingestedFiles += 1
        documents.push(...indexed.chunks.map(({ documentId, documentTitle, chunkIndex, text: chunkText }) => ({
            documentId, documentTitle, chunkIndex, text: chunkText,
        })))
    }

    return { ingestedFiles, chunks: totalChunks, documents }
}

module.exports = { ingestPdfDirectory, ingestPdfBuffer, extractTextFromPdf, listPdfFiles }
