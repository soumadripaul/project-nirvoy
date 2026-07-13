import { useState } from 'react'
import { FiArrowRight, FiCheck, FiLock, FiUploadCloud, FiX } from 'react-icons/fi'
import toast from 'react-hot-toast'
import { categories } from '../constants/categories'
import api from '../services/api'

const initialForm = { category: '', incidentDate: '', description: '' }

function ReportPage({ onSubmitted }) {
  const [form, setForm] = useState(initialForm)
  const [file, setFile] = useState(null)
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState({})

  const updateForm = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: '' }))
  }

  const validate = () => {
    const nextErrors = {}
    if (!form.category) nextErrors.category = 'Choose an incident category.'
    if (!form.incidentDate) nextErrors.incidentDate = 'Choose the incident date.'
    if (form.description.trim().length < 20) nextErrors.description = 'Add at least 20 characters to the description.'
    return nextErrors
  }

  const submit = async (event) => {
    event.preventDefault()
    const nextErrors = validate()
    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors)
      toast.error(Object.values(nextErrors)[0])
      return
    }

    setLoading(true)
    const body = new FormData()
    Object.entries(form).forEach(([key, value]) => body.append(key, value))
    if (file) body.append('evidence', file)

    try {
      const { data } = await api.post('/complaints', body)
      toast.success(`Report ${data.id} submitted securely.`)
      setForm(initialForm)
      setFile(null)
      setErrors({})
      onSubmitted()
    } catch (error) {
      toast.error(error.response?.data?.error || 'Submission failed.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="narrow-page">
      <div className="page-heading">
        <div><p className="kicker">ENCRYPTED INTAKE</p><h1>File an anonymous report</h1><p>Be specific and factual. Your description is encrypted before storage.</p></div>
        <span className="secure-chip"><FiLock /> AES-256 protected</span>
      </div>
      <form className="report-form panel" onSubmit={submit} noValidate>
        <div className="form-section">
          <span className="section-num">01</span>
          <div><h2>Classify the incident</h2><p>Select the category that best describes what happened.</p>
            <div className="category-grid">{categories.map((category) => (
              <button type="button" key={category.name} className={form.category === category.name ? 'selected' : ''} onClick={() => updateForm('category', category.name)} aria-pressed={form.category === category.name}>
                <span style={{ color: category.color }}>{category.icon}</span>{category.name}<FiCheck />
              </button>
            ))}</div>
            {errors.category && <p className="field-error" role="alert">{errors.category}</p>}
          </div>
        </div>
        <div className="divider" />
        <div className="form-section">
          <span className="section-num">02</span>
          <div><h2>Describe what happened</h2><p>Do not include your name, roll number, or details that identify you.</p>
            <label htmlFor="shadow-incident-date">Incident date</label>
            <input
              id="shadow-incident-date"
              name="incidentDate"
              type="date"
              value={form.incidentDate}
              onInput={(event) => updateForm('incidentDate', event.currentTarget.value)}
              aria-invalid={Boolean(errors.incidentDate)}
              aria-describedby={errors.incidentDate ? 'shadow-incident-date-error' : undefined}
            />
            {errors.incidentDate && <p className="field-error" id="shadow-incident-date-error" role="alert">{errors.incidentDate}</p>}
            <label>Description<textarea rows="6" value={form.description} maxLength="3000" onChange={(event) => updateForm('description', event.target.value)} placeholder="State what happened, where it occurred, and any context a verifier needs…" aria-invalid={Boolean(errors.description)} aria-describedby={errors.description ? 'shadow-description-error' : undefined} /><small>{form.description.length}/3000 · Minimum 20 characters</small></label>
            {errors.description && <p className="field-error" id="shadow-description-error" role="alert">{errors.description}</p>}
          </div>
        </div>
        <div className="divider" />
        <div className="form-section">
          <span className="section-num">03</span>
          <div><h2>Add photo evidence <i>optional</i></h2><p>EXIF, GPS, device data, and comments are removed before storage.</p>
            <label className="drop-zone"><input type="file" accept="image/jpeg,image/png" onChange={(event) => setFile(event.target.files[0] || null)} /><FiUploadCloud /><b>{file ? file.name : 'Drop a photo here or browse'}</b><span>JPEG or PNG · Maximum 5 MB</span></label>
            {file && <button type="button" className="remove-file" onClick={() => setFile(null)}><FiX /> Remove</button>}
          </div>
        </div>
        <div className="submit-row">
          <div><FiLock /><span><b>Anonymous eligibility credential</b>No identity field is attached to this report.</span></div>
          <button type="submit" className="primary" disabled={loading}>{loading ? 'Encrypting & submitting…' : <>Submit securely <FiArrowRight /></>}</button>
        </div>
      </form>
    </div>
  )
}

export default ReportPage
