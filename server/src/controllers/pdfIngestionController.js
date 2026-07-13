const { ingestPdfBuffer } = require('../services/pdfIngestionService')

async function ingestPdfs(request, response) {
    try {
        if (!request.file?.buffer) return response.status(400).json({ error: 'Choose a PDF file to index.' })
        const result = await ingestPdfBuffer(request.file.buffer, {
            fileName: request.file.originalname || 'uploaded.pdf',
            sourceType: 'upload',
        })
        return response.json(result)
    } catch (error) {
        return response.status(error.status || 500).json({ error: error.message })
    }
}

module.exports = { ingestPdfs }
