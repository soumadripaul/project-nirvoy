import { useEffect, useMemo, useState } from 'react'
import {
  FiAlertCircle, FiArrowLeft, FiBookOpen, FiCalendar, FiCheck, FiCheckCircle,
  FiChevronDown, FiClock, FiCode, FiDatabase, FiDownload,
  FiFileText, FiRefreshCw, FiSearch, FiShield, FiTarget, FiTrendingUp, FiXCircle, FiZap,
} from 'react-icons/fi'
import toast from 'react-hot-toast'
import api from '../services/api'
import { askTruthLensRag } from '../services/truthLensRagApi'
import './StudyShieldPage.css'

const day = (offset) => { const value = new Date(); value.setDate(value.getDate() + offset); return value.toISOString().slice(0, 10) }
const sampleSyllabus = `Grade 8 Science — First Term Examination
Chapter 1: Characteristics of living organisms and five-kingdom classification. Use classification keys and scientific naming.
Chapter 2: Explain cell division and growth. Compare inherited and acquired traits. Review human reproductive health as enrichment only.
Chapter 3: Diffusion, osmosis, concentration gradients and movement across a semi-permeable membrane. Conduct the plant tissue osmosis practical.
Administrative note: Bring a ruler and arrive 20 minutes before the examination.`
const sampleTextbook = `Chapter 3: Diffusion and Osmosis
Diffusion is the net movement of particles from higher to lower concentration. Osmosis is the movement of water across a semi-permeable membrane. Learners investigate osmosis using plant tissue and compare the results.
Chapter 4 enrichment: Advanced active transport is optional and not examinable in the first term.`
const sampleQuestions = `2025: Compare diffusion and osmosis. Explain osmosis using a plant-cell example.
2024: Describe inherited and acquired traits. Compare diffusion and osmosis.
2023: Construct a classification key for five organisms.`

function Header({ onHome, view, setView, analysis, plan }) {
  return <><header className="ss-header"><button className="ss-brand" onClick={onHome}><span><FiShield /></span><strong>NIRVOY<small>PROTOCOL</small></strong></button><button className="ss-home" onClick={onHome}><FiArrowLeft /> All missions</button><div className="ss-online"><i /> STUDY ENGINE ONLINE</div></header>
    <div className="ss-toolbar"><div><span>MISSION 03 · ACADEMIC DEFENSE</span><b><FiBookOpen /> StudyShield AI <em>evidence-backed exam planning</em></b></div><nav><button className={view === 'build' ? 'active' : ''} onClick={() => setView('build')}><FiFileText /> Analyze</button><button disabled={!analysis} className={view === 'review' ? 'active' : ''} onClick={() => setView('review')}><FiSearch /> Topic review {analysis && <span>{analysis.acceptedTopics.length + analysis.rejectedTopics.length}</span>}</button><button disabled={!plan} className={view === 'plan' ? 'active' : ''} onClick={() => setView('plan')}><FiCalendar /> Study plan</button><button disabled={!analysis} className={view === 'trace' ? 'active' : ''} onClick={() => setView('trace')}><FiDatabase /> Retrieval trace</button></nav></div></>
}

function Source({ citation }) {
  const [open, setOpen] = useState(false)
  return <div className="ss-citation"><button onClick={() => setOpen(!open)}><FiBookOpen /><span><b>{citation.title}</b><small>{citation.chapter} · Version {citation.version}</small></span><em>{citation.retrievalScore}% match</em><FiChevronDown className={open ? 'open' : ''} /></button>{open && <blockquote>“{citation.excerpt}”</blockquote>}</div>
}

function Review({ analysis, onPlan, planning }) {
  const [panel, setPanel] = useState('accepted')
  return <section className="ss-review"><div className="ss-page-title"><div><span className="ss-kicker">CROSS-REFERENCE COMPLETE</span><h1>What to study—and what to skip.</h1><p>Every decision is grounded in the selected curriculum and ingested materials.</p></div><button className="ss-primary" onClick={onPlan} disabled={!analysis.acceptedTopics.length || planning}>{planning ? <FiRefreshCw className="spin" /> : <FiCalendar />} {planning ? 'Balancing sessions…' : 'Build countdown plan'}</button></div>
    <div className="ss-validation"><span><FiCheckCircle /> JSON schema valid</span><span><FiDatabase /> {analysis.metadata.chunksSearched} chunks searched</span><span><FiZap /> {analysis.metadata.provider === 'groq' ? analysis.metadata.model : 'Local extraction fallback'}</span><span className={analysis.metadata.responseRepaired ? 'warn' : ''}>{analysis.metadata.responseRepaired ? 'AI response repaired' : 'No repair required'}</span></div>
    <article className="ss-summary"><header><span><FiZap /></span><div><small>AI SYLLABUS SUMMARY</small><h2>{analysis.syllabusSummary.title}</h2></div><em>{analysis.metadata.provider === 'groq' ? 'GROQ GENERATED · RAG VERIFIED' : 'LOCAL FALLBACK · RAG VERIFIED'}</em></header><p>{analysis.syllabusSummary.overview}</p><div className="ss-summary-grid"><section><b>EXAM FOCUS</b><ul>{analysis.syllabusSummary.bulletPoints.map((bullet) => <li key={bullet}><FiCheck /> <span>{bullet}</span></li>)}</ul></section><section className="excluded"><b>REMOVED FROM SCOPE</b>{analysis.syllabusSummary.excludedContent.length ? <ul>{analysis.syllabusSummary.excludedContent.map((item) => <li key={item.topic}><FiXCircle /> <span>{item.topic}<small>{item.reason}</small></span></li>)}</ul> : <div className="ss-summary-clear"><FiCheckCircle /> No unsupported content detected.</div>}</section></div>{analysis.syllabusSummary.administrativeNotes.length > 0 && <footer><FiAlertCircle /><span><b>Administrative notes kept outside the study plan</b>{analysis.syllabusSummary.administrativeNotes.join(' · ')}</span></footer>}</article>
    <div className="ss-review-tabs"><button className={panel === 'accepted' ? 'active' : ''} onClick={() => setPanel('accepted')}><FiCheck /> Accepted topics <b>{analysis.acceptedTopics.length}</b></button><button className={panel === 'rejected' ? 'active rejected' : ''} onClick={() => setPanel('rejected')}><FiXCircle /> Rejected topics <b>{analysis.rejectedTopics.length}</b></button></div>
    {panel === 'accepted' ? <div className="ss-topic-list">{analysis.acceptedTopics.map((topic, index) => <article className="ss-topic accepted" key={topic.id}><div className="ss-topic-number">{String(index + 1).padStart(2, '0')}</div><div className="ss-topic-main"><div className="ss-topic-head"><div><span className="ss-accepted"><FiCheck /> EXAMINABLE</span>{topic.weak && <span className="ss-weak"><FiTarget /> WEAK TOPIC PRIORITY</span>}<h2>{topic.name}</h2></div><div className="ss-confidence"><b>{topic.confidence}%</b><small>confidence</small><i><span style={{ width: `${topic.confidence}%` }} /></i></div></div><p>{topic.summary}</p><div className="ss-frequency"><FiTrendingUp /><b>Past-question frequency</b><span>{topic.pastQuestionFrequency ? `${topic.pastQuestionFrequency} matching question chunks` : 'No direct recurrence found'}</span></div>{topic.citations.map((citation, citationIndex) => <Source key={`${topic.id}-${citation.sourceId}-${citationIndex}`} citation={citation} />)}</div></article>)}</div> : <div className="ss-topic-list">{analysis.rejectedTopics.length ? analysis.rejectedTopics.map((topic, index) => <article className="ss-topic rejected" key={`${topic.name}-${index}`}><div className="ss-topic-number"><FiXCircle /></div><div className="ss-topic-main"><span className="ss-rejected">REMOVED FROM PLAN</span><h2>{topic.name}</h2><div className="ss-reason"><FiAlertCircle /><span><b>Why StudyShield rejected this</b>{topic.reason}</span></div>{topic.closestSource && <small>Closest reviewed source: {topic.closestSource}</small>}</div></article>) : <div className="ss-empty"><FiCheckCircle /><h2>No unsupported topics</h2><p>Every extracted syllabus topic was supported by official material.</p></div>}</div>}
  </section>
}

function RagAssistant() {
  const [ragQuestion, setRagQuestion] = useState('')
  const [ragAnswer, setRagAnswer] = useState('')
  const [ragLoading, setRagLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [selectedFile, setSelectedFile] = useState(null)
  const [uploadMessage, setUploadMessage] = useState('')

  const askRag = async (event) => {
    event?.preventDefault()
    if (!ragQuestion.trim()) return
    setRagLoading(true)
    try {
      const { answer } = await askTruthLensRag(ragQuestion.trim())
      setRagAnswer(answer)
    } catch (error) {
      toast.error(error.response?.data?.error || 'Could not ask StudyShield RAG')
    } finally {
      setRagLoading(false)
    }
  }

  const uploadPdf = async (event) => {
    event?.preventDefault()
    if (!selectedFile) return
    const formData = new FormData()
    formData.append('pdf', selectedFile)
    setUploading(true)
    setUploadMessage('')
    try {
      const { data } = await api.post('/rag/ingest-pdfs', formData, { headers: { 'Content-Type': 'multipart/form-data' } })
      const chunkLabel = data.chunks ? `${data.chunks} chunks` : 'no chunks'
      setUploadMessage(`Uploaded successfully · ${chunkLabel} indexed`)
      toast.success(`PDF ingested · ${chunkLabel} indexed`)
    } catch (error) {
      const message = error.response?.data?.error || 'Could not upload the PDF'
      setUploadMessage(message)
      toast.error(message)
    } finally {
      setUploading(false)
    }
  }

  return <section className="ss-rag-card"><div className="ss-rag-head"><div><span className="ss-kicker">MISSION 03 · RAG ASSISTANCE</span><h2>Ask the policy base before you lock the study plan.</h2></div><span className="ss-rag-pill">StudyShield AI</span></div><form className="ss-rag-form" onSubmit={askRag}><textarea value={ragQuestion} onChange={(e) => setRagQuestion(e.target.value)} rows="3" placeholder="Example: What is the attendance rule for final exams?" /><button className="ss-primary" disabled={ragLoading || !ragQuestion.trim()}>{ragLoading ? <FiRefreshCw className="spin" /> : <FiZap />} {ragLoading ? 'Thinking…' : 'Ask RAG'}</button></form><form className="ss-rag-upload-form" onSubmit={uploadPdf}><label className="ss-rag-upload"><input type="file" accept="application/pdf" onChange={(e) => setSelectedFile(e.target.files?.[0] || null)} /><span>{selectedFile ? selectedFile.name : 'Choose a PDF to ingest'}</span></label><button className="ss-primary" type="submit" disabled={uploading || !selectedFile}>{uploading ? <FiRefreshCw className="spin" /> : <FiDatabase />} {uploading ? 'Uploading…' : 'Upload PDF'}</button></form>{uploadMessage ? <div className="ss-rag-status">{uploadMessage}</div> : null}{ragAnswer ? <div className="ss-rag-answer"><b>Answer</b><p>{ragAnswer}</p></div> : null}</section>
}

function Setup({ curricula, form, setForm, analyze, loading }) {
  const [advanced, setAdvanced] = useState(false)
  return <section className="ss-build"><div className="ss-hero"><div><span className="ss-kicker">SYLLABUS INTELLIGENCE, NOT GUESSWORK</span><h1>Turn a long syllabus into a plan you can trust.</h1><p>StudyShield cross-references Kuddus’s syllabus with textbook chapters and past questions, removes non-examinable content, then balances the work before test day.</p></div><div className="ss-hero-proof"><div><FiDatabase /><b>Contextual RAG</b><small>128-dimensional local vector index</small></div><div><FiBookOpen /><b>Source-first decisions</b><small>Citation on every accepted topic</small></div><div><FiShield /><b>You approve the plan</b><small>Nothing activates automatically</small></div></div></div>
    <RagAssistant />
    <form className="ss-form" onSubmit={analyze}><div className="ss-form-main"><div className="ss-step"><span>01</span><div><b>Paste Kuddus’s full syllabus</b><small>Long-form input · up to 20,000 characters</small></div></div><textarea required minLength="40" rows="11" value={form.syllabus} onChange={(e) => setForm({ ...form, syllabus: e.target.value })} placeholder="Paste the complete syllabus, teacher instructions, included chapters and exclusions…" /><div className="ss-char-count">{form.syllabus.length.toLocaleString()} / 20,000 characters</div>
      <button type="button" className="ss-advanced-toggle" onClick={() => setAdvanced(!advanced)}><FiDatabase /> Official material ingestion <span>{advanced ? 'Hide' : 'Add textbook & past questions'}</span><FiChevronDown className={advanced ? 'open' : ''} /></button>
      {advanced && <div className="ss-ingest"><label><span><FiBookOpen /> TEXTBOOK CHAPTER STRUCTURE</span><textarea rows="7" value={form.textbook} onChange={(e) => setForm({ ...form, textbook: e.target.value })} placeholder="Paste chapter headings and textbook content…" /></label><label><span><FiFileText /> PAST-QUESTION ARCHIVE</span><textarea rows="7" value={form.questions} onChange={(e) => setForm({ ...form, questions: e.target.value })} placeholder="Paste dated past questions…" /></label></div>}</div>
      <aside className="ss-form-side"><div className="ss-step"><span>02</span><div><b>Set the study boundary</b><small>Used to weight and schedule topics</small></div></div><label>CURRICULUM VERSION<select value={form.curriculumId} onChange={(e) => setForm({ ...form, curriculumId: e.target.value })}>{curricula.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.version}{item.active ? ' (current)' : ''}</option>)}</select></label><div className="ss-two"><label>START DATE<input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></label><label>TEST DATE<input required type="date" min={day(2)} value={form.testDate} onChange={(e) => setForm({ ...form, testDate: e.target.value })} /></label></div><label>DAILY AVAILABILITY<div className="ss-unit"><input type="number" min="15" max="480" value={form.minutes} onChange={(e) => setForm({ ...form, minutes: e.target.value })} /><span>minutes / day</span></div></label><label>PREFERRED START TIME<input type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} /></label><label>WEAK TOPICS<input value={form.weakTopics} onChange={(e) => setForm({ ...form, weakTopics: e.target.value })} placeholder="e.g. osmosis, heredity" /><small>Comma-separated; these receive more time.</small></label><div className="ss-buffer"><FiShield /><span><b>Buffer day protected</b>The day before the test stays session-free.</span></div><button className="ss-primary wide" disabled={loading || form.syllabus.length < 40}>{loading ? <FiRefreshCw className="spin" /> : <FiZap />} {loading ? 'Retrieving & validating…' : 'Analyze syllabus'}</button></aside></form>
  </section>
}

function Plan({ plan, approve, update, download }) {
  const grouped = useMemo(() => Object.entries(plan.sessions.reduce((output, session) => ({ ...output, [session.date]: [...(output[session.date] || []), session] }), {})).sort(([a], [b]) => a.localeCompare(b)), [plan])
  return <section className="ss-plan"><div className="ss-page-title"><div><span className="ss-kicker">{plan.status === 'active' ? 'ACTIVE COUNTDOWN' : 'HUMAN APPROVAL REQUIRED'}</span><h1>{plan.status === 'active' ? 'Your study countdown.' : 'Review before activation.'}</h1><p>Work is balanced around available time, weak topics, past-question weight, revision, and a protected buffer day.</p></div><div className="ss-plan-actions"><button onClick={download}><FiDownload /> Export calendar</button>{plan.status !== 'active' && <button className="ss-primary" onClick={approve}><FiCheckCircle /> Approve & activate</button>}</div></div>
    <div className="ss-plan-metrics"><article><span>TEST DATE</span><b>{new Date(`${plan.testDate}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</b><small><FiClock /> Countdown target</small></article><article><span>PLANNED SESSIONS</span><b>{plan.sessions.length}</b><small>Learn · practice · revise</small></article><article><span>COMPLETION</span><b>{plan.completion.percent}%</b><i><span style={{ width: `${plan.completion.percent}%` }} /></i></article><article className="buffer"><span>BUFFER DAY</span><b>{new Date(`${plan.bufferDate}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</b><small><FiShield /> No sessions scheduled</small></article></div>
    {plan.unscheduledMinutes > 0 && <div className="ss-load-warning"><FiAlertCircle /><span><b>{plan.unscheduledMinutes} minutes exceed current availability.</b> Increase daily time or move the start date earlier to cover every recommended block.</span></div>}
    <div className="ss-days">{grouped.map(([date, sessions], dayIndex) => <article className="ss-day" key={date}><header><span>DAY {String(dayIndex + 1).padStart(2, '0')}</span><b>{new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}</b><em>{sessions.reduce((sum, item) => sum + item.durationMinutes, 0)} min</em></header><div>{sessions.map((session) => <div className={`ss-session ${session.status}`} key={session.id}><button className="ss-check" disabled={plan.status !== 'active'} onClick={() => update(session, session.status === 'completed' ? 'pending' : 'completed')}>{session.status === 'completed' && <FiCheck />}</button><span className={`ss-type ${session.type}`}>{session.type}</span><p><b>{session.topic}</b><small>{session.startTime} · {session.durationMinutes} min · {session.priority} priority {session.rescheduledFrom ? '· rescheduled' : ''}</small></p>{plan.status === 'active' && session.status === 'pending' && <button className="ss-missed" onClick={() => update(session, 'missed')}>Missed</button>}</div>)}</div></article>)}</div>
    <div className="ss-buffer-day"><FiShield /><div><b>Protected buffer day · {plan.bufferDate}</b><p>Rest, pack materials, and use only for emergency catch-up. StudyShield never schedules routine work here.</p></div></div>
  </section>
}

function Trace({ analysis }) {
  return <section className="ss-trace"><div className="ss-page-title"><div><span className="ss-kicker">RETRIEVAL TRANSPARENCY</span><h1>See what the model searched.</h1><p>Inspect the vector candidates used for every acceptance or rejection decision.</p></div><button onClick={() => navigator.clipboard?.writeText(JSON.stringify(analysis, null, 2)).then(() => toast.success('Structured JSON copied'))}><FiCode /> Copy analysis JSON</button></div><div className="ss-trace-meta"><span>Embedding space <b>{analysis.metadata.embeddingDimensions}D</b></span><span>Materials <b>{analysis.metadata.materialsIngested}</b></span><span>Chunks <b>{analysis.metadata.chunksSearched}</b></span><span>Schema <b>{analysis.schemaVersion}</b></span></div><div className="ss-trace-list">{analysis.retrievalTrace.map((trace, index) => <article key={`${trace.topic}-${index}`}><header><span>{String(index + 1).padStart(2, '0')}</span><div><b>{trace.topic}</b><small>Query tokens: {trace.queryTokens.join(' · ') || 'none'}</small></div></header>{trace.candidates.map((candidate) => <div className="ss-candidate" key={candidate.chunkId}><span>{candidate.chunkId}</span><p>{candidate.source}</p><i><b style={{ width: `${candidate.score}%` }} /></i><strong>{candidate.score}%</strong></div>)}</article>)}</div></section>
}

export default function StudyShieldPage({ onHome }) {
  const [view, setView] = useState('build'); const [curricula, setCurricula] = useState([]); const [analysis, setAnalysis] = useState(null); const [plan, setPlan] = useState(null); const [loading, setLoading] = useState(false); const [planning, setPlanning] = useState(false)
  const [form, setForm] = useState({ syllabus: sampleSyllabus, textbook: sampleTextbook, questions: sampleQuestions, curriculumId: 'nctb-science-8-2026', startDate: day(0), testDate: day(14), minutes: 75, startTime: '18:00', weakTopics: 'osmosis, inherited traits' })
  useEffect(() => { api.get('/studyshield/curricula').then(({ data }) => setCurricula(data)).catch(() => toast.error('Could not load curriculum versions')) }, [])
  const runAnalysis = async (event) => { event.preventDefault(); setLoading(true); try { const materials = [{ type: 'textbook', title: 'Uploaded textbook chapters', chapter: 'Uploaded structure', text: form.textbook }, { type: 'past_question', title: 'Uploaded past-question archive', chapter: 'Past questions', text: form.questions }]; const { data } = await api.post('/studyshield/analyze', { syllabus: form.syllabus, curriculumId: form.curriculumId, materials, weakTopics: form.weakTopics.split(',').map((item) => item.trim()).filter(Boolean) }); setAnalysis(data); setPlan(null); setView('review'); toast.success(`${data.acceptedTopics.length} examinable topics verified`) } catch (error) { toast.error(error.response?.data?.error || 'StudyShield could not analyze this syllabus') } finally { setLoading(false) } }
  const buildPlan = async () => { setPlanning(true); try { const { data } = await api.post(`/studyshield/analyses/${analysis.id}/plan`, { startDate: form.startDate, testDate: form.testDate, preferredStartTime: form.startTime, dailyAvailability: { default: Number(form.minutes) } }); setPlan(data); setView('plan') } catch (error) { toast.error(error.response?.data?.error || 'Could not build the plan') } finally { setPlanning(false) } }
  const approve = async () => { try { const { data } = await api.post(`/studyshield/plans/${plan.id}/approve`); setPlan(data); toast.success('Study plan approved and activated') } catch { toast.error('Could not activate the plan') } }
  const update = async (session, status) => { try { const { data } = await api.patch(`/studyshield/plans/${plan.id}/sessions/${session.id}`, { status }); setPlan({ ...data, sessions: [...data.sessions] }); toast.success(status === 'missed' ? 'Missed task moved to the next balanced day' : 'Progress updated') } catch (error) { toast.error(error.response?.data?.error || 'Could not update the session') } }
  const download = async () => { try { const { data } = await api.get(`/studyshield/plans/${plan.id}/calendar`, { responseType: 'blob' }); const url = URL.createObjectURL(data); const anchor = document.createElement('a'); anchor.href = url; anchor.download = `studyshield-${plan.testDate}.ics`; anchor.click(); URL.revokeObjectURL(url) } catch { toast.error('Could not export calendar') } }
  return <div className="studyshield-page"><Header onHome={onHome} view={view} setView={setView} analysis={analysis} plan={plan} /><main className="ss-main">{view === 'build' && <Setup curricula={curricula} form={form} setForm={setForm} analyze={runAnalysis} loading={loading} />}{view === 'review' && analysis && <Review analysis={analysis} onPlan={buildPlan} planning={planning} />}{view === 'plan' && plan && <Plan plan={plan} approve={approve} update={update} download={download} />}{view === 'trace' && analysis && <Trace analysis={analysis} />}</main></div>
}
