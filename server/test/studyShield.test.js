const assert = require('assert')
const http = require('http')
const app = require('../src/app')

const server = http.createServer(app)
server.listen(0, '127.0.0.1', async () => {
  try {
    const base = `http://127.0.0.1:${server.address().port}/api/studyshield`
    const syllabus = `Grade 8 Science first term syllabus.
    Study diffusion and osmosis across a semi-permeable membrane.
    Compare inherited and acquired traits.
    Review human reproductive health as enrichment only.
    Bring a ruler and arrive early for the examination.`
    const created = await fetch(`${base}/analyze`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ syllabus, curriculumId: 'nctb-science-8-2026', weakTopics: ['osmosis'] }) })
    assert.equal(created.status, 201)
    const analysis = await created.json()
    assert.equal(analysis.validation.valid, true)
    assert(analysis.syllabusSummary.overview)
    assert.deepEqual(analysis.syllabusSummary.bulletPoints, analysis.acceptedTopics.map((topic) => topic.name), 'summary bullets must contain only RAG-accepted topics')
    assert(analysis.acceptedTopics.length >= 2, 'officially supported topics should be accepted')
    assert(analysis.acceptedTopics.every((topic) => topic.citations.length && Number.isFinite(topic.confidence)), 'every accepted topic needs a citation and confidence')
    assert(analysis.rejectedTopics.every((topic) => topic.reason), 'every rejected topic needs a reason')
    assert(analysis.retrievalTrace.length >= analysis.acceptedTopics.length)

    const start = new Date(); start.setUTCDate(start.getUTCDate() + 1)
    const exam = new Date(); exam.setUTCDate(exam.getUTCDate() + 12)
    const planResponse = await fetch(`${base}/analyses/${analysis.id}/plan`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ startDate: start.toISOString().slice(0, 10), testDate: exam.toISOString().slice(0, 10), dailyAvailability: { default: 90 }, preferredStartTime: '18:00' }) })
    assert.equal(planResponse.status, 201)
    let plan = await planResponse.json()
    assert.equal(plan.status, 'draft')
    assert(!plan.sessions.some((session) => session.date === plan.bufferDate), 'buffer day must stay empty')

    plan = await fetch(`${base}/plans/${plan.id}/approve`, { method: 'POST' }).then((response) => response.json())
    assert.equal(plan.status, 'active')
    const original = plan.sessions[0]
    plan = await fetch(`${base}/plans/${plan.id}/sessions/${original.id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ status: 'missed' }) }).then((response) => response.json())
    assert(plan.sessions.some((session) => session.rescheduledFrom === original.id), 'missed session should be rescheduled')
    const calendar = await fetch(`${base}/plans/${plan.id}/calendar`).then((response) => response.text())
    assert(calendar.includes('BEGIN:VCALENDAR') && calendar.includes('StudyShield'))
    console.log('StudyShield RAG, validation, planning, approval, rescheduling, and calendar checks passed')
  } finally { server.close() }
})
