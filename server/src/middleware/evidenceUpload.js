const multer = require('multer')

const MAX_EVIDENCE_SIZE = 5 * 1024 * 1024
const EVIDENCE_MIME_TYPES = new Set(['image/jpeg', 'image/png'])

module.exports = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_EVIDENCE_SIZE, files: 1 },
  fileFilter: (_request, file, done) => {
    const extension = file.originalname?.toLowerCase().match(/\.[^.]+$/)?.[0]
    const extensionMatchesMime = (file.mimetype === 'image/jpeg' && ['.jpg', '.jpeg'].includes(extension))
      || (file.mimetype === 'image/png' && extension === '.png')
    if (!EVIDENCE_MIME_TYPES.has(file.mimetype) || !extensionMatchesMime) {
      const error = new Error('Photo evidence must be a JPEG or PNG image.')
      error.status = 400
      return done(error)
    }
    return done(null, true)
  },
})
