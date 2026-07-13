const multer = require('multer')

const MAX_PDF_SIZE = 5 * 1024 * 1024

module.exports = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PDF_SIZE, files: 1 },
  fileFilter: (_request, file, done) => {
    const hasPdfMime = file.mimetype === 'application/pdf'
    const hasPdfExtension = file.originalname?.toLowerCase().endsWith('.pdf')
    if (!hasPdfMime || !hasPdfExtension) {
      const error = new Error('Only PDF files can be indexed.')
      error.status = 400
      return done(error)
    }
    return done(null, true)
  },
})
