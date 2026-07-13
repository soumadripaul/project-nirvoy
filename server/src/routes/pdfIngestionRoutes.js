const express = require('express')
const controller = require('../controllers/pdfIngestionController')
const pdfUpload = require('../middleware/pdfUpload')

const router = express.Router()
router.post('/ingest-pdfs', pdfUpload.single('pdf'), controller.ingestPdfs)

module.exports = router
