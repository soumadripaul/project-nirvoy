import { useEffect, useState } from 'react'
import { FiArrowLeft, FiArrowRight, FiCheck, FiCopy, FiKey, FiLock, FiShield, FiUserPlus } from 'react-icons/fi'
import toast from 'react-hot-toast'
import Brand from '../components/common/Brand'
import api from '../services/api'

function LoginPage({ onLogin }) {
  const [view, setView] = useState('login')
  const [roll, setRoll] = useState('')
  const [accessCode, setAccessCode] = useState('')
  const [classRoll, setClassRoll] = useState('')
  const [issued, setIssued] = useState(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const target = view !== 'login' && window.innerWidth <= 900
      ? document.querySelector('.login-card-wrap')?.offsetTop || 0
      : 0
    window.scrollTo({ top: target, behavior: 'smooth' })
  }, [view])

  const submitLogin = async (event) => {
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

  const submitSignup = async (event) => {
    event.preventDefault()
    setLoading(true)
    try {
      const { data } = await api.post('/auth/signup', { classRoll })
      setIssued(data)
      setRoll(data.secretRoll)
      setAccessCode(data.accessCode)
      setView('issued')
    } catch (error) {
      toast.error(error.response?.data?.error || 'Your class roll could not be verified.')
    } finally {
      setLoading(false)
    }
  }

  const copyCredential = async (value, label) => {
    try {
      await navigator.clipboard.writeText(value)
      toast.success(`${label} copied`)
    } catch {
      toast.error('Copy was blocked. Select and save the value manually.')
    }
  }

  const showLogin = () => {
    setView('login')
    setIssued(null)
    setClassRoll('')
  }

  return (
    <main className="login-page">
      <section className="login-intro">
        <Brand />
        <div className="shadow-rings" aria-hidden="true"><i /><i /><i /></div>
        <p className="eyebrow"><span /> CRYPTOGRAPHIC IDENTITY MASKING</p>
        <h1>Your voice.<br />Zero trace.</h1>
        <p>Your class roll proves eligibility once. A separate secret identity is used for every complaint after that.</p>
        <div className="trust-row"><FiShield /><span><b>Identity separation</b>Complaints contain the masked identity, never your class roll.</span></div>
      </section>

      <section className="login-card-wrap">
        <div className="login-content">
          {view === 'login' && <>
            <p className="step-label">PRIVATE ACCESS</p>
            <h2>Enter the channel.<br />Leave your identity behind.</h2>
            <p className="login-lead">Use only the secret roll and private access code generated during signup.</p>
            <form className="login-card" onSubmit={submitLogin}>
              <label>Secret roll number<input value={roll} onChange={(event) => setRoll(event.target.value.toUpperCase())} placeholder="SSR-XXXX-XXXX" autoComplete="username" spellCheck="false" required /></label>
              <small>A keyed fingerprint is matched. The secret roll is not stored in readable form.</small>
              <label>Private access code<input value={accessCode} onChange={(event) => setAccessCode(event.target.value.toUpperCase())} type="password" placeholder="XXXX-XXXX-XXXX" autoComplete="current-password" required /></label>
              <button className="primary wide" disabled={loading}>{loading ? 'Verifying…' : <>Verify &amp; continue <FiArrowRight /></>}</button>
              <button className="signup-button" type="button" onClick={() => setView('signup')}><FiUserPlus /> Sign up with class roll</button>
              <div className="encrypted-note"><FiLock /> Encrypted connection · 8 hour private session</div>
              <details><summary>Demo access</summary><code>221001 · NIRVOY-01</code></details>
            </form>
          </>}

          {view === 'signup' && <>
            <button className="gateway-back" type="button" onClick={showLogin}><FiArrowLeft /> Back to login</button>
            <p className="step-label">SECURE SIGNUP · 1 OF 2</p>
            <h2>Verify once.<br />Become unlinkable.</h2>
            <p className="login-lead">Your class roll is checked against the eligibility register, then cryptographically masked before credentials are issued.</p>
            <form className="login-card signup-card" onSubmit={submitSignup}>
              <div className="pipeline-row" aria-label="Secure identity pipeline"><span className="active">1 <b>Verify</b></span><i /><span>2 <b>Mask</b></span><i /><span>3 <b>Issue</b></span></div>
              <label>Class roll number<input value={classRoll} onChange={(event) => setClassRoll(event.target.value.replace(/\D/g, ''))} inputMode="numeric" placeholder="e.g. 221001" autoComplete="off" minLength="4" maxLength="20" required /></label>
              <small>Used for eligibility and duplicate prevention only. It is never attached to a complaint.</small>
              <div className="signup-security"><FiShield /><span><b>What the server keeps</b>Keyed fingerprints and slow salted hashes—never readable credentials.</span></div>
              <button className="primary wide" disabled={loading}>{loading ? 'Creating secure identity…' : <>Generate private identity <FiKey /></>}</button>
            </form>
          </>}

          {view === 'issued' && issued && <>
            <p className="step-label success-label"><FiCheck /> SECURE SIGNUP · COMPLETE</p>
            <h2>Your private identity<br />is ready.</h2>
            <p className="login-lead">Save both values now. Your access code cannot be recovered or displayed again.</p>
            <section className="login-card issued-card" aria-live="polite">
              <div className="credential-block"><span>SECRET ROLL NUMBER</span><div><code>{issued.secretRoll}</code><button type="button" onClick={() => copyCredential(issued.secretRoll, 'Secret roll')} aria-label="Copy secret roll"><FiCopy /></button></div></div>
              <div className="credential-block"><span>PRIVATE ACCESS CODE</span><div><code>{issued.accessCode}</code><button type="button" onClick={() => copyCredential(issued.accessCode, 'Access code')} aria-label="Copy private access code"><FiCopy /></button></div></div>
              <div className="one-time-warning"><FiLock /><span><b>One-time display</b>Store these somewhere only you can access. Nirvoy cannot recover them.</span></div>
              <button className="primary wide" type="button" onClick={showLogin}>I saved both · Continue to login <FiArrowRight /></button>
            </section>
          </>}
        </div>
      </section>
    </main>
  )
}

export default LoginPage
