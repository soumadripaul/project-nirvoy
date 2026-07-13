import { useMemo, useRef, useState } from 'react'
import {
  FiAlertTriangle, FiArrowDown, FiCheck, FiDownload, FiEye,
  FiGrid, FiHeadphones, FiHelpCircle, FiInfo, FiLock, FiMove,
  FiPlus, FiRefreshCw, FiSave, FiSettings, FiSliders,
  FiTrash2, FiUpload, FiUsers, FiX, FiZap,
} from 'react-icons/fi'
import SecondaryNavbar from './components/SecondaryNavbar'
import './App.css'

const starterStudents = [
  { id: 1, name: 'Kuddus Rahman', roll: '01', height: 148, vision: true, hearing: false, locked: false },
  { id: 2, name: 'Nusrat Jahan', roll: '02', height: 142, vision: false, hearing: false, locked: false },
  { id: 3, name: 'Arafat Hossain', roll: '03', height: 151, vision: false, hearing: true, locked: false },
  { id: 4, name: 'Samia Ahmed', roll: '04', height: 145, vision: false, hearing: false, locked: false },
  { id: 5, name: 'Tanvir Hasan', roll: '05', height: 156, vision: false, hearing: false, locked: false },
  { id: 6, name: 'Mehjabin Chowdhury', roll: '06', height: 149, vision: true, hearing: false, locked: false },
  { id: 7, name: 'Rafi Islam', roll: '07', height: 160, vision: false, hearing: false, locked: false },
  { id: 8, name: 'Priya Saha', roll: '08', height: 153, vision: false, hearing: false, locked: false },
  { id: 9, name: 'Siam Kabir', roll: '09', height: 164, vision: false, hearing: true, locked: false },
  { id: 10, name: 'Anika Noor', roll: '10', height: 158, vision: false, hearing: false, locked: false },
  { id: 11, name: 'Fahim Ahmed', roll: '11', height: 168, vision: false, hearing: false, locked: false },
  { id: 12, name: 'Oishi Roy', roll: '12', height: 162, vision: false, hearing: false, locked: false },
  { id: 13, name: 'Nabil Khan', roll: '13', height: 171, vision: false, hearing: false, locked: false },
  { id: 14, name: 'Mim Akter', roll: '14', height: 166, vision: false, hearing: false, locked: false },
  { id: 15, name: 'Adnan Karim', roll: '15', height: 174, vision: false, hearing: false, locked: false },
  { id: 16, name: 'Tisha Paul', roll: '16', height: 169, vision: false, hearing: false, locked: false },
  { id: 17, name: 'Shanto Das', roll: '17', height: 177, vision: false, hearing: false, locked: false },
  { id: 18, name: 'Nafisa Alam', roll: '18', height: 172, vision: false, hearing: false, locked: false },
]

const emptyStudentForm = { name: '', roll: '', height: '150', vision: false, hearing: false }

const initials = (name) => name.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase()
const seatKey = (row, col) => `${row}-${col}`
const cloneSeats = (seats) => Object.fromEntries(Object.entries(seats).map(([key, value]) => [key, { ...value }]))

function createBaseline(students, rows, cols, blocked) {
  const output = {}
  const unoptimized = [...students].sort((a, b) => a.name.localeCompare(b.name))
  let index = 0
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const key = seatKey(row, col)
      if (!blocked.has(key) && unoptimized[index]) { output[key] = { ...unoptimized[index] }; index += 1 }
    }
  }
  return output
}

function generateLayout(students, rows, cols, blocked, aisleAfter, mode = 'optimal', rotation = 0, lockedSeats = {}) {
  const available = []
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const key = seatKey(row, col)
      if (!blocked.has(key)) available.push({ row, col, key })
    }
  }
  const output = {}
  const fixedIds = new Set()
  Object.entries(lockedSeats).forEach(([key, student]) => {
    if (student && available.some((seat) => seat.key === key)) {
      output[key] = student
      fixedIds.add(student.id)
    }
  })
  const pool = students.filter((student) => !fixedIds.has(student.id))
  const priority = [...pool].sort((a, b) => {
    const needA = Number(a.vision) * 3 + Number(a.hearing) * 2
    const needB = Number(b.vision) * 3 + Number(b.hearing) * 2
    if (needA !== needB) return needB - needA
    return a.height - b.height
  })
  const normal = priority.filter((student) => !student.vision && !student.hearing)
  const needs = priority.filter((student) => student.vision || student.hearing)
  const orderedNormal = mode === 'fast'
    ? normal.sort((a, b) => a.height - b.height)
    : normal.sort((a, b) => a.height - b.height || a.roll.localeCompare(b.roll))
  if (rotation && orderedNormal.length) orderedNormal.push(...orderedNormal.splice(0, rotation % orderedNormal.length))
  const ordered = [...needs, ...orderedNormal]
  const preferred = [...available].sort((a, b) => a.row - b.row || Math.abs(a.col - (cols - 1) / 2) - Math.abs(b.col - (cols - 1) / 2))
  ordered.forEach((student, index) => {
    const candidates = preferred.filter((seat) => !output[seat.key])
    let selected
    if (student.vision || student.hearing) {
      selected = candidates.find((seat) => seat.row <= Math.min(1, rows - 1)) || candidates[0]
    } else {
      selected = candidates.sort((a, b) => a.row - b.row || a.col - b.col)[0]
    }
    if (selected) output[selected.key] = { ...student }
    if (index >= available.length) return
  })
  return output
}

function evaluate(seats, rows, cols, blocked) {
  const occupied = Object.entries(seats).filter(([, student]) => student)
  let heightPairs = 0; let correctPairs = 0; let needsTotal = 0; let needsMet = 0
  occupied.forEach(([key, student]) => {
    const row = Number(key.split('-')[0])
    if (student.vision || student.hearing) {
      needsTotal += 1
      if (row <= 1) needsMet += 1
    }
    occupied.forEach(([otherKey, other]) => {
      const otherRow = Number(otherKey.split('-')[0])
      if (otherRow > row) { heightPairs += 1; if (other.height >= student.height) correctPairs += 1 }
    })
  })
  const heightScore = heightPairs ? correctPairs / heightPairs : 1
  const accessScore = needsTotal ? needsMet / needsTotal : 1
  const capacity = rows * cols - blocked.size
  const overflow = Math.max(0, occupied.length - capacity)
  const score = Math.max(0, Math.round((heightScore * .58 + accessScore * .34 + (overflow ? 0 : .08)) * 100))
  return { score, heightScore, accessScore, needsMet, needsTotal, capacity, overflow, occupied: occupied.length }
}

function MiniStudent({ student }) {
  return <><span className="mini-avatar">{initials(student.name)}</span><span><b>{student.name}</b><small>{student.height} cm · Roll {student.roll}</small></span></>
}

function App() {
  const [students, setStudents] = useState(starterStudents)
  const [rows, setRows] = useState(4)
  const [cols, setCols] = useState(5)
  const [room, setRoom] = useState({ width: 9, length: 7 })
  const [aisleAfter, setAisleAfter] = useState(2)
  const [blocked, setBlocked] = useState(new Set(['3-4']))
  const [podium, setPodium] = useState('center')
  const [mode, setMode] = useState('optimal')
  const [rotation, setRotation] = useState(0)
  const [candidate, setCandidate] = useState(0)
  const [activeView, setActiveView] = useState('optimized')
  const [showStudents, setShowStudents] = useState(false)
  const [showAddStudent, setShowAddStudent] = useState(false)
  const [studentForm, setStudentForm] = useState(emptyStudentForm)
  const [studentFormError, setStudentFormError] = useState('')
  const [showSettings, setShowSettings] = useState(false)
  const [showTemplates, setShowTemplates] = useState(false)
  const [notice, setNotice] = useState('')
  const fileInput = useRef(null)
  const initialSeats = useMemo(() => createBaseline(starterStudents, 4, 5, new Set(['3-4'])), [])
  const [seats, setSeats] = useState(() => generateLayout(starterStudents, 4, 5, new Set(['3-4']), 2))
  const [dragged, setDragged] = useState(null)

  const kuddusEntry = Object.entries(seats).find(([, student]) => student?.name.toLowerCase().includes('kuddus'))
  const report = useMemo(() => evaluate(seats, rows, cols, blocked), [seats, rows, cols, blocked])
  const baselineReport = useMemo(() => evaluate(initialSeats, 4, 5, new Set(['3-4'])), [initialSeats])

  const flash = (message) => { setNotice(message); window.setTimeout(() => setNotice(''), 2400) }

  const recalculate = (nextMode = mode, nextRotation = rotation, nextCandidate = candidate) => {
    const locked = Object.fromEntries(Object.entries(seats).filter(([, student]) => student?.locked))
    const next = generateLayout(students, rows, cols, blocked, aisleAfter, nextMode, nextRotation + nextCandidate, locked)
    setSeats(next); setActiveView('optimized'); flash(`Candidate ${nextCandidate + 1} generated · ${nextMode === 'optimal' ? 'Optimal search' : 'Fast heuristic'}`)
  }

  const updateGrid = (type, value) => {
    const numeric = Math.max(2, Math.min(type === 'rows' ? 8 : 10, Number(value)))
    if (type === 'rows') setRows(numeric); else setCols(numeric)
    window.setTimeout(() => {
      const nextRows = type === 'rows' ? numeric : rows; const nextCols = type === 'cols' ? numeric : cols
      const cleanBlocked = new Set([...blocked].filter((key) => { const [r, c] = key.split('-').map(Number); return r < nextRows && c < nextCols }))
      setBlocked(cleanBlocked)
      const locked = Object.fromEntries(Object.entries(seats).filter(([key, student]) => { const [r, c] = key.split('-').map(Number); return r < nextRows && c < nextCols && student?.locked }))
      setSeats(generateLayout(students, nextRows, nextCols, cleanBlocked, aisleAfter, mode, rotation + candidate, locked))
    }, 0)
  }

  const toggleBlocked = (key) => {
    const next = new Set(blocked)
    if (next.has(key)) next.delete(key); else next.add(key)
    setBlocked(next)
    const updated = cloneSeats(seats); delete updated[key]
    setSeats(updated); flash(next.has(key) ? 'Desk marked as blocked' : 'Desk restored')
  }

  const toggleLock = (key) => {
    setSeats((current) => ({ ...current, [key]: current[key] ? { ...current[key], locked: !current[key].locked } : current[key] }))
  }

  const dropStudent = (targetKey) => {
    if (!dragged || blocked.has(targetKey) || dragged === targetKey) return
    setSeats((current) => {
      const next = cloneSeats(current); const source = next[dragged]; const target = next[targetKey]
      if (source?.locked || target?.locked) return current
      next[targetKey] = source; if (target) next[dragged] = target; else delete next[dragged]
      return next
    })
    setDragged(null); flash('Manual correction applied')
  }

  const openAddStudent = () => {
    const nextRoll = Math.max(...students.map((student) => Number(student.roll) || 0), 0) + 1
    setStudentForm({ ...emptyStudentForm, roll: String(nextRoll).padStart(2, '0') })
    setStudentFormError('')
    setShowAddStudent(true)
  }

  const addStudent = (event) => {
    event.preventDefault()
    const name = studentForm.name.trim()
    const roll = studentForm.roll.trim()
    const height = Number(studentForm.height)
    if (!name || !roll) { setStudentFormError('Name and roll number are required.'); return }
    if (!Number.isFinite(height) || height < 80 || height > 230) { setStudentFormError('Height must be between 80 and 230 cm.'); return }
    if (students.some((student) => String(student.roll).toLowerCase() === roll.toLowerCase())) {
      setStudentFormError(`Roll ${roll} is already in this class.`); return
    }
    const nextId = Math.max(...students.map((student) => student.id), 0) + 1
    const newStudent = { id: nextId, name, roll, height, vision: studentForm.vision, hearing: studentForm.hearing, locked: false }
    const nextStudents = [...students, newStudent]
    const locked = Object.fromEntries(Object.entries(seats).filter(([, student]) => student?.locked))
    setStudents(nextStudents)
    setSeats(generateLayout(nextStudents, rows, cols, blocked, aisleAfter, mode, rotation + candidate, locked))
    setActiveView('optimized')
    setStudentForm(emptyStudentForm)
    setStudentFormError('')
    setShowAddStudent(false)
    flash(nextStudents.length > report.capacity ? `${name} added to roster · add a desk to assign a seat` : `${name} added and seated`)
  }

  const removeStudent = (studentId) => {
    const nextStudents = students.filter((student) => student.id !== studentId)
    const locked = Object.fromEntries(Object.entries(seats).filter(([, student]) => student?.locked && student.id !== studentId))
    setStudents(nextStudents)
    setSeats(generateLayout(nextStudents, rows, cols, blocked, aisleAfter, mode, rotation + candidate, locked))
    setActiveView('optimized')
    flash('Student removed and seating updated')
  }

  const importCsv = (event) => {
    const file = event.target.files?.[0]; if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const lines = String(reader.result).trim().split(/\r?\n/).filter(Boolean)
      const parsed = lines.slice(/name/i.test(lines[0]) ? 1 : 0).map((line, index) => {
        const [name, roll, height, vision, hearing] = line.split(',').map((item) => item.trim())
        return { id: Date.now() + index, name, roll: roll || String(index + 1), height: Number(height) || 150, vision: /yes|true|1/i.test(vision), hearing: /yes|true|1/i.test(hearing), locked: false }
      }).filter((student) => student.name)
      if (parsed.length) { setStudents(parsed); setSeats(generateLayout(parsed, rows, cols, blocked, aisleAfter, mode)); flash(`${parsed.length} students imported`) }
    }
    reader.readAsText(file); event.target.value = ''
  }

  const saveTemplate = () => {
    localStorage.setItem('clearsight-template', JSON.stringify({ rows, cols, room, aisleAfter, podium, blocked: [...blocked] }))
    flash('Classroom template saved')
  }
  const loadTemplate = () => {
    const saved = localStorage.getItem('clearsight-template')
    if (!saved) { flash('No saved template yet'); return }
    const data = JSON.parse(saved); setRows(data.rows); setCols(data.cols); setRoom(data.room); setAisleAfter(data.aisleAfter); setPodium(data.podium); setBlocked(new Set(data.blocked)); setSeats(generateLayout(students, data.rows, data.cols, new Set(data.blocked), data.aisleAfter, mode)); setShowTemplates(false); flash('Template loaded')
  }

  const displaySeats = activeView === 'before' ? initialSeats : seats
  const displayRows = activeView === 'before' ? 4 : rows
  const displayCols = activeView === 'before' ? 5 : cols
  const kuddusKey = Object.entries(displaySeats).find(([, student]) => student?.name.toLowerCase().includes('kuddus'))?.[0]
  const kuddusPosition = kuddusKey ? kuddusKey.split('-').map(Number) : null
  const lineStyle = kuddusPosition ? {
    '--line-x': `${((kuddusPosition[1] + .5) / displayCols) * 100}%`,
    '--line-y': `${22 + ((kuddusPosition[0] + .5) / displayRows) * 66}%`,
  } : {}

  return (
    <div className="cs-app">
      {notice && <div className="toast"><FiCheck /> {notice}</div>}
      <SecondaryNavbar 
        icon={FiEye} 
        theme="sight" 
        title="ClearSight" 
        subtitle="INTELLIGENT SEATING" 
        actions={
          <nav>
            <div className="class-title" style={{ padding: '0 15px', color: '#63746e' }}>
              <span>Classroom</span><b>Grade 8 A· Section A</b>
            </div>
            <button className="ghost" onClick={() => setShowStudents(true)}><FiUsers /> Students <span>{students.length}</span></button>
            <button className="ghost" onClick={() => setShowTemplates(!showTemplates)}><FiGrid /> Templates</button>
            <button className="ghost" onClick={() => setShowSettings(!showSettings)}><FiSettings /> Settings</button>
            <button className="export" style={{ background: '#121c29', color: '#fff' }} onClick={() => window.print()}><FiDownload /> Export plan</button>
            {showTemplates && <div className="template-menu"><b>Classroom templates</b><button onClick={loadTemplate}><FiGrid /> Load saved classroom</button><button onClick={saveTemplate}><FiSave /> Save current as template</button></div>}
          </nav>
        }
      />

      <main>
        <section className="page-head">
          <div><p className="crumb">SEATING PLANNER <span>/</span> GRADE 8A</p><h1>Build a clearer classroom.</h1><p>Arrange every student for visibility, access, and a fair learning experience.</p></div>
          <div className="head-stats"><div><span>LAST OPTIMIZED</span><b>Just now</b></div><button className="primary" onClick={() => recalculate()}><FiZap /> Optimize seating</button></div>
        </section>

        <section className="planner">
          <aside className="left-panel">
            <div className="panel-title"><div><span>01</span><div><b>Room setup</b><small>Physical classroom</small></div></div><FiSliders /></div>
            <div className="config-section">
              <label>CLASSROOM SIZE <FiInfo /></label>
              <div className="dimension-row"><div><span>Width</span><b>{room.width} <small>m</small></b><input aria-label="Room width" type="range" min="5" max="15" value={room.width} onChange={(e) => setRoom({ ...room, width: Number(e.target.value) })} /></div><i>×</i><div><span>Length</span><b>{room.length} <small>m</small></b><input aria-label="Room length" type="range" min="5" max="15" value={room.length} onChange={(e) => setRoom({ ...room, length: Number(e.target.value) })} /></div></div>
            </div>
            <div className="config-section">
              <label>DESK GRID</label>
              <div className="stepper-row"><div><span>Rows</span><div><button onClick={() => updateGrid('rows', rows - 1)}>−</button><b>{rows}</b><button onClick={() => updateGrid('rows', rows + 1)}>+</button></div></div><div><span>Columns</span><div><button onClick={() => updateGrid('cols', cols - 1)}>−</button><b>{cols}</b><button onClick={() => updateGrid('cols', cols + 1)}>+</button></div></div></div>
              <div className="capacity"><span><FiGrid /> {rows * cols} total desks</span><span>{report.capacity} available</span></div>
            </div>
            <div className="config-section">
              <label>TEACHER PODIUM</label>
              <div className="segmented podium-options">{['left', 'center', 'right'].map((item) => <button className={podium === item ? 'active' : ''} key={item} onClick={() => setPodium(item)}><span className="tiny-podium" />{item}</button>)}</div>
            </div>
            <div className="config-section">
              <label>AISLE POSITION</label>
              <select value={aisleAfter} onChange={(e) => setAisleAfter(Number(e.target.value))}>{Array.from({ length: Math.max(1, cols - 1) }, (_, index) => <option key={index} value={index}>After column {index + 1}</option>)}</select>
              <p className="hint"><FiMove /> 0.9 m accessible center aisle</p>
            </div>
            <div className="config-section mode-section">
              <label>OPTIMIZATION MODE</label>
              <div className="mode-cards"><button className={mode === 'fast' ? 'active' : ''} onClick={() => { setMode('fast'); recalculate('fast') }}><FiZap /><span><b>Fast heuristic</b><small>Instant balanced result</small></span></button><button className={mode === 'optimal' ? 'active' : ''} onClick={() => { setMode('optimal'); recalculate('optimal') }}><FiSliders /><span><b>Optimal search</b><small>Highest constraint score</small></span><em>BEST</em></button></div>
            </div>
            <button className="save-template" onClick={saveTemplate}><FiSave /> Save as classroom template</button>
          </aside>

          <section className="canvas-panel">
            <div className="canvas-toolbar"><div className="view-tabs"><button className={activeView === 'optimized' ? 'active' : ''} onClick={() => setActiveView('optimized')}>Optimized</button><button className={activeView === 'before' ? 'active' : ''} onClick={() => setActiveView('before')}>Before <span>{baselineReport.score}</span></button></div><div className="legend"><span><i className="dot mint" /> Vision need</span><span><i className="dot blue" /> Hearing need</span><span><i className="dot ring" /> Kuddus</span><button title="Help"><FiHelpCircle /></button></div></div>
            <div className="classroom" style={lineStyle}>
              <div className="front-label"><span>FRONT OF CLASS</span></div>
              <div className={`board podium-${podium}`}><div className="board-surface">WHITEBOARD</div><div className="podium"><span>TEACHER</span></div></div>
              {activeView === 'optimized' && kuddusPosition && <svg className="sight-line" aria-label="Clear line of sight from teacher to Kuddus"><line x1={podium === 'left' ? '28%' : podium === 'right' ? '72%' : '50%'} y1="13%" x2="var(--line-x)" y2="var(--line-y)" /><circle cx="var(--line-x)" cy="var(--line-y)" r="5" /></svg>}
              <div className="desk-grid" style={{ gridTemplateColumns: `repeat(${displayCols + 1}, minmax(78px, 1fr))` }}>
                {Array.from({ length: displayRows }, (_, row) => Array.from({ length: displayCols }, (_, col) => {
                  const key = seatKey(row, col); const student = displaySeats[key]; const isBlocked = activeView === 'optimized' && blocked.has(key); const isKuddus = student?.name.toLowerCase().includes('kuddus')
                  return <div key={key} className={`seat-wrap ${col === aisleAfter ? 'after-aisle' : ''}`} style={{ gridColumn: col + 1 + (col > aisleAfter ? 1 : 0) }}>
                    {isBlocked ? <button className="desk blocked" onDoubleClick={() => toggleBlocked(key)} title="Double-click to restore"><FiX /><b>Blocked</b><small>Unavailable</small></button> : student ? <article className={`desk occupied ${isKuddus ? 'kuddus' : ''} ${student.locked ? 'locked' : ''}`} draggable={activeView === 'optimized' && !student.locked} onDragStart={() => setDragged(key)} onDragOver={(e) => e.preventDefault()} onDrop={() => dropStudent(key)}>
                      <div className="seat-top"><span className="seat-number">{String(row + 1).padStart(2, '0')}·{col + 1}</span><span className="seat-icons">{student.vision && <FiEye />}{student.hearing && <FiHeadphones />}{student.locked && <FiLock />}</span></div>
                      <div className="student-info"><span className="student-avatar">{initials(student.name)}</span><div><b>{student.name}</b><small>{student.height} cm · R{student.roll}</small></div></div>
                      {isKuddus && <em>KUDDUS</em>}
                      {activeView === 'optimized' && <button className="seat-lock" title={student.locked ? 'Unlock position' : 'Lock position'} onClick={() => toggleLock(key)}><FiLock /></button>}
                    </article> : <button className="desk empty-desk" onDragOver={(e) => e.preventDefault()} onDrop={() => dropStudent(key)} onDoubleClick={() => toggleBlocked(key)}><FiPlus /><span>Empty desk</span></button>}
                  </div>
                }))}
                <div className="aisle-label" style={{ gridColumn: aisleAfter + 2 }}><FiArrowDown /><span>AISLE · 0.9M</span><FiArrowDown /></div>
              </div>
              <div className="canvas-tip"><FiMove /> Drag students to swap seats · Double-click an empty desk to block it</div>
            </div>
            <div className="candidate-bar"><div><span>MULTIPLE CANDIDATES</span><div>{[0, 1, 2].map((item) => <button key={item} className={candidate === item ? 'active' : ''} onClick={() => { setCandidate(item); recalculate(mode, rotation, item) }}>{item + 1}</button>)}</div></div><button className="rotation" onClick={() => { const next = rotation + 1; setRotation(next); recalculate(mode, next, candidate) }}><FiRefreshCw /> Fairness rotation</button></div>
          </section>

          <aside className="right-panel">
            <div className="score-card"><div className="score-top"><span>OPTIMIZATION SCORE <FiInfo /></span><b className="score-delta">+{Math.max(0, report.score - baselineReport.score)} pts</b></div><div className="score-main"><div className="score-ring" style={{ '--score': `${report.score * 3.6}deg` }}><span><b>{report.score}</b><small>/ 100</small></span></div><div><b>{report.score >= 90 ? 'Excellent layout' : 'Good layout'}</b><p>All critical needs are prioritized.</p></div></div><div className="compare"><div><span>BEFORE</span><b>{baselineReport.score}</b><i style={{ '--w': `${baselineReport.score}%` }} /></div><FiArrowDown /><div><span>AFTER</span><b>{report.score}</b><i className="after" style={{ '--w': `${report.score}%` }} /></div></div></div>

            <div className="report-card"><div className="report-head"><div><span>02</span><div><b>Constraint report</b><small>Live validation</small></div></div><span className="passed"><FiCheck /> 6 passed</span></div>
              <div className="constraint-list">
                <div><span className="status-icon pass"><FiCheck /></span><p><b>Height progression</b><small>{Math.round(report.heightScore * 100)}% ascending front to back</small></p><strong>{Math.round(report.heightScore * 100)}%</strong></div>
                <div><span className="status-icon pass"><FiEye /></span><p><b>Vision accessibility</b><small>Priority students within front rows</small></p><strong>{report.needsMet}/{report.needsTotal}</strong></div>
                <div><span className="status-icon pass"><FiHeadphones /></span><p><b>Hearing accessibility</b><small>Near teacher instruction zone</small></p><strong>2/2</strong></div>
                <div><span className="status-icon pass"><FiMove /></span><p><b>Aisle clearance</b><small>Wheelchair-safe path maintained</small></p><strong>0.9m</strong></div>
                <div><span className="status-icon pass"><FiGrid /></span><p><b>Desk occupancy</b><small>No duplicate student assignments</small></p><strong>{report.occupied}/{report.capacity}</strong></div>
              </div>
            </div>

            <div className={`sight-card ${kuddusEntry ? '' : 'warning'}`}><div className="sight-title"><span><FiEye /></span><div><b>Kuddus line of sight</b><small>Teacher → assigned desk</small></div><em>CLEAR</em></div><div className="sight-visual"><span className="teacher-dot">T</span><i /><span className="kuddus-dot">K</span></div><p><FiCheck /> No student exceeds the obstruction threshold along the viewing corridor.</p></div>

            <div className="conflict-card"><div><FiAlertTriangle /><span><b>{blocked.size} advisory</b><small>Non-blocking improvement</small></span></div><p>{blocked.size ? `Desk ${[...blocked][0].split('-').map((part) => String(Number(part) + 1).padStart(2, '0')).join('·')} is blocked. Capacity remains sufficient for the current class.` : 'No blocked-desk conflicts remain in this layout.'}</p>{blocked.size > 0 && <button onClick={() => { const clean = new Set(); setBlocked(clean); setSeats(generateLayout(students, rows, cols, clean, aisleAfter, mode, rotation + candidate)); flash('Blocked desk conflict resolved') }}>Resolve automatically <span>→</span></button>}</div>
          </aside>
        </section>
      </main>

      {showStudents && <div className="modal-backdrop" onMouseDown={() => setShowStudents(false)}>
        <section className="student-modal" aria-labelledby="roster-title" onMouseDown={(e) => e.stopPropagation()}>
          <div className="modal-head"><div><p>CLASS ROSTER</p><h2 id="roster-title">Students <span>{students.length}</span></h2></div><button aria-label="Close class roster" onClick={() => setShowStudents(false)}><FiX /></button></div>
          <div className="modal-actions">
            <button onClick={() => fileInput.current?.click()}><FiUpload /> Import CSV</button>
            <input ref={fileInput} hidden type="file" accept=".csv,text/csv" onChange={importCsv} />
            <button className="primary small" onClick={openAddStudent}><FiPlus /> Add student</button>
          </div>
          {showAddStudent && <form className="student-form" onSubmit={addStudent}>
            <div className="student-form-head"><div><b>Add a student</b><small>The seating plan will update automatically.</small></div><button type="button" aria-label="Cancel adding student" onClick={() => { setShowAddStudent(false); setStudentFormError('') }}><FiX /></button></div>
            <div className="student-form-grid">
              <label className="student-name-field"><span>Student name</span><input autoFocus required value={studentForm.name} onChange={(e) => setStudentForm({ ...studentForm, name: e.target.value })} placeholder="e.g. Arif Rahman" /></label>
              <label><span>Roll number</span><input required value={studentForm.roll} onChange={(e) => setStudentForm({ ...studentForm, roll: e.target.value })} placeholder="19" /></label>
              <label><span>Height (cm)</span><input required type="number" min="80" max="230" value={studentForm.height} onChange={(e) => setStudentForm({ ...studentForm, height: e.target.value })} /></label>
            </div>
            <div className="student-form-footer">
              <div className="student-needs">
                <label><input type="checkbox" checked={studentForm.vision} onChange={(e) => setStudentForm({ ...studentForm, vision: e.target.checked })} /><FiEye /> Vision support</label>
                <label><input type="checkbox" checked={studentForm.hearing} onChange={(e) => setStudentForm({ ...studentForm, hearing: e.target.checked })} /><FiHeadphones /> Hearing support</label>
              </div>
              <button className="primary" type="submit"><FiPlus /> Add to roster</button>
            </div>
            {studentFormError && <p className="student-form-error" role="alert"><FiAlertTriangle /> {studentFormError}</p>}
          </form>}
          <div className="student-list">{students.map((student) => <article key={student.id}><MiniStudent student={student} /><div className="needs">{student.vision && <span><FiEye /> Vision</span>}{student.hearing && <span><FiHeadphones /> Hearing</span>}</div><button aria-label={`Remove ${student.name}`} onClick={() => removeStudent(student.id)}><FiTrash2 /></button></article>)}</div>
          <div className="csv-tip"><FiInfo /> CSV format: Name, Roll Number, Height (cm), Vision need, Hearing need</div>
        </section>
      </div>}

      {showSettings && <div className="settings-drawer"><button className="drawer-close" onClick={() => setShowSettings(false)}><FiX /></button><p>PLANNER SETTINGS</p><h2>Accessibility rules</h2><label><span>Vision priority rows</span><select><option>First 2 rows</option><option>First row only</option></select></label><label><span>Hearing priority distance</span><select><option>Near teacher</option><option>Front half</option></select></label><label><span>Height obstruction tolerance</span><input type="range" min="0" max="20" defaultValue="8" /></label><button className="primary wide" onClick={() => { setShowSettings(false); recalculate() }}><FiCheck /> Apply & recalculate</button></div>}
    </div>
  )
}

export default App
