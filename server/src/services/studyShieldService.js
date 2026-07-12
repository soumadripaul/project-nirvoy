const Groq = require('groq-sdk')
const { studyShieldStore } = require('../lib/studyShieldStore')

const DIMENSIONS = 128
const STOP = new Set(['and', 'the', 'for', 'with', 'from', 'this', 'that', 'will', 'are', 'into', 'students', 'student', 'course', 'syllabus'])
const clean = (value) => String(value || '').replace(/\s+/g, ' ').trim()
const tokens = (value) => clean(value).toLowerCase().match(/[a-z0-9]+/g)?.filter((word) => word.length > 2 && !STOP.has(word)) || []
const hash = (word) => { let value = 2166136261; for (const char of word) value = Math.imul(value ^ char.charCodeAt(0), 16777619); return Math.abs(value) }
const embedding = (value) => {
  const vector = Array(DIMENSIONS).fill(0)
  tokens(value).forEach((word) => { const n = hash(word); vector[n % DIMENSIONS] += n % 2 ? 1 : -1 })
  const magnitude = Math.sqrt(vector.reduce((sum, item) => sum + item * item, 0)) || 1
  return vector.map((item) => item / magnitude)
}
const cosine = (left, right) => left.reduce((sum, value, index) => sum + value * right[index], 0)

function chunksFor(material) {
  return clean(material.text).split(/(?<=[.!?])\s+|\n+/).filter((part) => part.length > 18).map((text, index) => ({
    id: `${material.id || 'DOC'}-${index + 1}`, materialId: material.id, type: material.type || 'textbook', title: material.title || 'Official material',
    chapter: material.chapter || 'Unspecified chapter', version: material.version || 'current', text, embedding: embedding(`${material.title} ${material.chapter} ${text}`),
  }))
}

function curriculumById(curriculumId) {
  return studyShieldStore.curricula.find((item) => item.id === curriculumId) || studyShieldStore.curricula.find((item) => item.active)
}

function extractFallback(syllabus) {
  const pieces = String(syllabus).split(/\r?\n|[;•]+/).flatMap((line) => line.split(/(?<=[.!?])\s+/)).map((line) => clean(line.replace(/^[-*\d.)\s]+/, '')))
  const boilerplate = /^(assessment|exam|date|duration|marks|instructions?|students should|course overview)/i
  return [...new Set(pieces.filter((line) => line.length >= 5 && line.length <= 180 && !boilerplate.test(line)))].slice(0, 30)
}

const SYSTEM_PROMPT = `You are StudyShield, a citation-first syllabus summarizer and topic extractor. Summarize only the supplied syllabus; never add facts or topics. Separate examinable content from exclusions and administrative notes. Use concise student-friendly language and clean bullet-ready phrases. Return strict JSON with exactly this shape: {"summary":{"title":"...","overview":"...","examFocus":["..."],"excludedContent":["..."],"administrativeNotes":["..."]},"topics":[{"name":"...","syllabusEvidence":"..."}]}. topics must contain only discrete potentially examinable topics. Exclude dates, marks, required materials, arrival instructions and other administrative text from topics.`

function fallbackExtraction(syllabus) {
  const topics = extractFallback(syllabus).map((name) => ({ name, syllabusEvidence: name }))
  return {
    topics,
    summary: {
      title: 'Syllabus summary',
      overview: 'The syllabus has been condensed into the examinable topic list below and cross-checked against the selected official curriculum.',
      examFocus: topics.map((item) => item.name), excludedContent: [], administrativeNotes: [],
    },
    provider: 'deterministic-local', repaired: false,
  }
}

function validGroqPayload(parsed) {
  return Array.isArray(parsed?.topics) && parsed.summary && typeof parsed.summary.overview === 'string' && Array.isArray(parsed.summary.examFocus) && Array.isArray(parsed.summary.excludedContent) && Array.isArray(parsed.summary.administrativeNotes)
}

async function groqTopics(syllabus) {
  if (!process.env.GROQ_API_KEY) return fallbackExtraction(syllabus)
  const groq = new Groq({ apiKey: process.env.GROQ_API_KEY })
  const ask = async (repair = false, prior = '') => groq.chat.completions.create({
    model: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile', temperature: 0,
    response_format: { type: 'json_object' },
    messages: [{ role: 'system', content: repair ? `${SYSTEM_PROMPT}\nRepair the invalid response into exactly the required schema.` : SYSTEM_PROMPT }, { role: 'user', content: repair ? `Invalid response:\n${prior}\n\nOriginal syllabus:\n${syllabus}` : syllabus }],
  })
  let raw = ''
  try { raw = (await ask()).choices[0]?.message?.content || '' }
  catch { return { ...fallbackExtraction(syllabus), groqUnavailable: true } }
  try {
    const parsed = JSON.parse(raw)
    if (!validGroqPayload(parsed)) throw new Error('summary or topics missing')
    return { topics: parsed.topics, summary: parsed.summary, provider: 'groq', repaired: false }
  } catch {
    try { raw = (await ask(true, raw)).choices[0]?.message?.content || '' }
    catch { return { ...fallbackExtraction(syllabus), repaired: true, groqUnavailable: true } }
    try { const parsed = JSON.parse(raw); if (!validGroqPayload(parsed)) throw new Error(); return { topics: parsed.topics, summary: parsed.summary, provider: 'groq', repaired: true } }
    catch { return { ...fallbackExtraction(syllabus), repaired: true } }
  }
}

function frequency(topic, pastQuestionChunks) {
  const topicTokens = tokens(topic)
  return pastQuestionChunks.reduce((count, chunk) => count + (topicTokens.some((word) => tokens(chunk.text).includes(word)) ? 1 : 0), 0)
}

function validateAnalysis(value) {
  const errors = []
  if (!value || value.schemaVersion !== '1.0') errors.push('schemaVersion must be 1.0')
  if (!Array.isArray(value?.acceptedTopics)) errors.push('acceptedTopics must be an array')
  if (!Array.isArray(value?.rejectedTopics)) errors.push('rejectedTopics must be an array')
  if (!value?.syllabusSummary?.overview || !Array.isArray(value?.syllabusSummary?.bulletPoints)) errors.push('syllabusSummary is incomplete')
  value?.acceptedTopics?.forEach((topic, index) => {
    if (!topic.name || !topic.citations?.length || !Number.isFinite(topic.confidence)) errors.push(`acceptedTopics[${index}] is incomplete`)
  })
  value?.rejectedTopics?.forEach((topic, index) => { if (!topic.name || !topic.reason) errors.push(`rejectedTopics[${index}] is incomplete`) })
  return { valid: errors.length === 0, errors }
}

async function analyze(input) {
  const syllabus = String(input.syllabus || '').trim()
  if (syllabus.length < 40 || syllabus.length > 20000) { const error = new Error('Paste a syllabus between 40 and 20,000 characters.'); error.status = 400; throw error }
  const curriculum = curriculumById(input.curriculumId)
  const uploaded = Array.isArray(input.materials) ? input.materials.filter((item) => clean(item.text).length >= 20).map((item, index) => ({ id: `UP-${index + 1}`, ...item, version: item.version || curriculum.version })) : []
  const materials = [...curriculum.materials, ...uploaded]
  const chunks = materials.flatMap(chunksFor)
  const textbookChunks = chunks.filter((item) => item.type !== 'past_question')
  const pastChunks = chunks.filter((item) => item.type === 'past_question')
  const extracted = await groqTopics(syllabus)
  const seen = new Set()
  const acceptedTopics = []; const rejectedTopics = []; const retrievalTrace = []
  extracted.topics.map((item) => ({ name: clean(item.name), syllabusEvidence: clean(item.syllabusEvidence || item.name) })).filter((item) => item.name && !seen.has(item.name.toLowerCase()) && seen.add(item.name.toLowerCase())).forEach((topic) => {
    const vector = embedding(topic.name)
    const ranked = textbookChunks.map((chunk) => ({ chunk, score: Math.max(0, cosine(vector, chunk.embedding)) })).sort((a, b) => b.score - a.score)
    const top = ranked[0]; const next = ranked[1]
    const administrative = /\b(administrative|bring|arrive|exam(?:ination)? date|duration|total marks?|instructions?|attendance|room|venue|admit card)\b/i.test(topic.name) || /^grade\s+\d+.*(?:exam|term|syllabus)/i.test(topic.name)
    const nonExam = /excluded|not examinable|enrichment|optional|for reference only/i.test(top?.chunk.text || '')
    const lexical = tokens(topic.name).filter((word) => tokens(top?.chunk.text || '').includes(word)).length / Math.max(1, tokens(topic.name).length)
    const supported = top && !administrative && !nonExam && (top.score >= .16 || lexical >= .34)
    retrievalTrace.push({ topic: topic.name, queryTokens: tokens(topic.name), candidates: ranked.slice(0, 3).map(({ chunk, score }) => ({ chunkId: chunk.id, source: chunk.title, score: Math.round(score * 100) })) })
    if (!supported) {
      rejectedTopics.push({ name: topic.name, reason: administrative ? 'This is an administrative exam instruction, not examinable curriculum content.' : nonExam ? 'Official material explicitly marks this content as excluded, optional, or enrichment.' : 'No sufficiently close examinable section was found in the selected official curriculum.', closestSource: top ? `${top.chunk.title} · ${top.chunk.chapter}` : null })
      return
    }
    const pastQuestionFrequency = frequency(topic.name, pastChunks)
    const confidence = Math.min(99, Math.round(55 + top.score * 25 + lexical * 15 + Math.min(4, pastQuestionFrequency) * 2))
    acceptedTopics.push({
      id: studyShieldStore.makeId('TOP'), name: topic.name, summary: top.chunk.text, confidence, pastQuestionFrequency,
      weak: (input.weakTopics || []).some((weak) => topic.name.toLowerCase().includes(String(weak).toLowerCase()) || String(weak).toLowerCase().includes(topic.name.toLowerCase())),
      citations: [{ sourceId: top.chunk.materialId, title: top.chunk.title, chapter: top.chunk.chapter, version: top.chunk.version, excerpt: top.chunk.text, retrievalScore: Math.round(top.score * 100) }, ...(next?.score >= top.score * .82 ? [{ sourceId: next.chunk.materialId, title: next.chunk.title, chapter: next.chunk.chapter, version: next.chunk.version, excerpt: next.chunk.text, retrievalScore: Math.round(next.score * 100) }] : [])],
    })
  })
  acceptedTopics.sort((a, b) => (Number(b.weak) - Number(a.weak)) || b.pastQuestionFrequency - a.pastQuestionFrequency || b.confidence - a.confidence)
  const syllabusSummary = {
    title: clean(extracted.summary?.title) || `${curriculum.name} exam summary`,
    overview: clean(extracted.summary?.overview).slice(0, 600) || `${acceptedTopics.length} examinable topics were identified and ${rejectedTopics.length} unsupported or non-examinable items were removed.`,
    bulletPoints: acceptedTopics.map((topic) => topic.name),
    excludedContent: rejectedTopics.map((topic) => ({ topic: topic.name, reason: topic.reason })),
    administrativeNotes: (extracted.summary?.administrativeNotes || []).map(clean).filter(Boolean).slice(0, 8),
  }
  const analysis = {
    id: studyShieldStore.makeId('SSA'), schemaVersion: '1.0', status: 'awaiting_approval', createdAt: new Date().toISOString(),
    curriculum: { id: curriculum.id, name: curriculum.name, version: curriculum.version }, syllabus, syllabusSummary, acceptedTopics, rejectedTopics, retrievalTrace,
    metadata: { provider: extracted.provider, model: extracted.provider === 'groq' ? (process.env.GROQ_MODEL || 'llama-3.3-70b-versatile') : null, responseRepaired: extracted.repaired, groqUnavailable: Boolean(extracted.groqUnavailable), chunksSearched: chunks.length, materialsIngested: materials.length, embeddingDimensions: DIMENSIONS },
  }
  const validation = validateAnalysis(analysis)
  if (!validation.valid) { const error = new Error(`AI response failed schema validation: ${validation.errors.join('; ')}`); error.status = 502; throw error }
  analysis.validation = validation
  studyShieldStore.analyses.set(analysis.id, analysis)
  return analysis
}

const dateKey = (date) => date.toISOString().slice(0, 10)
const addDays = (date, days) => { const next = new Date(date); next.setUTCDate(next.getUTCDate() + days); return next }

function makePlan(analysis, input) {
  const exam = new Date(`${input.testDate}T00:00:00Z`)
  const start = new Date(`${input.startDate || new Date().toISOString().slice(0, 10)}T00:00:00Z`)
  if (Number.isNaN(exam.valueOf()) || exam <= start) { const error = new Error('Test date must be after the study start date.'); error.status = 400; throw error }
  const availability = input.dailyAvailability || { default: 60 }
  const defaultMinutes = Math.max(15, Math.min(480, Number(availability.default) || 60))
  const studyEnd = addDays(exam, -2)
  const days = []; for (let date = start; date <= studyEnd; date = addDays(date, 1)) days.push(new Date(date))
  if (!days.length) { const error = new Error('Allow at least two days before the test so StudyShield can keep a buffer day.'); error.status = 400; throw error }
  const topics = [...analysis.acceptedTopics]
  const queue = topics.flatMap((topic) => {
    const minutes = topic.weak ? 75 : topic.pastQuestionFrequency >= 2 ? 60 : 45
    return [{ topic, type: 'learn', minutes }, { topic, type: 'practice', minutes: Math.max(25, Math.round(minutes * .65)) }, { topic, type: 'revision', minutes: 25 }]
  })
  const sessions = []; let cursor = 0
  days.forEach((date, dayIndex) => {
    let remaining = Math.max(0, Math.min(480, Number(availability[dateKey(date)]) || defaultMinutes))
    while (remaining >= 15 && cursor < queue.length) {
      const item = queue[cursor]; const duration = Math.min(remaining, item.minutes, 60)
      sessions.push({ id: studyShieldStore.makeId('SES'), date: dateKey(date), startTime: input.preferredStartTime || '18:00', durationMinutes: duration, type: item.type, topicId: item.topic.id, topic: item.topic.name, priority: item.topic.weak ? 'high' : item.topic.pastQuestionFrequency >= 2 ? 'medium' : 'normal', status: 'pending' })
      remaining -= duration; item.minutes -= duration; if (item.minutes <= 0) cursor += 1
    }
    if (dayIndex > 0 && dayIndex % 3 === 0 && remaining >= 15 && topics.length) {
      const topic = topics[dayIndex % topics.length]
      sessions.push({ id: studyShieldStore.makeId('SES'), date: dateKey(date), startTime: input.preferredStartTime || '18:00', durationMinutes: Math.min(20, remaining), type: 'revision', topicId: topic.id, topic: topic.name, priority: 'medium', status: 'pending', automatic: true })
    }
  })
  const unscheduledMinutes = queue.slice(cursor).reduce((sum, item) => sum + item.minutes, 0)
  const plan = { id: studyShieldStore.makeId('SSP'), analysisId: analysis.id, status: 'draft', createdAt: new Date().toISOString(), testDate: dateKey(exam), bufferDate: dateKey(addDays(exam, -1)), sessions, unscheduledMinutes, completion: { completed: 0, total: sessions.length, percent: 0 }, settings: { dailyAvailability: availability, preferredStartTime: input.preferredStartTime || '18:00' } }
  studyShieldStore.plans.set(plan.id, plan); return plan
}

function updateSession(plan, sessionId, input) {
  const session = plan.sessions.find((item) => item.id === sessionId)
  if (!session) { const error = new Error('Study session not found.'); error.status = 404; throw error }
  if (input.status === 'completed') session.status = 'completed'
  if (input.status === 'pending') session.status = 'pending'
  if (input.status === 'missed') {
    session.status = 'missed'
    const exam = new Date(`${plan.testDate}T00:00:00Z`); const buffer = plan.bufferDate
    const occupied = new Map(plan.sessions.filter((item) => item.status !== 'missed').map((item) => [item.date, (plan.sessions.filter((row) => row.date === item.date && row.status !== 'missed').reduce((sum, row) => sum + row.durationMinutes, 0))]))
    let target = addDays(new Date(`${session.date}T00:00:00Z`), 1)
    while (target < exam && dateKey(target) !== buffer && (occupied.get(dateKey(target)) || 0) + session.durationMinutes > 120) target = addDays(target, 1)
    if (target < exam && dateKey(target) !== buffer) plan.sessions.push({ ...session, id: studyShieldStore.makeId('SES'), date: dateKey(target), status: 'pending', rescheduledFrom: session.id })
  }
  const completed = plan.sessions.filter((item) => item.status === 'completed').length
  plan.completion = { completed, total: plan.sessions.length, percent: plan.sessions.length ? Math.round(completed / plan.sessions.length * 100) : 0 }
  return plan
}

function calendar(plan) {
  const escape = (value) => String(value).replace(/[;,\\]/g, '\\$&').replace(/\n/g, '\\n')
  const events = plan.sessions.map((session) => {
    const start = `${session.date.replaceAll('-', '')}T${session.startTime.replace(':', '')}00`
    const [hour, minute] = session.startTime.split(':').map(Number); const endDate = new Date(`${session.date}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00Z`); endDate.setUTCMinutes(endDate.getUTCMinutes() + session.durationMinutes)
    const end = `${session.date.replaceAll('-', '')}T${String(endDate.getUTCHours()).padStart(2, '0')}${String(endDate.getUTCMinutes()).padStart(2, '0')}00`
    return `BEGIN:VEVENT\r\nUID:${session.id}@nirvoy\r\nDTSTART:${start}\r\nDTEND:${end}\r\nSUMMARY:${escape(`StudyShield: ${session.topic}`)}\r\nDESCRIPTION:${escape(`${session.type} · ${session.priority} priority`)}\r\nEND:VEVENT`
  })
  return `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Nirvoy//StudyShield AI//EN\r\nCALSCALE:GREGORIAN\r\n${events.join('\r\n')}\r\nEND:VCALENDAR\r\n`
}

module.exports = { analyze, makePlan, updateSession, calendar, validateAnalysis, curriculumById }
