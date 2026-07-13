import { FiArrowRight, FiRefreshCw } from 'react-icons/fi'
import CategoryAnalytics from '../components/dashboard/CategoryAnalytics'
import StrikeHero from '../components/dashboard/StrikeHero'
import StrikeProtocol from '../components/dashboard/StrikeProtocol'

function DashboardPage({ dashboard, error, loading, onRetry, setTab }) {
  return (
    <>
      <div className="page-heading">
        <div><p className="kicker">CENTRAL DASHBOARD</p><h1>Accountability overview</h1><p>Anonymous reports. Verified facts. Transparent outcomes.</p></div>
        <button className="primary" onClick={() => setTab('report')}>File a report <FiArrowRight /></button>
      </div>
      {error && <div className="dashboard-notice" role="alert"><span>{error}</span><button onClick={onRetry}><FiRefreshCw /> Retry</button></div>}
      {loading && <p className="dashboard-sync" role="status">Syncing live warning status&hellip;</p>}
      <StrikeHero dashboard={dashboard} />
      <div className="dashboard-grid">
        <CategoryAnalytics counts={dashboard.categories} />
        <StrikeProtocol onPrivacyClick={() => setTab('privacy')} />
      </div>
    </>
  )
}

export default DashboardPage
