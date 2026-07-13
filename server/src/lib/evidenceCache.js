// Temporary binary cache. Complaint data itself is persisted in MongoDB; the
// production evidence model expects sanitized Cloudinary metadata.
module.exports = new Map()
