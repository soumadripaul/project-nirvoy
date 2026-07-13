// Remove metadata-bearing JPEG segments and non-essential PNG chunks before storage.
function stripJpeg(buffer) {
  if (buffer[0] !== 0xff || buffer[1] !== 0xd8) throw new Error('Invalid JPEG')
  const chunks = [buffer.subarray(0, 2)]
  let offset = 2
  while (offset + 4 <= buffer.length) {
    if (buffer[offset] !== 0xff) break
    const marker = buffer[offset + 1]
    if (marker === 0xda) { chunks.push(buffer.subarray(offset)); return Buffer.concat(chunks) }
    if (marker === 0xd9) { chunks.push(buffer.subarray(offset, offset + 2)); return Buffer.concat(chunks) }
    const length = buffer.readUInt16BE(offset + 2)
    if (length < 2 || offset + 2 + length > buffer.length) throw new Error('Malformed JPEG')
    // APP0–APP15 and COM can contain EXIF, GPS, thumbnails, comments, or editor identifiers.
    if (!((marker >= 0xe0 && marker <= 0xef) || marker === 0xfe)) chunks.push(buffer.subarray(offset, offset + 2 + length))
    offset += 2 + length
  }
  throw new Error('Malformed JPEG')
}

function stripPng(buffer) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  if (buffer.length < 8 || !buffer.subarray(0, 8).equals(signature)) throw new Error('Invalid PNG')
  const chunks = [signature]
  let offset = 8
  const safe = new Set(['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS'])
  while (offset + 12 <= buffer.length) {
    const length = buffer.readUInt32BE(offset)
    const end = offset + 12 + length
    if (end > buffer.length) throw new Error('Malformed PNG')
    const type = buffer.subarray(offset + 4, offset + 8).toString('ascii')
    if (safe.has(type)) chunks.push(buffer.subarray(offset, end))
    offset = end
    if (type === 'IEND') return Buffer.concat(chunks)
  }
  throw new Error('Malformed PNG')
}

function sanitizeEvidence(file) {
  if (!file) return null
  try {
    if (file.mimetype === 'image/jpeg') return { data: stripJpeg(file.buffer), mime: file.mimetype }
    if (file.mimetype === 'image/png') return { data: stripPng(file.buffer), mime: file.mimetype }
  } catch {
    const error = new Error('Photo evidence is not a valid JPEG or PNG image.')
    error.status = 400
    throw error
  }
  const error = new Error('Photo evidence must be a JPEG or PNG image.')
  error.status = 400
  throw error
}

module.exports = { sanitizeEvidence, stripJpeg, stripPng }
