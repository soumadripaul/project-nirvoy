const mongoose = require('mongoose')

function getHealth(_request, response) {
  const connected = mongoose.connection.readyState === 1
  response.status(connected ? 200 : 503).json({
    ok: connected,
    mongodb: {
      connected,
      database: connected ? mongoose.connection.name : null,
    },
  })
}

module.exports = { getHealth }
