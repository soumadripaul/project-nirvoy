import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  FiActivity, FiAlertTriangle, FiBell, FiCheck, FiCheckCircle, FiChevronDown,
  FiClock, FiFileText, FiMapPin, FiRadio, FiRefreshCw, FiShield, FiVolume2,
  FiX, FiZap,
} from 'react-icons/fi'
import SecondaryNavbar from '../components/SecondaryNavbar'
import api from '../services/api'
import { getQueuedAlerts, queueAlert, removeQueuedAlert } from './outbox'
import './RescueFlare.css'

const LOCATIONS = ['Library', 'Playground', 'Corridor', 'Classroom', 'Canteen']
const CAPTAINS = ['Biltu', 'Miltu']
const MAX_ESCALATION_MS = 5 * 60 * 1000

const makeId = () => crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`
const relativeTime = (date) => {
  const seconds = Math.max(0, Math.floor((Date.now() - Date.parse(date)) / 1000))
  if (seconds < 5) return 'just now'
  if (seconds < 60) return `${seconds}s ago`
  return `${Math.floor(seconds / 60)}m ago`
}
const beep = () => {
  const Context = window.AudioContext || window.webkitAudioContext
  if (!Context) return
  const context = new Context(); const oscillator = context.createOscillator(); const gain = context.createGain()
  oscillator.type = 'sine'; oscillator.frequency.setValueAtTime(740, context.currentTime)
  gain.gain.setValueAtTime(.0001, context.currentTime); gain.gain.exponentialRampToValueAtTime(.18, context.currentTime + .02); gain.gain.exponentialRampToValueAtTime(.0001, context.currentTime + .42)
  oscillator.connect(gain); gain.connect(context.destination); oscillator.start(); oscillator.stop(context.currentTime + .45)
}

function StatusPill({ online, socketState, queued }) {
  const live = online && socketState === 'live'
  return <div className={`rf-status ${live ? 'live' : 'offline'}`}><span className="pulse-dot" />{live ? 'Live link' : online ? 'Reconnecting' : 'Offline'}{queued > 0 && <em>{queued} queued</em>}</div>
}

function Countdown({ createdAt, status }) {
  const [remaining, setRemaining] = useState(MAX_ESCALATION_MS)
  useEffect(() => {
    const update = () => setRemaining(Math.max(0, MAX_ESCALATION_MS - (Date.now() - Date.parse(createdAt))))
    update(); const timer = setInterval(update, 1000)
    return () => clearInterval(timer)
  }, [createdAt])
  if (status !== 'active') return <span className="safe-time"><FiCheck /> Response underway</span>
  const minutes = String(Math.floor(remaining / 60000)).padStart(2, '0')
  const seconds = String(Math.floor((remaining % 60000) / 1000)).padStart(2, '0')
  return <span className={remaining === 0 ? 'escalated' : 'countdown'}><FiClock /> {remaining ? `Escalates in ${minutes}:${seconds}` : 'Escalated now'}</span>
}

function IncidentCard({ incident, onAction, compact = false }) {
  return <article className={`incident ${incident.status} ${incident.testMode ? 'test' : ''}`}>
    <div className="incident-icon"><FiAlertTriangle /></div>
    <div className="incident-body">
      <div className="incident-top"><span className="incident-id">#{incident.eventId.slice(0, 8).toUpperCase()}</span>{incident.testMode && <span className="test-badge">TEST</span>}<span>{relativeTime(incident.createdAt)}</span></div>
      <h3>{incident.location}</h3>
      <p>{incident.note || 'Immediate assistance requested. No additional details provided.'}</p>
      <div className="incident-meta"><Countdown createdAt={incident.createdAt} status={incident.status} />{incident.acknowledgedBy && <span><FiShield /> {incident.acknowledgedBy} acknowledged</span>}</div>
    </div>
    {!compact && <div className="incident-actions">
      {incident.status === 'active' && <button className="ack" onClick={() => onAction(incident, 'acknowledge')}><FiRadio /> Acknowledge</button>}
      {incident.status !== 'resolved' && <button onClick={() => onAction(incident, 'resolve')}><FiCheckCircle /> Mark resolved</button>}
      {incident.status === 'resolved' && !incident.complaintId && <button onClick={() => onAction(incident, 'complaint')}><FiFileText /> Convert to complaint</button>}
      {incident.complaintId && <span className="complaint-link"><FiFileText /> {incident.complaintId}</span>}
    </div>}
  </article>
}

export default function RescueFlare() {
  const [location, setLocation] = useState('Library')
  const [note, setNote] = useState('')
  const [testMode, setTestMode] = useState(false)
  const [incidents, setIncidents] = useState([])
  const [captain, setCaptain] = useState('Biltu')
  const [online, setOnline] = useState(navigator.onLine)
  const [socketState, setSocketState] = useState('connecting')
  const [queued, setQueued] = useState(0)
  const [sending, setSending] = useState(false)
  const [confirmation, setConfirmation] = useState(null)
  const [critical, setCritical] = useState(null)
  const [sound, setSound] = useState(true)
  const retryRef = useRef(0)
  const syncTimer = useRef(null)
  const syncOutboxRef = useRef(null)

  const mergeIncident = useCallback((incident) => setIncidents((current) => {
    const exists = current.some((item) => item.eventId === incident.eventId)
    const next = exists ? current.map((item) => item.eventId === incident.eventId ? { ...item, ...incident } : item) : [incident, ...current]
    return next.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
  }), [])

  const refreshQueue = useCallback(async () => setQueued((await getQueuedAlerts()).length), [])
  const syncOutbox = useCallback(async () => {
    if (!navigator.onLine) return
    const pending = await getQueuedAlerts()
    for (const alert of pending) {
      try {
        const { data } = await api.post('/rescue', alert)
        await removeQueuedAlert(alert.eventId); mergeIncident(data.incident); retryRef.current = 0
      } catch {
        retryRef.current += 1
        const wait = Math.min(30000, 1000 * (2 ** retryRef.current)) + Math.random() * 500
        clearTimeout(syncTimer.current); syncTimer.current = setTimeout(() => syncOutboxRef.current?.(), wait); break
      }
    }
    refreshQueue()
  }, [mergeIncident, refreshQueue])

  useEffect(() => { syncOutboxRef.current = syncOutbox }, [syncOutbox])

  useEffect(() => {
    api.get('/rescue').then(({ data }) => setIncidents(data.incidents)).catch(() => {})
    getQueuedAlerts().then((items) => setQueued(items.length))
    const initialSync = setTimeout(syncOutbox, 0)
    return () => clearTimeout(initialSync)
  }, [syncOutbox])

  useEffect(() => {
    const onOnline = () => { setOnline(true); syncOutbox() }
    const onOffline = () => { setOnline(false); setSocketState('offline') }
    window.addEventListener('online', onOnline); window.addEventListener('offline', onOffline)
    return () => { window.removeEventListener('online', onOnline); window.removeEventListener('offline', onOffline) }
  }, [syncOutbox])

  useEffect(() => {
    let socket; let reconnect
    const connect = () => {
      if (!navigator.onLine) return
      setSocketState('connecting')
      const base = import.meta.env.VITE_WS_URL || `${locationProtocol()}//${locationHost()}/ws/rescue`
      const params = new URLSearchParams({ role: 'captain', captain, token: import.meta.env.VITE_RESCUE_CAPTAIN_TOKEN || 'NIRVOY-CAPTAIN-DEMO' })
      socket = new WebSocket(`${base}?${params}`)
      socket.onopen = () => { setSocketState('live'); syncOutbox() }
      socket.onmessage = ({ data }) => {
        const message = JSON.parse(data); if (!message.incident) return
        mergeIncident(message.incident)
        if (message.type === 'sos:created') {
          setCritical(message.incident); if (sound) beep(); navigator.vibrate?.([180, 80, 180, 80, 300])
        }
      }
      socket.onclose = () => { setSocketState('connecting'); reconnect = setTimeout(connect, 2500) }
      socket.onerror = () => socket.close()
    }
    connect()
    return () => { clearTimeout(reconnect); socket?.close() }
  }, [captain, mergeIncident, sound, syncOutbox])

  const sendSos = async () => {
    const incident = { eventId: makeId(), location, note: note.trim(), testMode, status: 'active', createdAt: new Date().toISOString(), pending: true }
    setSending(true); mergeIncident(incident); setConfirmation(incident); navigator.vibrate?.(120)
    try {
      if (!navigator.onLine) throw new Error('offline')
      const { data } = await api.post('/rescue', incident)
      mergeIncident({ ...data.incident, pending: false })
    } catch {
      await queueAlert(incident); refreshQueue()
    } finally { setSending(false); setNote('') }
  }

  const act = async (incident, action) => {
    try {
      const endpoint = action === 'complaint' ? `/rescue/${incident.eventId}/complaint` : `/rescue/${incident.eventId}`
      const { data } = action === 'complaint' ? await api.post(endpoint) : await api.patch(endpoint, { action, captain })
      mergeIncident(data.incident)
    } catch { setConfirmation({ error: 'Action could not be synchronized. Check the server connection.' }) }
  }

  const active = useMemo(() => incidents.filter((item) => item.status !== 'resolved'), [incidents])
  const resolved = useMemo(() => incidents.filter((item) => item.status === 'resolved'), [incidents])

  return <div className="rf-app">
    <SecondaryNavbar 
      icon={FiZap} 
      theme="rescue" 
      title="RescueFlare" 
      subtitle="NIRVOY SCHOOL RESPONSE" 
      actions={
        <>
          <button className={`sound-toggle ${sound ? 'on' : ''}`} onClick={() => { setSound(!sound); if (!sound) beep() }} aria-label="Toggle alert sound"><FiVolume2 /></button>
          <StatusPill online={online} socketState={socketState} queued={queued} />
          <div className="captain-select">
            <span className="captain-avatar">{captain[0]}</span>
            <label>CAPTAIN
              <select value={captain} onChange={(e) => setCaptain(e.target.value)}>
                {CAPTAINS.map((name) => <option key={name}>{name}</option>)}
              </select>
            </label>
            <FiChevronDown />
          </div>
        </>
      }
    />

    <main id="top">
      <section className="rf-hero">
        <div className="sos-panel">
          <div className="eyebrow"><span>STUDENT PANIC CONTROL</span><em><span /> READY</em></div>
          <h1>Need help <i>right now?</i></h1>
          <p className="hero-copy">Choose where you are, then press the alert button. A school captain will be notified immediately.</p>
          <label className="location-field"><span><FiMapPin /> YOUR LOCATION</span><select value={location} onChange={(e) => setLocation(e.target.value)}>{LOCATIONS.map((item) => <option key={item}>{item}</option>)}</select><FiChevronDown /></label>
          <label className="note-field"><span>SHORT NOTE <em>OPTIONAL</em></span><input value={note} maxLength="160" onChange={(e) => setNote(e.target.value)} placeholder="What is happening?" /></label>
          <button className={`sos-button ${sending ? 'sending' : ''}`} onClick={sendSos} aria-label={`Send SOS from ${location}`}><span className="sos-rings" /><span className="sos-core"><FiAlertTriangle /><b>{sending ? 'SENDING' : 'SOS'}</b><small>PRESS FOR HELP</small></span></button>
          <div className="test-row"><label><input type="checkbox" checked={testMode} onChange={(e) => setTestMode(e.target.checked)} /><i /><span><b>Emergency test mode</b><small>Sends a clearly marked drill alert</small></span></label><span className="keyboard-tip"><kbd>Tab</kbd> then <kbd>Enter</kbd></span></div>
        </div>

        <aside className="command-panel">
          <div className="command-head"><div><span className="live-signal"><i /></span><div><p>CAPTAIN COMMAND</p><h2>{captain}'s response desk</h2></div></div><span className="device-ready"><FiRadio /> DEVICE READY</span></div>
          <div className="metric-grid"><div><span>ACTIVE SIGNALS</span><b>{active.length}</b><small>{active.length ? 'Needs attention' : 'All clear'}</small></div><div><span>ACKNOWLEDGED</span><b>{incidents.filter((i) => i.status === 'acknowledged').length}</b><small>Response underway</small></div><div><span>RESOLVED TODAY</span><b>{resolved.length}</b><small>Closed safely</small></div></div>
          <div className="active-head"><div><span>ACTIVE SOS</span><small>Updates without refresh</small></div><FiActivity /></div>
          <div className="active-list">{active.length ? active.map((incident) => <IncidentCard key={incident.eventId} incident={incident} onAction={act} />) : <div className="all-clear"><span><FiCheck /></span><h3>All clear</h3><p>No active distress signals right now.</p></div>}</div>
        </aside>
      </section>

      <section className="history-section">
        <div className="section-title"><div><p>INCIDENT ARCHIVE</p><h2>SOS history</h2></div><span><FiRefreshCw /> Synchronized across captain devices</span></div>
        <div className="history-table"><div className="history-row table-head"><span>EVENT</span><span>LOCATION</span><span>RESPONSE</span><span>STATUS</span><span>FOLLOW-UP</span></div>{incidents.length ? incidents.map((incident) => <div className="history-row" key={incident.eventId}><span><b>#{incident.eventId.slice(0, 8).toUpperCase()}</b><small>{new Date(incident.createdAt).toLocaleString()}</small></span><span><FiMapPin /> {incident.location}</span><span>{incident.acknowledgedBy || '—'}</span><span><em className={`status-tag ${incident.status}`}>{incident.pending ? 'Queued offline' : incident.status}</em></span><span>{incident.complaintId || (incident.status === 'resolved' ? <button onClick={() => act(incident, 'complaint')}>Create complaint</button> : '—')}</span></div>) : <div className="empty-history">No SOS events recorded yet.</div>}</div>
      </section>
    </main>

    {confirmation && <div className="rf-toast" role="status"><span className={confirmation.error ? 'error' : ''}>{confirmation.error ? <FiAlertTriangle /> : <FiCheck />}</span><div><b>{confirmation.error ? 'Synchronization issue' : confirmation.testMode ? 'Test signal recorded' : 'Help signal sent'}</b><small>{confirmation.error || (confirmation.pending ? 'Saved safely. It will sync when you reconnect.' : `${confirmation.location} · Captains are being notified.`)}</small></div><button onClick={() => setConfirmation(null)}><FiX /></button></div>}
    {critical && <div className="critical-backdrop" role="dialog" aria-modal="true" aria-label="Critical SOS alert"><section className="critical-modal"><div className="critical-stripe" /><button className="modal-x" onClick={() => setCritical(null)}><FiX /></button><span className="critical-icon"><FiBell /></span><p>{critical.testMode ? 'TEST SIGNAL' : 'CRITICAL SOS'}</p><h2>Help requested at<br/><b>{critical.location}</b></h2><span className="critical-id">EVENT #{critical.eventId.slice(0, 8).toUpperCase()} · {relativeTime(critical.createdAt)}</span><div className="critical-note">{critical.note || 'No additional note was included.'}</div><button className="critical-ack" onClick={() => { act(critical, 'acknowledge'); setCritical(null) }}><FiRadio /> Acknowledge & respond</button><small>This alert was delivered directly to {captain}'s captain device.</small></section></div>}
  </div>
}

const locationProtocol = () => window.location.protocol === 'https:' ? 'wss:' : 'ws:'
const locationHost = () => import.meta.env.DEV ? 'localhost:5000' : window.location.host
