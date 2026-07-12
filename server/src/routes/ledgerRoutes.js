const express = require('express')
const { createIncident, getCatalog, listIncidents } = require('../controllers/ledgerController')

const router = express.Router()
router.get('/incidents', listIncidents)
router.post('/incidents', createIncident)
router.get('/catalog', getCatalog)

module.exports = router
