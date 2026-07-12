import { useCallback, useEffect, useState } from 'react'
import { FiCheck, FiShield, FiX } from 'react-icons/fi'
import toast from 'react-hot-toast'
import api from '../../services/api'
import { formatDate, statusClass } from '../../utils/formatters'

function VerifierModal({ onClose, refreshDashboard }) {
  const [token, setToken] = useState(sessionStorage.getItem('ss_verifier') || '')
  const [code, setCode] = useState('')
  const [items, setItems] = useState([])

  const loadComplaints = useCallback(async (auth = token) => {
    if (!auth) return
    try {
      const { data } = await api.get('/verifier/complaints', {
        headers: { Authorization: `Bearer ${auth}` },
      })
      setItems(data)
    } catch {
      setToken('')
      sessionStorage.removeItem('ss_verifier')
    }
  }, [token])

  useEffect(() => {
    const initialLoad = setTimeout(loadComplaints, 0)
    return () => clearTimeout(initialLoad)
  }, [loadComplaints])

  const login = async (event) => {
    event.preventDefault()
    try {
      const { data } = await api.post('/auth/verifier', { code })
      sessionStorage.setItem('ss_verifier', data.token)
      setToken(data.token)
      loadComplaints(data.token)
    } catch (error) {
      toast.error(error.response?.data?.error || 'Access denied.')
    }
  }

  const decide = async (id, decision) => {
    try {
      await api.patch(`/verifier/complaints/${id}`, { decision }, {
        headers: { Authorization: `Bearer ${token}` },
      })
      toast.success(`Decision recorded: ${decision}`)
      await loadComplaints()
      refreshDashboard()
    } catch (error) {
      toast.error(error.response?.data?.error || 'Decision failed.')
    }
  }

  return (
    <div className="modal-backdrop">
      <section className="verifier-modal">
        <button className="modal-close" onClick={onClose}><FiX /></button>
        <div className="verifier-head"><span><FiShield /></span><div><p className="kicker">AUTHORIZED ACCESS</p><h2>Strike verification center</h2></div></div>
        {!token ? (
          <form className="verifier-login" onSubmit={login}>
            <p>Review access is restricted to Rashid Sir or an authorized delegate.</p>
            <label>Verifier code<input type="password" value={code} onChange={(event) => setCode(event.target.value)} placeholder="Enter authorization code" required /></label>
            <button className="primary wide">Unlock review center</button>
            <small>Demo code: RASHID-SIR</small>
          </form>
        ) : (
          <div className="queue">
            {items.length === 0 ? <div className="empty">No complaints waiting.</div> : items.map((item) => (
              <article key={item.id}>
                <div className="queue-meta"><span className={`status ${statusClass(item.status)}`}>{item.status}</span><code>{item.id}</code><small>{formatDate(item.createdAt)}</small></div>
                <h3>{item.category}</h3><p>{item.description}</p>
                {item.evidenceHash && <small>Evidence SHA-256: {item.evidenceHash}</small>}
                {['Submitted', 'Under Review'].includes(item.status) && (
                  <div className="queue-actions">
                    <button onClick={() => decide(item.id, 'reject')}>Reject</button>
                    <button onClick={() => decide(item.id, 'duplicate')}>Duplicate</button>
                    {item.status === 'Submitted' && <button onClick={() => decide(item.id, 'review')}>Review</button>}
                    <button className="approve" onClick={() => decide(item.id, 'verify')}><FiCheck /> Verify strike</button>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

export default VerifierModal
