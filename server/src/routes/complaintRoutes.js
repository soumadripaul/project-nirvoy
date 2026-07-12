const express = require('express')
const { getMyComplaints, submitComplaint } = require('../controllers/complaintController')
const { requireStudent } = require('../middleware/auth')
const upload = require('../middleware/upload')

const router = express.Router()
router.get('/mine', requireStudent, getMyComplaints)
router.post('/', requireStudent, upload.single('evidence'), submitComplaint)

module.exports = router
