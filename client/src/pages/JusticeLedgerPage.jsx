import { useMemo, useState } from 'react'
import {
  FiAlertTriangle, FiArrowDownRight, FiArrowUpRight, FiBarChart2, FiCheckCircle,
  FiClock, FiDownload, FiEdit3, FiInfo,
  FiLink, FiLock, FiMapPin, FiPlus, FiRefreshCw, FiSettings, FiShield, FiX,
} from 'react-icons/fi'
import toast from 'react-hot-toast'
import api from '../services/api'
import SecondaryNavbar from '../components/SecondaryNavbar'
import './JusticeLedgerPage.css'

const FALLBACK_CATALOG = { Singara: 180, Samosa: 210, 'Egg roll': 320, Banana: 105, Biscuit: 70, Sandwich: 280, Jhalmuri: 240, 'Lunch box': 650, Other: 200 }
const LOCATIONS = ['Main gate', 'Academic building', 'Canteen', 'Ground floor washroom', 'Second floor', 'Playground']
const TYPE_META = {
  cash: { label: 'Cash extortion', short: 'Cash', icon: '৳', color: '#ef725f' },
  washroom: { label: 'Two-Taka toll', short: 'Washroom', icon: '২', color: '#5d89da' },
  food: { label: 'Stolen food', short: 'Food', icon: '◒', color: '#e9a23b' },
}

const money = (value) => `৳${Math.round(value).toLocaleString('en-BD')}`
const shortDate = (value) => new Intl.DateTimeFormat('en-BD', { day: 'numeric', month: 'short' }).format(new Date(value))
const todayInput = () => {
  const now = new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
  return now.toISOString().slice(0, 16)
}

function aggregateDays(incidents, referenceTime, range = 14) {
  return Array.from({ length: range }, (_, offset) => {
    const date = new Date(referenceTime); date.setHours(0, 0, 0, 0); date.setDate(date.getDate() - (range - 1 - offset))
    const next = new Date(date); next.setDate(next.getDate() + 1)
    const rows = incidents.filter((item) => new Date(item.incidentAt) >= date && new Date(item.incidentAt) < next && !item.duplicateOf)
    return { date, cash: rows.reduce((sum, item) => sum + item.cashAmount, 0), food: rows.filter((item) => item.type === 'food').reduce((sum, item) => sum + item.quantity, 0), count: rows.length }
  })
}

function TrendChart({ points, metric = 'cash' }) {
  const width = 700; const height = 220; const pad = 24
  const max = Math.max(...points.map((point) => point[metric]), 1)
  const coords = points.map((point, index) => ({ x: pad + index * ((width - pad * 2) / Math.max(1, points.length - 1)), y: height - pad - (point[metric] / max) * (height - pad * 2) }))
  const line = coords.map((point, index) => `${index ? 'L' : 'M'}${point.x},${point.y}`).join(' ')
  const area = `${line} L${coords.at(-1)?.x || pad},${height - pad} L${pad},${height - pad} Z`
  return <div className="jl-chart-wrap">
    <svg className="jl-line-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${metric} trend over the last fourteen days`}>
      {[0, .25, .5, .75, 1].map((ratio) => <line key={ratio} x1={pad} y1={pad + ratio * (height - pad * 2)} x2={width - pad} y2={pad + ratio * (height - pad * 2)} />)}
      <defs><linearGradient id="ledgerArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#d85f50" stopOpacity=".26" /><stop offset="1" stopColor="#d85f50" stopOpacity="0" /></linearGradient></defs>
      <path className="area" d={area} /><path className="line" d={line} />
      {coords.map((point, index) => <circle key={points[index].date.toISOString()} cx={point.x} cy={point.y} r="4"><title>{shortDate(points[index].date)}: {metric === 'cash' ? money(points[index][metric]) : points[index][metric]}</title></circle>)}
    </svg>
    <div className="chart-dates"><span>{shortDate(points[0]?.date)}</span><span>{shortDate(points[Math.floor(points.length / 2)]?.date)}</span><span>{shortDate(points.at(-1)?.date)}</span></div>
  </div>
}

function ImpactCard({ icon, label, value, detail, tone = '' }) {
  return <article className={`impact-card ${tone}`}><div className="impact-icon">{icon}</div><div><span>{label}</span><strong>{value}</strong><small>{detail}</small></div></article>
}

function LogModal({ catalog, onClose, onCreated }) {
  const [form, setForm] = useState({ type: 'cash', cashAmount: '', food: 'Singara', quantity: 1, caloriesPerItem: catalog.Singara || 180, location: 'Main gate', incidentAt: todayInput(), complaintRef: '', note: '' })
  const [saving, setSaving] = useState(false)
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }))
  const submit = async (event) => {
    event.preventDefault(); setSaving(true)
    try { const { data } = await api.post('/ledger/incidents', form); onCreated(data); toast.success(data.duplicateOf ? 'Logged and flagged as a possible duplicate' : 'Incident added anonymously'); onClose() }
    catch (error) { toast.error(error.response?.data?.error || 'Could not add the incident') }
    finally { setSaving(false) }
  }
  return <div className="jl-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}><form className="jl-modal" onSubmit={submit}>
    <button type="button" className="jl-close" onClick={onClose} aria-label="Close"><FiX /></button>
    <p className="jl-kicker">ANONYMOUS ENTRY</p><h2>Log what happened.</h2><p className="jl-modal-lead">No name, account, IP address, or device identifier is stored with this entry.</p>
    <label>INCIDENT TYPE</label><div className="jl-type-picker">{Object.entries(TYPE_META).map(([key, item]) => <button type="button" className={form.type === key ? 'active' : ''} onClick={() => update('type', key)} key={key}><i>{item.icon}</i><span>{item.label}</span></button>)}</div>
    <div className="jl-fields">
      {form.type === 'cash' && <label>AMOUNT EXTORTED (BDT)<input required min="1" max="100000" type="number" value={form.cashAmount} onChange={(e) => update('cashAmount', e.target.value)} placeholder="e.g. 50" /></label>}
      {form.type === 'washroom' && <label>FIXED TOLL<input value="৳2 per incident" disabled /></label>}
      {form.type === 'food' && <><label>FOOD ITEM<select value={form.food} onChange={(e) => { update('food', e.target.value); update('caloriesPerItem', catalog[e.target.value] || 200) }}>{Object.keys(catalog).map((food) => <option key={food}>{food}</option>)}</select></label><label>QUANTITY<input type="number" min="1" max="50" value={form.quantity} onChange={(e) => update('quantity', e.target.value)} /></label><label>CALORIES / ITEM <span className="editable"><FiEdit3 /> editable</span><input type="number" min="1" max="2500" value={form.caloriesPerItem} onChange={(e) => update('caloriesPerItem', e.target.value)} /></label></>}
      <label>LOCATION<select value={form.location} onChange={(e) => update('location', e.target.value)}>{LOCATIONS.map((place) => <option key={place}>{place}</option>)}</select></label>
      <label>DATE & TIME<input required type="datetime-local" max={todayInput()} value={form.incidentAt} onChange={(e) => update('incidentAt', e.target.value)} /></label>
      <label>COMPLAINT REFERENCE <span className="optional">optional</span><input value={form.complaintRef} onChange={(e) => update('complaintRef', e.target.value)} placeholder="e.g. SS-A8F31C2D" /></label>
      <label className="wide">PRIVATE CONTEXT <span className="optional">optional</span><textarea maxLength="240" value={form.note} onChange={(e) => update('note', e.target.value)} placeholder="Short, non-identifying context only" /></label>
    </div>
    <div className="jl-submit-row"><span><FiShield /><b>Identity-detached</b><small>Only incident facts enter the ledger.</small></span><button disabled={saving}>{saving ? 'Adding…' : 'Add to ledger'} <FiArrowUpRight /></button></div>
  </form></div>
}

function SettingsModal({ settings, setSettings, onClose }) {
  return <div className="jl-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}><div className="jl-modal jl-settings"><button className="jl-close" onClick={onClose}><FiX /></button><p className="jl-kicker">CONVERSION SETTINGS</p><h2>Keep comparisons transparent.</h2><p className="jl-modal-lead">These local prices change equivalencies only. They never alter the underlying ledger.</p>
    <label>CRICKET BAT PRICE (BDT)<input type="number" min="1" value={settings.bat} onChange={(e) => setSettings({ ...settings, bat: Math.max(1, Number(e.target.value)) })} /></label>
    <label>PREMIUM JHALMURI PRICE (BDT)<input type="number" min="1" value={settings.jhalmuri} onChange={(e) => setSettings({ ...settings, jhalmuri: Math.max(1, Number(e.target.value)) })} /></label>
    <div className="formula-box"><FiInfo /><span><b>Formula</b><code>equivalent = total extorted ÷ configured item price</code><small>Results show two decimals; BDT is the source currency.</small></span></div>
    <button className="jl-save-settings" onClick={onClose}>Save locally</button>
  </div></div>
}

export default function JusticeLedgerPage({ incidents, catalog = FALLBACK_CATALOG, loading, refresh, addIncident }) {
  const [referenceTime] = useState(() => Date.now())
  const [tab, setTab] = useState('overview')
  const [status, setStatus] = useState('all')
  const [period, setPeriod] = useState('14 days')
  const [showLog, setShowLog] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [settings, setSettings] = useState(() => JSON.parse(localStorage.getItem('jl_prices') || '{"bat":3500,"jhalmuri":60}'))
  const filtered = useMemo(() => incidents.filter((item) => status === 'all' || item.status === status), [incidents, status])
  const clean = filtered.filter((item) => !item.duplicateOf)
  const totalCash = clean.reduce((sum, item) => sum + Number(item.cashAmount || 0), 0)
  const foodItems = clean.filter((item) => item.type === 'food').reduce((sum, item) => sum + Number(item.quantity || 0), 0)
  const calories = clean.reduce((sum, item) => sum + Number(item.caloriesPerItem || 0) * Number(item.quantity || 0), 0)
  const points = aggregateDays(clean, referenceTime, period === '7 days' ? 7 : period === '30 days' ? 30 : 14)
  const currentWeekRows = clean.filter((item) => referenceTime - new Date(item.incidentAt) < 7 * 864e5)
  const currentWeek = currentWeekRows.reduce((sum, item) => sum + item.cashAmount, 0)
  const previousWeek = clean.filter((item) => { const age = referenceTime - new Date(item.incidentAt); return age >= 7 * 864e5 && age < 14 * 864e5 }).reduce((sum, item) => sum + item.cashAmount, 0)
  const weeklyChange = previousWeek ? Math.round((currentWeek - previousWeek) / previousWeek * 100) : 0
  const projected = Math.round(currentWeek / 7 * 30)
  const anomalies = filtered.filter((item) => item.anomaly).length
  const duplicates = filtered.filter((item) => item.duplicateOf).length
  const byLocation = LOCATIONS.map((location) => ({ location, value: clean.filter((item) => item.location === location).reduce((sum, item) => sum + item.cashAmount + item.quantity * 20, 0) })).sort((a, b) => b.value - a.value)
  const maxLocation = Math.max(...byLocation.map((item) => item.value), 1)
  const byType = Object.keys(TYPE_META).map((type) => ({ type, count: clean.filter((item) => item.type === type).length }))
  const maxType = Math.max(...byType.map((item) => item.count), 1)

  const persistSettings = (next) => { setSettings(next); localStorage.setItem('jl_prices', JSON.stringify(next)) }
  const downloadReport = () => {
    const rows = filtered.map((item) => [item.id, item.type, item.cashAmount, item.food || '', item.quantity, item.caloriesPerItem, item.location, item.incidentAt, item.status, item.complaintRef || '', item.anomaly, item.duplicateOf || ''])
    const csv = [['Ledger ID', 'Category', 'Cash BDT', 'Food', 'Quantity', 'Calories/item', 'Location', 'Incident time', 'Verification', 'Complaint ref', 'Anomaly', 'Possible duplicate of'], ...rows].map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(',')).join('\n')
    const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); link.download = `justice-ledger-evidence-${new Date().toISOString().slice(0, 10)}.csv`; link.click(); URL.revokeObjectURL(link.href)
    toast.success('Evidence report downloaded')
  }

  return <div className="jl-page">
    {showLog && <LogModal catalog={catalog} onClose={() => setShowLog(false)} onCreated={addIncident} />}
    {showSettings && <SettingsModal settings={settings} setSettings={persistSettings} onClose={() => setShowSettings(false)} />}
    <SecondaryNavbar 
      icon={FiBarChart2} 
      theme="ledger" 
      title="JusticeLedger" 
      subtitle="COLLECTIVE EVIDENCE" 
      actions={
        <>
          <nav className="jl-tabs">
            {['overview', 'trends', 'ledger'].map((item) => <button key={item} onClick={() => setTab(item)} className={tab === item ? 'active' : ''}>{item}</button>)}
          </nav>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button onClick={() => setShowSettings(true)}><FiSettings /> Conversion settings</button>
            <button onClick={downloadReport}><FiDownload /> Evidence report</button>
            <button onClick={refresh} className={loading ? 'spin' : ''}><FiRefreshCw /></button>
          </div>
        </>
      }
    />
    <section className="jl-heading"><div><h1>Small incidents.<br /><em>One undeniable pattern.</em></h1><p>Anonymous entries become aggregate evidence—without ever exposing who reported them.</p></div><button className="jl-log-button" onClick={() => setShowLog(true)}><FiPlus /> Log an incident</button></section>
    <div className="jl-privacy-strip"><span><FiLock /></span><b>Reporter identities are never public</b><p>This ledger contains incident facts only. No names, accounts, or device data are displayed or stored with entries.</p><a onClick={() => setTab('ledger')}>View ledger policy <FiArrowUpRight /></a></div>

    {tab === 'overview' && <>
      <section className="jl-metrics"><article><span>TOTAL CASH EXTORTED</span><strong>{money(totalCash)}</strong><small className={weeklyChange > 0 ? 'bad' : 'good'}>{weeklyChange > 0 ? <FiArrowUpRight /> : <FiArrowDownRight />} {Math.abs(weeklyChange)}% vs previous week</small></article><article><span>FOOD ITEMS STOLEN</span><strong>{foodItems}</strong><small>{calories.toLocaleString()} estimated kcal consumed</small></article><article><span>KINETIC EXPENDITURE</span><strong>0 <i>kcal</i></strong><small>Model constant · no exertion recorded</small></article><article className="disparity"><span>CALORIC–KINETIC DISPARITY</span><strong>+{calories.toLocaleString()} <i>kcal</i></strong><small>Consumed calories − 0 kinetic calories</small></article></section>
      <section className="jl-impact-grid"><ImpactCard icon="🏏" label="CRICKET BAT EQUIVALENT" value={`${(totalCash / settings.bat).toFixed(2)} bats`} detail={`${money(totalCash)} ÷ ${money(settings.bat)} per bat`} /><ImpactCard icon="◉" label="PREMIUM JHALMURI" value={`${(totalCash / settings.jhalmuri).toFixed(1)} packets`} detail={`${money(totalCash)} ÷ ${money(settings.jhalmuri)} per packet`} /><ImpactCard tone="warning" icon={<FiClock />} label="PROJECTED MONTHLY CORRUPTION" value={money(projected)} detail="7-day rate × 30 days" /><ImpactCard tone="alert" icon={<FiAlertTriangle />} label="DATA QUALITY SIGNALS" value={`${anomalies + duplicates} flags`} detail={`${anomalies} anomalies · ${duplicates} duplicates`} /></section>
      <section className="jl-dashboard-grid"><article className="jl-panel trend-panel"><div className="jl-panel-head"><div><p className="jl-kicker">TIME SERIES</p><h2>Cash extorted over time</h2></div><select value={period} onChange={(e) => setPeriod(e.target.value)}><option>7 days</option><option>14 days</option><option>30 days</option></select></div><TrendChart points={points} /><footer><span><b>Today</b>{money(points.at(-1)?.cash || 0)}</span><span><b>This week</b>{money(currentWeek)}</span><span><b>All-time</b>{money(totalCash)}</span></footer></article>
      <article className="jl-panel categories"><div className="jl-panel-head"><div><p className="jl-kicker">STANDARD CHART</p><h2>Incident categories</h2></div><FiBarChart2 /></div>{byType.map(({ type, count }) => <div className="category-bar" key={type}><span style={{ background: `${TYPE_META[type].color}18`, color: TYPE_META[type].color }}>{TYPE_META[type].icon}</span><div><b>{TYPE_META[type].label}<em>{count}</em></b><i><u style={{ width: `${count / maxType * 100}%`, background: TYPE_META[type].color }} /></i></div></div>)}</article>
      <article className="jl-panel location-panel"><div className="jl-panel-head"><div><p className="jl-kicker">LOCATION BREAKDOWN</p><h2>Where incidents concentrate</h2></div><FiMapPin /></div>{byLocation.slice(0, 5).map((item) => <div className="location-row" key={item.location}><b>{item.location}</b><span><i style={{ width: `${item.value / maxLocation * 100}%` }} /></span><em>{item.value}</em></div>)}</article>
      <article className="jl-panel signals"><div className="jl-panel-head"><div><p className="jl-kicker">INTEGRITY LAYER</p><h2>Automated ledger checks</h2></div><FiShield /></div><div><span className="signal-icon amber"><FiAlertTriangle /></span><p><b>Anomaly detection</b><small>Flags unusually high values against the category median.</small></p><strong>{anomalies}</strong></div><div><span className="signal-icon blue"><FiRefreshCw /></span><p><b>Duplicate detection</b><small>Matches category, place, value, and incident hour.</small></p><strong>{duplicates}</strong></div><div><span className="signal-icon green"><FiLink /></span><p><b>Complaint-linked</b><small>Optional references connect evidence without identity.</small></p><strong>{filtered.filter((item) => item.complaintRef).length}</strong></div></article></section>
    </>}

    {tab === 'trends' && <section className="jl-dashboard-grid trends-view"><article className="jl-panel trend-panel"><div className="jl-panel-head"><div><p className="jl-kicker">DAILY · WEEKLY · TOTAL</p><h2>Incident frequency trend</h2></div><select value={period} onChange={(e) => setPeriod(e.target.value)}><option>7 days</option><option>14 days</option><option>30 days</option></select></div><TrendChart points={points} metric="count" /><footer><span><b>Today</b>{points.at(-1)?.count || 0} incidents</span><span><b>Last 7 days</b>{currentWeekRows.length} incidents</span><span><b>Total</b>{clean.length} incidents</span></footer></article><article className="jl-panel location-panel"><div className="jl-panel-head"><div><p className="jl-kicker">EXPOSURE MAP</p><h2>Location intensity</h2></div><FiMapPin /></div>{byLocation.map((item) => <div className="location-row" key={item.location}><b>{item.location}</b><span><i style={{ width: `${item.value / maxLocation * 100}%` }} /></span><em>{item.value}</em></div>)}</article></section>}

    {tab === 'ledger' && <section className="jl-panel ledger-table-panel"><div className="jl-table-head"><div><p className="jl-kicker">ANONYMOUS PUBLIC LEDGER</p><h2>Incident records</h2><p>Reporter fields do not exist in this dataset.</p></div><div className="status-filter"><button className={status === 'all' ? 'active' : ''} onClick={() => setStatus('all')}>All</button><button className={status === 'verified' ? 'active' : ''} onClick={() => setStatus('verified')}>Verified</button><button className={status === 'unverified' ? 'active' : ''} onClick={() => setStatus('unverified')}>Unverified</button></div></div><div className="jl-table"><div className="jl-tr jl-th"><span>LEDGER ID</span><span>INCIDENT</span><span>LOCATION</span><span>DATE</span><span>VALUE</span><span>INTEGRITY</span></div>{filtered.map((item) => <div className="jl-tr" key={item.id}><span><code>{item.id}</code>{item.complaintRef && <small><FiLink /> {item.complaintRef}</small>}</span><span className="incident-cell"><i style={{ color: TYPE_META[item.type].color, background: `${TYPE_META[item.type].color}18` }}>{TYPE_META[item.type].icon}</i><b>{TYPE_META[item.type].short}<small>{item.food || (item.type === 'washroom' ? 'Fixed ৳2 toll' : 'Cash demand')}</small></b></span><span>{item.location}</span><span>{shortDate(item.incidentAt)}<small>{new Date(item.incidentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</small></span><span><b>{item.type === 'food' ? `${item.quantity} item${item.quantity > 1 ? 's' : ''}` : money(item.cashAmount)}</b><small>{item.type === 'food' ? `${item.caloriesPerItem * item.quantity} kcal` : ''}</small></span><span className="integrity"><em className={item.status}><FiCheckCircle /> {item.status}</em>{item.anomaly && <em className="flag"><FiAlertTriangle /> anomaly</em>}{item.duplicateOf && <em className="flag"><FiRefreshCw /> duplicate</em>}</span></div>)}</div></section>}
  </div>
}
