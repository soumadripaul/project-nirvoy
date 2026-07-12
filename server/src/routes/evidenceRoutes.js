const express = require('express')
const { getEvidence } = require('../controllers/evidenceController')
const { requireVerifier } = require('../middleware/auth')

const router = express.Router()
router.get('/:id', requireVerifier, getEvidence)

module.exports = router
