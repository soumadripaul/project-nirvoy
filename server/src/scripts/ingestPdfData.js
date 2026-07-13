const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') })
const { connectDatabase } = require('../config/db')
const { ingestPdfDirectory } = require('../services/pdfIngestionService')

async function main() {
    try {
        await connectDatabase()
        const result = await ingestPdfDirectory()
        console.log(JSON.stringify(result, null, 2))
    } catch (error) {
        console.error(error)
        process.exitCode = 1
    } finally {
        const mongoose = require('mongoose')
        if (mongoose.connection.readyState) await mongoose.disconnect()
    }
}

main()
