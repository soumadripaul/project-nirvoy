const express = require('express')
const { decideComplaint, getComplaints } = require('../controllers/verifierController')
const { requireVerifier } = require('../middleware/auth')

const router = express.Router()
router.use(requireVerifier)
router.get('/complaints', getComplaints)
router.patch('/complaints/:id', decideComplaint)

module.exports = router
