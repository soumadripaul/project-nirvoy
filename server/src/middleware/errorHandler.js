function errorHandler(error, _request, response, _next) {
  const tooLarge = error.code === 'LIMIT_FILE_SIZE'
  const status = tooLarge ? 413 : (error.status || 500)
  const sizeError = error.field === 'evidence'
    ? 'Photo evidence must be 5 MB or smaller.'
    : 'The PDF must be 5 MB or smaller.'
  response.status(status).json({
    error: tooLarge ? sizeError : (status < 500 ? error.message : 'Unexpected server error.'),
  })
}

module.exports = errorHandler
