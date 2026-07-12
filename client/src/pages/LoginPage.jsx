import { useState } from 'react'
import { FiArrowRight, FiBarChart2, FiEye, FiEyeOff, FiHome, FiLock, FiShield } from 'react-icons/fi'
import toast from 'react-hot-toast'
import Brand from '../components/common/Brand'
import api from '../services/api'

function LoginPage({ onLogin }) {
  const [roll, setRoll] = useState('')
  const [accessCode, setAccessCode] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    setLoading(true)
    try {
      const { data } = await api.post('/auth/login', { roll, accessCode })
      onLogin(data.token)
    } catch (error) {
      toast.error(error.response?.data?.error || 'Could not reach the secure gateway.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="login-page">
      <section className="login-intro">
        <Brand />
        <div className="shadow-rings" aria-hidden="true"><i /><i /><i /></div>
        <div className="eyebrow"><span /> Mission 01 · ShadowStrike</div>
        <h1>Your voice.<br />Zero trace.</h1>
        <p>A protected channel for reporting classroom injustice. Your identity is verified, then permanently separated from your report.</p>
        <div className="trust-row"><FiShield /><span><b>One-way anonymity</b>No teacher, captain, or admin can identify a reporter.</span></div>
      </section>
      <section className="login-card-wrap">
        <div className="login-content">
          <p className="step-label">STEP 1 OF 2</p>
          <h2>Confirm you belong.<br />Reveal nothing else.</h2>
          <p className="login-lead">Your credentials only check eligibility. They are discarded before an anonymous reporting identity is issued.</p>
          <form className="login-card" onSubmit={submit}>
            <label>Secret roll number<input value={roll} onChange={(event) => setRoll(event.target.value)} placeholder="e.g. 221001" autoComplete="username" required /></label>
            <small>Hashed immediately. The raw value is never stored.</small>
            <label>Private access code<input value={accessCode} onChange={(event) => setAccessCode(event.target.value)} type="password" placeholder="Enter your secret code" autoComplete="current-password" required /></label>
            <button className="primary wide" disabled={loading}>{loading ? 'Verifying…' : <>Verify & continue <FiArrowRight /></>}</button>
            <div className="encrypted-note"><FiLock /> Encrypted connection · 30 minute private session</div>
            <details><summary>Demo access</summary><code>221001 · NIRVOY-01</code></details>
          </form>
        </div>
        <nav className="mission-dock" aria-label="Nirvoy missions">
          <button onClick={() => { window.location.hash = '/' }}><FiHome /> Home</button>
          <button className="active"><FiEyeOff /> Strike</button>
          <button onClick={() => { window.location.hash = '/clearsight' }}><FiEye /> Sight</button>
          <button onClick={() => { window.location.hash = '/ledger' }}><FiBarChart2 /> Ledger</button>
        </nav>
      </section>
    </main>
  )
}

export default LoginPage
