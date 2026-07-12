const express = require('express')
const controller = require('../controllers/studyShieldController')

const router = express.Router()
router.get('/curricula', controller.curricula)
router.post('/analyze', controller.analyze)
router.get('/analyses/:id', controller.analysis)
router.post('/analyses/:id/plan', controller.createPlan)
router.post('/plans/:id/approve', controller.approve)
router.patch('/plans/:id/sessions/:sessionId', controller.updateSession)
router.get('/plans/:id/calendar', controller.exportCalendar)

module.exports = router
