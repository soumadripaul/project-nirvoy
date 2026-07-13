const { ingestPdfBuffer, ingestPdfDirectory } = require('../services/pdfIngestionService')

async function ingestPdfs(request, response) {
    try {
        if (request.file?.buffer) {
            const result = await ingestPdfBuffer(request.file.buffer, {
                fileName: request.file.originalname || 'uploaded.pdf',
                sourceType: 'upload',
            })
            return response.json(result)
        }

        const result = await ingestPdfDirectory()
        return response.json(result)
    } catch (error) {
        return response.status(500).json({ error: error.message })
    }
}

module.exports = { ingestPdfs }
