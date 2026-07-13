const express = require('express')
const controller = require('../controllers/truthLensController')
const { requireStudent, requireVerifier } = require('../middleware/auth')

const router = express.Router()
router.post('/check', controller.check)
router.post('/ask', controller.ask)
router.get('/history', controller.history)
router.get('/rules', controller.rules)
router.post('/history/:id/share', controller.share)
router.post('/history/:id/attach', requireStudent, controller.attach)
router.get('/share/:token', controller.shared)
router.post('/admin/ingest', requireVerifier, controller.ingest)

module.exports = router
