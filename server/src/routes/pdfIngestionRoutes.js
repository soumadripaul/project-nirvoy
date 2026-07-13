const express = require('express')
const controller = require('../controllers/pdfIngestionController')
const upload = require('../middleware/upload')

const router = express.Router()
router.post('/ingest-pdfs', upload.single('pdf'), controller.ingestPdfs)

module.exports = router
