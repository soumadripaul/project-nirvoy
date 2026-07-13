const assert = require('assert')
const express = require('express')
const http = require('http')
const evidenceUpload = require('../src/middleware/evidenceUpload')
const pdfUpload = require('../src/middleware/pdfUpload')
const errorHandler = require('../src/middleware/errorHandler')
const { sanitizeEvidence } = require('../src/lib/evidence')
const { ingestPdfs } = require('../src/controllers/pdfIngestionController')

const app = express()
app.post('/evidence', evidenceUpload.single('evidence'), (request, response) => {
  response.json({ mime: request.file.mimetype })
})
app.post('/pdf', pdfUpload.single('pdf'), (request, response) => {
  response.json({ mime: request.file.mimetype })
})
app.use(errorHandler)

function upload(base, path, field, name, type, bytes) {
  const body = new FormData()
  body.append(field, new Blob([bytes], { type }), name)
  return fetch(`${base}${path}`, { method: 'POST', body })
}

async function run() {
  const server = http.createServer(app)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const base = `http://127.0.0.1:${server.address().port}`

  try {
    const jpeg = await upload(base, '/evidence', 'evidence', 'proof.jpg', 'image/jpeg', Buffer.from([0xff, 0xd8, 0xff, 0xd9]))
    assert.equal(jpeg.status, 200, 'JPEG evidence should be accepted')

    const png = await upload(base, '/evidence', 'evidence', 'proof.png', 'image/png', Buffer.from([137, 80, 78, 71]))
    assert.equal(png.status, 200, 'PNG evidence should be accepted')

    const pdfAsEvidence = await upload(base, '/evidence', 'evidence', 'rules.pdf', 'application/pdf', Buffer.from('%PDF-1.7'))
    assert.equal(pdfAsEvidence.status, 400, 'PDFs should not be accepted as photo evidence')
    assert.match((await pdfAsEvidence.json()).error, /JPEG or PNG/)

    const pdf = await upload(base, '/pdf', 'pdf', 'rules.pdf', 'application/pdf', Buffer.from('%PDF-1.7'))
    assert.equal(pdf.status, 200, 'PDF ingestion should accept PDF files')

    const imageAsPdf = await upload(base, '/pdf', 'pdf', 'proof.jpg', 'image/jpeg', Buffer.from([0xff, 0xd8, 0xff, 0xd9]))
    assert.equal(imageAsPdf.status, 400, 'images should not be accepted by PDF ingestion')
    assert.match((await imageAsPdf.json()).error, /Only PDF/)

    const renamedImage = await upload(base, '/evidence', 'evidence', 'proof.pdf', 'image/jpeg', Buffer.from([0xff, 0xd8, 0xff, 0xd9]))
    assert.equal(renamedImage.status, 400, 'an image with a mismatched extension should be rejected')

    assert.throws(
      () => sanitizeEvidence({ mimetype: 'image/jpeg', buffer: Buffer.from('not a jpeg') }),
      (error) => error.status === 400 && /not a valid JPEG or PNG/.test(error.message),
      'invalid image contents should produce a client error',
    )

    let missingPdfStatus
    let missingPdfPayload
    await ingestPdfs({}, {
      status(status) { missingPdfStatus = status; return this },
      json(payload) { missingPdfPayload = payload; return this },
    })
    assert.equal(missingPdfStatus, 400, 'an empty RAG upload should be rejected')
    assert.match(missingPdfPayload.error, /Choose a PDF/)

    const oversizedEvidence = await upload(base, '/evidence', 'evidence', 'large.jpg', 'image/jpeg', Buffer.alloc(5 * 1024 * 1024 + 1))
    assert.equal(oversizedEvidence.status, 413)
    assert.equal((await oversizedEvidence.json()).error, 'Photo evidence must be 5 MB or smaller.')

    const oversizedPdf = await upload(base, '/pdf', 'pdf', 'large.pdf', 'application/pdf', Buffer.alloc(5 * 1024 * 1024 + 1))
    assert.equal(oversizedPdf.status, 413)
    assert.equal((await oversizedPdf.json()).error, 'The PDF must be 5 MB or smaller.')
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
}

run().then(() => {
  console.log('separate photo evidence and PDF upload checks passed')
}).catch((error) => {
  console.error(error)
  process.exit(1)
})
