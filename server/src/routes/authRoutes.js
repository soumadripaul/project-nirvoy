const express = require('express')
const { loginStudent, loginVerifier } = require('../controllers/authController')

const router = express.Router()
router.post('/login', loginStudent)
router.post('/verifier', loginVerifier)

module.exports = router
