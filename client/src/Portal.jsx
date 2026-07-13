import { useCallback, useEffect, useState } from 'react'
import { FiAlertTriangle, FiArrowRight, FiBarChart2, FiBookOpen, FiEye, FiEyeOff, FiFileText, FiGrid, FiHome, FiLock, FiSearch, FiShield, FiZap } from 'react-icons/fi'
import { Toaster } from 'react-hot-toast'
import ClearSightApp from './App'
import JusticeLedgerPage from './pages/JusticeLedgerPage'
import DashboardPage from './pages/DashboardPage'
import LoginPage from './pages/LoginPage'
import PrivacyPage from './pages/PrivacyPage'
import ReportPage from './pages/ReportPage'
import TrackingPage from './pages/TrackingPage'
import TruthLensPage from './pages/TruthLensPage'
import StudyShieldPage from './pages/StudyShieldPage'
import RescueFlare from './rescue/RescueFlare'
import api, { clearStudentToken, setStudentToken } from './services/api'
import SecondaryNavbar from './components/SecondaryNavbar'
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

const orderedMissions = [...missions].sort((a, b) => Number(a.number) - Number(b.number))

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

function GlobalHeader({ currentRoute }) {
  return <header className="global-header">
    <NirvoyBrand dark />
    <nav className="global-header-nav" aria-label="Primary navigation">
      <button onClick={() => goTo('')} className={currentRoute === 'home' || currentRoute === '' ? 'active' : ''}>Home</button>
      <button onClick={() => goTo('shadowstrike')} className={currentRoute === 'shadowstrike' ? 'active' : ''}>Strike</button>
      <button onClick={() => goTo('clearsight')} className={currentRoute === 'clearsight' ? 'active' : ''}>Sight</button>
      <button onClick={() => goTo('studyshield')} className={currentRoute === 'studyshield' ? 'active' : ''}>Study</button>
      <button onClick={() => goTo('ledger')} className={currentRoute === 'ledger' ? 'active' : ''}>Ledger</button>
      <button onClick={() => goTo('rescueflare')} className={currentRoute === 'rescueflare' ? 'active' : ''}>Rescue</button>
      <button onClick={() => goTo('truthlens')} className={currentRoute === 'truthlens' ? 'active' : ''}>Truth</button>
    </nav>
  </header>
}

function MissionControl() {
  return <div className="mission-control">
    <main className="home-main">
      <section className="home-hero">
        <div className="hero-copy"><p><FiZap /> CLASSROOM JUSTICE INFRASTRUCTURE</p><h1>Protection is stronger<br />when every signal <em>connects.</em></h1><span>Nirvoy links private reporting, accessible classroom planning, collective evidence, and immediate school response into one student-first safety system.</span></div>
        <div className="orbit" aria-hidden="true"><div className="orbit-ring ring-one" /><div className="orbit-ring ring-two" /><div className="orbit-core"><FiShield /><b>NIRVOY</b><small>Protection loop</small></div><span className="satellite sat-one"><FiEyeOff /></span><span className="satellite sat-two"><FiGrid /></span><span className="satellite sat-three"><FiBarChart2 /></span><span className="satellite sat-four"><FiAlertTriangle /></span></div>
      </section>
      <section className="mission-section">
        <div className="mission-heading"><div><p>CONNECTED TOOLKIT</p><h2>Choose a mission</h2></div><span>Each tool works independently. Together, they make patterns visible and classrooms safer.</span></div>
        <div className="mission-grid">{orderedMissions.map(({ id, number, eyebrow, name, description, action, icon: Icon, accent, tags }) => <button className={`mission-card ${accent}`} onClick={() => goTo(id)} key={id}>
          <div className="card-top"><span>MISSION {number}</span><i><Icon /></i></div><p>{eyebrow}</p><h3>{name}</h3><div className="card-description">{description}</div><div className="tag-row">{tags.map((tag) => <span key={tag}>{tag}</span>)}</div><footer><b>{action}</b><FiArrowRight /></footer>
        </button>)}</div>
        <div className="trust-strip"><span><FiLock /><b>Privacy stays local<small>Each mission collects only what it needs.</small></b></span><span><FiZap /><b>Signals become action<small>Clear tools turn classroom problems into next steps.</small></b></span><span><FiShield /><b>Students stay protected<small>Safety remains the boundary across every workflow.</small></b></span></div>
      </section>
    </main>
  </div>
}

const emptyDashboard = {
  strikes: 0,
  strikesLeft: 3,
  categories: {},
  totalReports: 0,
  impeachedAt: null,
}

function ShadowStrikeModule({ start = 'dashboard' }) {
  const [token, setToken] = useState(localStorage.getItem('ss_token') || '')
  const [tab, setTab] = useState(start)
  const [reports, setReports] = useState([])
  const [loading, setLoading] = useState(false)
  const [dashboard, setDashboard] = useState(emptyDashboard)
  const [dashboardLoading, setDashboardLoading] = useState(true)
  const [dashboardError, setDashboardError] = useState('')

  useEffect(() => { if (token) setStudentToken(token) }, [token])
  const loadReports = useCallback(async () => {
    if (!token) return
    setLoading(true)
    try { const { data } = await api.get('/complaints/mine'); setReports(data) } catch { setReports([]) } finally { setLoading(false) }
  }, [token])
  const loadDashboard = useCallback(async () => {
    setDashboardLoading(true)
    setDashboardError('')
    try {
      const { data } = await api.get('/dashboard')
      setDashboard({ ...emptyDashboard, ...data, categories: data.categories || {} })
    } catch {
      setDashboardError('Live accountability data is temporarily unavailable.')
    } finally {
      setDashboardLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!token) return undefined
    let active = true
    api.get('/dashboard')
      .then(({ data }) => {
        if (active) setDashboard({ ...emptyDashboard, ...data, categories: data.categories || {} })
      })
      .catch(() => {
        if (active) setDashboardError('Live accountability data is temporarily unavailable.')
      })
      .finally(() => {
        if (active) setDashboardLoading(false)
      })
    return () => { active = false }
  }, [token])

  const selectTab = (nextTab) => {
    setTab(nextTab)
    if (nextTab === 'dashboard') loadDashboard()
    if (nextTab === 'tracking') loadReports()
  }

  return <div className={`module-page ${token ? 'shadow-module' : 'shadow-gateway'}`}>
    <SecondaryNavbar 
      icon={FiEyeOff} 
      theme="shadowstrike" 
      title="ShadowStrike" 
      subtitle="SECURE CHANNEL" 
      centerBadgeText="Identity-detached reporting · E2E Encrypted"
      actions={
        token ? (
          <nav>
            <button className={tab === 'dashboard' ? 'active' : ''} onClick={() => selectTab('dashboard')}><FiHome /> Dashboard</button>
            <button className={tab === 'report' ? 'active' : ''} onClick={() => selectTab('report')}><FiFileText /> File report</button>
            <button className={tab === 'tracking' ? 'active' : ''} onClick={() => selectTab('tracking')}><FiSearch /> My activity</button>
            <button className={tab === 'privacy' ? 'active' : ''} onClick={() => selectTab('privacy')}><FiShield /> Privacy</button>
            <button className="sign-out" onClick={() => { clearStudentToken(); setToken('') }}>Sign out</button>
          </nav>
        ) : null
      }
    />
    
    {!token ? (
      <LoginPage onLogin={(value) => { setStudentToken(value); setToken(value) }} />
    ) : (
      <main className="legacy-content shadow-content">
        {tab === 'dashboard' && <DashboardPage dashboard={dashboard} loading={dashboardLoading} error={dashboardError} onRetry={loadDashboard} setTab={selectTab} />}
        {tab === 'report' && <ReportPage onSubmitted={() => { selectTab('tracking'); loadDashboard() }} />}
        {tab === 'tracking' && <TrackingPage reports={reports} loading={loading} />}
        {tab === 'privacy' && <PrivacyPage />}
      </main>
    )}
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
  return <div className="module-page ledger-module"><main className="ledger-shell"><JusticeLedgerPage incidents={incidents} catalog={catalog} loading={loading} refresh={loadLedger} addIncident={(item) => setIncidents((current) => [item, ...current])} /></main></div>
}

function ClearSightModule() {
  return <div className="clearsight-module"><ClearSightApp /></div>
}

function RescueFlareModule() {
  return <div className="rescueflare-module"><RescueFlare /></div>
}

function TruthLensModule() {
  const parts = window.location.hash.replace(/^#\/?/, '').split('/')
  return <TruthLensPage onHome={() => goTo()} sharedToken={parts[1] === 'share' ? parts[2] : ''} />
}

function StudyShieldModule() { return <StudyShieldPage onHome={() => goTo()} /> }

function Portal() {
  const [route, setRoute] = useState(currentRoute)
  useEffect(() => { const update = () => { setRoute(currentRoute()); window.scrollTo(0, 0) }; window.addEventListener('hashchange', update); if (!window.location.hash) window.location.hash = '/'; return () => window.removeEventListener('hashchange', update) }, [])
  return <><Toaster position="top-center" /><GlobalHeader currentRoute={route} /><div className="global-content">{route === 'shadowstrike' ? <ShadowStrikeModule /> : route === 'clearsight' ? <ClearSightModule /> : route === 'studyshield' ? <StudyShieldModule /> : route === 'ledger' ? <LedgerModule /> : route === 'rescueflare' ? <RescueFlareModule /> : route === 'truthlens' ? <TruthLensModule /> : <MissionControl />}</div></>
}

export default Portal
