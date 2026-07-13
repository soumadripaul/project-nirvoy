const express = require('express')
const { getMyComplaints, submitComplaint } = require('../controllers/complaintController')
const { requireStudent } = require('../middleware/auth')
const evidenceUpload = require('../middleware/evidenceUpload')

const router = express.Router()
router.get('/mine', requireStudent, getMyComplaints)
router.post('/', requireStudent, evidenceUpload.single('evidence'), submitComplaint)

module.exports = router
