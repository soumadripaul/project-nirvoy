const defaultRollAccessMap = {
  221001: 'NIRVOY-01',
  221002: 'NIRVOY-02',
  221003: 'NIRVOY-03',
}

module.exports = {
  port: process.env.PORT || 5000,
  rollAccessMap: JSON.parse(process.env.ROLL_ACCESS_MAP || JSON.stringify(defaultRollAccessMap)),
  verifierCode: process.env.VERIFIER_CODE || 'RASHID-SIR',
}
