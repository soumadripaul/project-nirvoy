const express = require('express')
const { loginStudent, loginVerifier, signupStudent } = require('../controllers/authController')

const router = express.Router()
router.post('/login', loginStudent)
router.post('/signup', signupStudent)
router.post('/verifier', loginVerifier)

module.exports = router
