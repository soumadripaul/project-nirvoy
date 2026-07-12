const crypto = require('crypto')
const bcrypt = require('bcrypt')
const normalizeText = require('../utils/normalizeText')
const { hmac, sha256 } = require('../utils/crypto')

const secret = (name) => { if (!process.env[name]) throw new Error(`${name} is required`); return process.env[name] }
const hashPassword = (password) => bcrypt.hash(password, Number(process.env.BCRYPT_SALT_ROUNDS || 12))
const comparePassword = (password, hash) => bcrypt.compare(password, hash)
const createRollHash = (roll) => bcrypt.hash(`${normalizeText(roll)}:${secret('ROLL_HASH_PEPPER')}`, Number(process.env.BCRYPT_SALT_ROUNDS || 12))
const createRollFingerprint = (roll) => hmac(normalizeText(roll), secret('ROLL_FINGERPRINT_SECRET'))
const hashRefreshToken = (token) => hmac(token, secret('JWT_REFRESH_SECRET'))
const createEvidenceHash = (data) => sha256(data)
const createAnonymousReporterKey = (value) => hmac(value, secret('ANONYMOUS_REPORTER_SECRET'))
const hashIpAddress = (ip) => hmac(ip, secret('IP_HASH_SECRET'))
const createDuplicateFingerprint = (text) => hmac(normalizeText(text), secret('DUPLICATE_FINGERPRINT_SECRET'))
const hashAnonymousCredential = (value) => hmac(value, secret('ANONYMOUS_CREDENTIAL_SECRET'))
module.exports = { hashPassword, comparePassword, createRollHash, createRollFingerprint, hashRefreshToken, createEvidenceHash, createAnonymousReporterKey, hashIpAddress, createDuplicateFingerprint, hashAnonymousCredential }
