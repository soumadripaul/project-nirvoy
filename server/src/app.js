const cors = require('cors')
const express = require('express')
const apiRouter = require('./routes')
const errorHandler = require('./middleware/errorHandler')

const app = express()

app.use(cors({ origin: true, credentials: true }))
app.use(express.json({ limit: '32kb' }))
app.use('/api', apiRouter)
app.use(errorHandler)

module.exports = app
