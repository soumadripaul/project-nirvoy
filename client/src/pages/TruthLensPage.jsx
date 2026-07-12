import { useEffect, useState } from 'react'
import {
  FiAlertCircle, FiArrowLeft, FiBookOpen, FiCheck, FiChevronRight, FiClock,
  FiCopy, FiDatabase, FiFilePlus, FiFileText, FiLink, FiRefreshCw, FiSearch,
  FiShare2, FiShield, FiX, FiZap,
} from 'react-icons/fi'
import toast from 'react-hot-toast'
import api from '../services/api'
import './TruthLensPage.css'

const examples = [
  'Teachers may physically punish students',
  'The school must provide a receipt for every payment',
  'Students can request an assessment review within five school days',
]

function ResultCard({ result, onShare, onAttach }) {
  const safe = result.verdict === 'INSUFFICIENT_EVIDENCE'
  return <article className={`tl-result ${result.verdict.toLowerCase()}`}>
    <div className="tl-result-top">
      <div><span className="tl-label">VALIDATION RESULT</span><h2>{result.claim}</h2></div>
      <span className="tl-verdict">{safe ? <FiAlertCircle /> : <FiCheck />} [{result.verdict}]</span>
    </div>
    <div className="tl-score-grid">
      <div><span>CONFIDENCE</span><strong>{result.confidence}%</strong><i><b style={{ width: `${result.confidence}%` }} /></i></div>
      <div><span>RETRIEVAL</span><strong>{result.retrieval.score}%</strong><small>{result.retrieval.matchType}</small></div>
      <div><span>CONTRADICTION</span><strong>{result.contradictionScore}%</strong><small>Claim vs. regulation</small></div>
    </div>
    <p className="tl-explanation"><FiZap /> <span><b>Why this confidence?</b>{result.confidenceExplanation}</span></p>
    {result.source ? <div className="tl-source">
      <div className="tl-source-head"><span><FiBookOpen /> OFFICIAL RULEBOOK</span><em>Version {result.source.version} · Effective {result.source.effectiveDate}</em></div>
      <blockquote>“{result.source.quote}”</blockquote>
      <footer><span>Section {result.source.section} · Page {result.source.page}</span><span>{result.source.ruleId} · {result.source.title}</span></footer>
    </div> : <div className="tl-escalation"><FiAlertCircle /><div><b>No reliable regulatory section found</b><p>{result.escalation}</p></div></div>}
    {result.components?.length > 1 && <div className="tl-components"><span>CLAIM DECOMPOSITION</span>{result.components.map((item) => <i key={item.component} className={item.matched ? 'matched' : ''}>{item.component} {item.matched ? '✓' : '?'}</i>)}</div>}
    <div className="tl-result-actions"><button onClick={() => onShare(result)}><FiShare2 /> Share validation</button><button onClick={() => onAttach(result)}><FiLink /> Attach to complaint</button><span>Check ID {result.id}</span></div>
  </article>
}

function AdminIngest({ onClose }) {
  const [form, setForm] = useState({ code: '', title: '', version: '2026.2', text: '' })
  const [saving, setSaving] = useState(false)
  const submit = async (event) => {
    event.preventDefault(); setSaving(true)
    try {
      const { data: auth } = await api.post('/auth/verifier', { code: form.code })
      const rulebook = { title: form.title, version: form.version, text: form.text }
      const { data } = await api.post('/truthlens/admin/ingest', rulebook, { headers: { Authorization: `Bearer ${auth.token}` } })
      toast.success(`${data.chunks} chunks indexed · embeddings regenerated`); onClose()
    }
    catch (error) { toast.error(error.response?.data?.error || 'Could not ingest rulebook') }
    finally { setSaving(false) }
  }
  return <div className="tl-modal-backdrop" onMouseDown={onClose}><form className="tl-modal" onMouseDown={(e) => e.stopPropagation()} onSubmit={submit}>
    <button type="button" className="tl-close" onClick={onClose}><FiX /></button><span className="tl-label">ADMIN RULEBOOK INGESTION</span><h2>Index an official update</h2><p>Paste unstructured rulebook text. Paragraphs are chunked and embeddings regenerate automatically.</p>
    <label>Verifier code<input required type="password" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="Authorized staff only" /></label>
    <label>Document title<input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Student conduct circular" /></label>
    <label>Rule version<input required value={form.version} onChange={(e) => setForm({ ...form, version: e.target.value })} /></label>
    <label>Official text<textarea required minLength="20" rows="8" value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} placeholder="Paste official sections here. Separate chunks with a blank line." /></label>
    <button className="tl-primary" disabled={saving}>{saving ? <FiRefreshCw className="spin" /> : <FiDatabase />} {saving ? 'Regenerating…' : 'Chunk & regenerate embeddings'}</button>
  </form></div>
}

function TruthLensPage({ onHome, sharedToken = '' }) {
  const [claim, setClaim] = useState('')
  const [result, setResult] = useState(null)
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const [showAdmin, setShowAdmin] = useState(false)

  const loadHistory = () => api.get('/truthlens/history').then(({ data }) => setHistory(data)).catch(() => setHistory([]))
  useEffect(() => {
    loadHistory()
    if (sharedToken) api.get(`/truthlens/share/${sharedToken}`).then(({ data }) => setResult(data)).catch(() => toast.error('Shared validation was not found'))
  }, [sharedToken])

  const check = async (event) => {
    event?.preventDefault(); if (!claim.trim()) return
    setLoading(true)
    try { const { data } = await api.post('/truthlens/check', { claim }); setResult(data); loadHistory() }
    catch (error) { toast.error(error.response?.data?.error || 'TruthLens could not validate this claim') }
    finally { setLoading(false) }
  }
  const share = async (entry) => {
    try {
      const { data } = await api.post(`/truthlens/history/${entry.id}/share`)
      const url = `${window.location.origin}${window.location.pathname}${data.path}`
      await navigator.clipboard?.writeText(url); toast.success('Shareable validation link copied')
    } catch { toast.error('Could not create a share link') }
  }
  const attach = async (entry) => {
    const complaintId = window.prompt('Enter the complaint ID (for example SS-AB12CD34)')
    if (!complaintId) return
    try { await api.post(`/truthlens/history/${entry.id}/attach`, { complaintId: complaintId.trim() }); toast.success('Fact check attached to complaint') }
    catch (error) { toast.error(error.response?.data?.error || 'Could not attach fact check') }
  }

  return <div className="truthlens-page">
    <header className="tl-header"><button className="tl-brand" onClick={onHome}><span><FiShield /></span><strong>NIRVOY<small>PROTOCOL</small></strong></button><button className="tl-back" onClick={onHome}><FiArrowLeft /> All missions</button><div className="tl-status"><i /> RULEBOOK 2026.1 · INDEX ONLINE</div></header>
    <div className="tl-toolbar"><div><span>MISSION 06 · REGULATORY INTELLIGENCE</span><b><FiSearch /> TruthLens <em>citation-first fact checking</em></b></div><nav><button className={!showHistory ? 'active' : ''} onClick={() => setShowHistory(false)}><FiSearch /> Check claim</button><button className={showHistory ? 'active' : ''} onClick={() => { setShowHistory(true); loadHistory() }}><FiClock /> History <span>{history.length}</span></button><button onClick={() => setShowAdmin(true)}><FiFilePlus /> Ingest rules</button></nav></div>
    <main className="tl-main">
      {showHistory ? <section className="tl-history"><div className="tl-section-head"><div><span className="tl-label">AUDIT TRAIL</span><h1>Fact-check history</h1></div><button onClick={() => setShowHistory(false)}>New check <FiChevronRight /></button></div>{history.length ? <div className="tl-history-list">{history.map((item) => <button key={item.id} onClick={() => { setResult(item); setShowHistory(false) }}><span className={`tl-mini-verdict ${item.verdict.toLowerCase()}`}>[{item.verdict}]</span><div><b>{item.claim}</b><small>{new Date(item.checkedAt).toLocaleString()} · {item.source ? `Section ${item.source.section}` : 'Escalation required'}</small></div><strong>{item.confidence}%</strong><FiChevronRight /></button>)}</div> : <div className="tl-empty"><FiFileText /><b>No checks yet</b><p>Your validation history will appear here.</p></div>}</section> : <>
        <section className="tl-hero"><div className="tl-hero-copy"><span className="tl-label">CITATION-FIRST FACT CHECKING</span><h1>Check the rule.<br /><em>Know the truth.</em></h1><p>TruthLens compares a natural-language claim against the official school rulebook using exact and semantic retrieval—then shows the evidence, not just an answer.</p></div><div className="tl-proof"><FiBookOpen /><span><b>6</b> seeded rules</span><i /><span><b>96D</b> local vectors</span><i /><span><b>0</b> invented citations</span></div></section>
        <form className="tl-search-card" onSubmit={check}><label htmlFor="truth-claim">What claim do you want to verify?</label><div className="tl-search-box"><FiSearch /><textarea id="truth-claim" value={claim} onChange={(e) => setClaim(e.target.value)} rows="2" placeholder="Example: Teachers may physically punish students" /><button className="tl-primary" disabled={loading || !claim.trim()}>{loading ? <FiRefreshCw className="spin" /> : <FiZap />} {loading ? 'Checking rules…' : 'Check claim'}</button></div><div className="tl-examples"><span>TRY A CLAIM</span>{examples.map((example) => <button type="button" key={example} onClick={() => setClaim(example)}>{example}<FiChevronRight /></button>)}</div></form>
        {result ? <ResultCard result={result} onShare={share} onAttach={attach} /> : <section className="tl-how"><div><span>01</span><FiCopy /><b>Claim decomposition</b><p>Breaks complex statements into checkable parts.</p></div><div><span>02</span><FiDatabase /><b>Hybrid retrieval</b><p>Combines normalized exact matching and semantic vectors.</p></div><div><span>03</span><FiBookOpen /><b>Citation-first verdict</b><p>Returns a verdict only when a real section supports it.</p></div></section>}
      </>}
    </main>
    {showAdmin && <AdminIngest onClose={() => setShowAdmin(false)} />}
  </div>
}

export default TruthLensPage
