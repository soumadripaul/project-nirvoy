function errorHandler(error, _request, response, _next) {
  const tooLarge = error.code === 'LIMIT_FILE_SIZE'
  response.status(tooLarge ? 413 : 500).json({
    error: tooLarge ? 'Evidence must be 5 MB or smaller.' : 'Unexpected server error.',
  })
}

module.exports = errorHandler
