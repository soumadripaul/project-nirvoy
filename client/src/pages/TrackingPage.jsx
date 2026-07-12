import { FiChevronRight, FiFileText } from 'react-icons/fi'
import { formatDate, statusClass } from '../utils/formatters'

function TrackingPage({ reports, loading }) {
  return (
    <div className="narrow-page">
      <div className="page-heading"><div><p className="kicker">PRIVATE STATUS CHANNEL</p><h1>Your report activity</h1><p>Only reports tied to this anonymous session credential appear here.</p></div></div>
      <section className="panel tracking-panel">
        {loading ? <div className="empty">Loading encrypted records…</div> : reports.length === 0 ? (
          <div className="empty"><FiFileText /><h2>No reports yet</h2><p>Submitted reports and their review status will appear here.</p></div>
        ) : reports.map((report) => (
          <article className="report-row" key={report.id}>
            <span className="report-icon"><FiFileText /></span>
            <div className="report-main">
              <div><b>{report.category}</b><span className={`status ${statusClass(report.status)}`}>{report.status}</span></div>
              <p>{report.id} · {formatDate(report.createdAt)}</p>
              {report.evidenceHash && <code title={report.evidenceHash}>SHA-256 {report.evidenceHash.slice(0, 16)}…</code>}
            </div>
            <FiChevronRight />
          </article>
        ))}
      </section>
    </div>
  )
}

export default TrackingPage
