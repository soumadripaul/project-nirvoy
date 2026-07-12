import { useCallback, useEffect, useState } from 'react'
import { FiAlertTriangle, FiArrowLeft, FiArrowRight, FiBarChart2, FiBookOpen, FiEye, FiEyeOff, FiFileText, FiGrid, FiLock, FiSearch, FiShield, FiZap } from 'react-icons/fi'
import { Toaster } from 'react-hot-toast'
import ClearSightApp from './App'
import JusticeLedgerPage from './pages/JusticeLedgerPage'
import LoginPage from './pages/LoginPage'
import PrivacyPage from './pages/PrivacyPage'
import ReportPage from './pages/ReportPage'
import TrackingPage from './pages/TrackingPage'
import TruthLensPage from './pages/TruthLensPage'
import StudyShieldPage from './pages/StudyShieldPage'
import RescueFlare from './rescue/RescueFlare'
import api, { clearStudentToken, setStudentToken } from './services/api'
import './Portal.css'

const missions = [
  {
    id: 'studyshield', number: '03', eyebrow: 'Evidence-backed study planning', name: 'StudyShield AI',
    description: 'Cross-check a syllabus against official chapters and past questions, then build an approved exam countdown.',
    action: 'Shield my study time', icon: FiBookOpen, accent: 'study', tags: ['Contextual RAG', 'Smart schedule'],
  },
  {
    id: 'shadowstrike', number: '01', eyebrow: 'Anonymous accountability', name: 'ShadowStrike',
    description: 'Report classroom injustice through an identity-detached, encrypted channel.',
    action: 'Open secure channel', icon: FiEyeOff, accent: 'lime', tags: ['Anonymous reports', 'Private status'],
  },
  {
    id: 'clearsight', number: '02', eyebrow: 'Accessible seating', name: 'ClearSight',
    description: 'Build a classroom plan that balances height, access needs, and clear sightlines.',
    action: 'Plan the classroom', icon: FiEye, accent: 'blue', tags: ['Room builder', 'Smart arrangement'],
  },
  {
    id: 'ledger', number: '04', eyebrow: 'Collective evidence', name: 'JusticeLedger',
    description: 'Turn repeated small injustices into visible, measurable patterns without collecting identity.',
    action: 'Open the ledger', icon: FiBarChart2, accent: 'coral', tags: ['Incident log', 'Live analytics'],
  },
  {
    id: 'rescueflare', number: '05', eyebrow: 'Immediate school response', name: 'RescueFlare',
    description: 'Send a low-latency distress signal to Biltu and Miltu, even through a temporary connection loss.',
    action: 'Open SOS response', icon: FiAlertTriangle, accent: 'rescue', tags: ['Live SOS', 'Offline-ready'],
  },
  {
    id: 'truthlens', number: '06', eyebrow: 'Regulatory fact checking', name: 'TruthLens',
    description: 'Test a school claim against the official rulebook and see the exact evidence behind the verdict.',
    action: 'Check a claim', icon: FiSearch, accent: 'truth', tags: ['Hybrid retrieval', 'Exact citations'],
  },
]

function goTo(module = '') {
  window.location.hash = module ? `/${module}` : '/'
}

function currentRoute() {
  return window.location.hash.replace(/^#\/?/, '').split('/')[0] || 'home'
}

function NirvoyBrand({ dark = false }) {
  return <button className={`nirvoy-brand ${dark ? 'dark' : ''}`} onClick={() => goTo()} aria-label="Nirvoy mission control">
    <span><FiShield /></span><strong>NIRVOY<small>PROTOCOL</small></strong>
  </button>
}

function MissionControl() {
  return <div className="mission-control">
    <header className="home-header"><NirvoyBrand /><div className="online"><i /> 6 MISSIONS ONLINE</div></header>
    <main className="home-main">
      <section className="home-hero">
        <div className="hero-copy"><p><FiZap /> CLASSROOM JUSTICE INFRASTRUCTURE</p><h1>Protection is stronger<br />when every signal <em>connects.</em></h1><span>Nirvoy links private reporting, accessible classroom planning, collective evidence, and immediate school response into one student-first safety system.</span></div>
        <div className="orbit" aria-hidden="true"><div className="orbit-ring ring-one" /><div className="orbit-ring ring-two" /><div className="orbit-core"><FiShield /><b>NIRVOY</b><small>Protection loop</small></div><span className="satellite sat-one"><FiEyeOff /></span><span className="satellite sat-two"><FiGrid /></span><span className="satellite sat-three"><FiBarChart2 /></span><span className="satellite sat-four"><FiAlertTriangle /></span></div>
      </section>
      <section className="mission-section">
        <div className="mission-heading"><div><p>CONNECTED TOOLKIT</p><h2>Choose a mission</h2></div><span>Each tool works independently. Together, they make patterns visible and classrooms safer.</span></div>
        <div className="mission-grid">{missions.map(({ id, number, eyebrow, name, description, action, icon: Icon, accent, tags }) => <button className={`mission-card ${accent}`} onClick={() => goTo(id)} key={id}>
          <div className="card-top"><span>MISSION {number}</span><i><Icon /></i></div><p>{eyebrow}</p><h3>{name}</h3><div className="card-description">{description}</div><div className="tag-row">{tags.map((tag) => <span key={tag}>{tag}</span>)}</div><footer><b>{action}</b><FiArrowRight /></footer>
        </button>)}</div>
        <div className="trust-strip"><span><FiLock /><b>Privacy stays local<small>Each mission collects only what it needs.</small></b></span><span><FiZap /><b>Signals become action<small>Clear tools turn classroom problems into next steps.</small></b></span><span><FiShield /><b>Students stay protected<small>Safety remains the boundary across every workflow.</small></b></span></div>
      </section>
    </main>
  </div>
}

function ShadowStrikeModule({ start = 'report' }) {
  const [token, setToken] = useState(localStorage.getItem('ss_token') || '')
  const [tab, setTab] = useState(start)
  const [reports, setReports] = useState([])
  const [loading, setLoading] = useState(false)

  useEffect(() => { if (token) setStudentToken(token) }, [token])
  const loadReports = useCallback(async () => {
    if (!token) return
    setLoading(true)
    try { const { data } = await api.get('/complaints/mine'); setReports(data) } catch { setReports([]) } finally { setLoading(false) }
  }, [token])

  if (!token) return <div className="module-page shadow-gateway"><LoginPage onLogin={(value) => { setStudentToken(value); setToken(value) }} /></div>

  return <div className="module-page shadow-module">
    <header className="shadow-header"><NirvoyBrand dark /><button className="back-to-missions" onClick={() => goTo()}><FiArrowLeft /> All missions</button><div className="channel-state"><i /> Secure channel active</div></header>
    <div className="module-toolbar shadow-toolbar"><div><span>MISSION 01 · SHADOWSTRIKE</span><b><FiEyeOff /> ShadowStrike <em>secure channel</em></b></div><nav><button className={tab === 'report' ? 'active' : ''} onClick={() => setTab('report')}><FiFileText /> File report</button><button className={tab === 'tracking' ? 'active' : ''} onClick={() => { setTab('tracking'); loadReports() }}><FiSearch /> My activity</button><button className={tab === 'privacy' ? 'active' : ''} onClick={() => setTab('privacy')}><FiShield /> Privacy</button><button className="sign-out" onClick={() => { clearStudentToken(); setToken('') }}>Sign out</button></nav></div>
    <main className="legacy-content shadow-content">{tab === 'report' && <ReportPage onSubmitted={() => { setTab('tracking'); loadReports() }} />}{tab === 'tracking' && <TrackingPage reports={reports} loading={loading} />}{tab === 'privacy' && <PrivacyPage />}</main>
  </div>
}

function LedgerModule() {
  const [incidents, setIncidents] = useState([])
  const [catalog, setCatalog] = useState({})
  const [loading, setLoading] = useState(true)
  const loadLedger = useCallback(async () => {
    setLoading(true)
    try {
      const [{ data: rows }, { data: foods }] = await Promise.all([api.get('/ledger/incidents'), api.get('/ledger/catalog')])
      setIncidents(rows); setCatalog(foods)
    } catch { setIncidents([]) } finally { setLoading(false) }
  }, [])
  useEffect(() => {
    let active = true
    Promise.all([api.get('/ledger/incidents'), api.get('/ledger/catalog')])
      .then(([{ data: rows }, { data: foods }]) => { if (active) { setIncidents(rows); setCatalog(foods) } })
      .catch(() => { if (active) setIncidents([]) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])
  return <div className="module-page ledger-module"><header className="ledger-header"><NirvoyBrand dark /><button className="back-to-missions" onClick={() => goTo()}><FiArrowLeft /> All missions</button><div className="ledger-live"><i /> LIVE AGGREGATE LEDGER</div></header><main className="ledger-shell"><JusticeLedgerPage incidents={incidents} catalog={catalog} loading={loading} refresh={loadLedger} addIncident={(item) => setIncidents((current) => [item, ...current])} /></main></div>
}

function ClearSightModule() {
  return <div className="clearsight-module"><button className="floating-home" onClick={() => goTo()}><FiArrowLeft /> Mission control</button><ClearSightApp /></div>
}

function RescueFlareModule() {
  return <div className="rescueflare-module"><button className="rescue-home" onClick={() => goTo()}><FiArrowLeft /> Mission control</button><RescueFlare /></div>
}

function TruthLensModule() {
  const parts = window.location.hash.replace(/^#\/?/, '').split('/')
  return <TruthLensPage onHome={() => goTo()} sharedToken={parts[1] === 'share' ? parts[2] : ''} />
}

function StudyShieldModule() { return <StudyShieldPage onHome={() => goTo()} /> }

function Portal() {
  const [route, setRoute] = useState(currentRoute)
  useEffect(() => { const update = () => { setRoute(currentRoute()); window.scrollTo(0, 0) }; window.addEventListener('hashchange', update); if (!window.location.hash) window.location.hash = '/'; return () => window.removeEventListener('hashchange', update) }, [])
  return <><Toaster position="top-center" />{route === 'shadowstrike' ? <ShadowStrikeModule /> : route === 'clearsight' ? <ClearSightModule /> : route === 'studyshield' ? <StudyShieldModule /> : route === 'ledger' ? <LedgerModule /> : route === 'rescueflare' ? <RescueFlareModule /> : route === 'truthlens' ? <TruthLensModule /> : <MissionControl />}</>
}

export default Portal
