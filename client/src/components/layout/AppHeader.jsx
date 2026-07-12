import { useState } from 'react'
import { FiFileText, FiHome, FiInfo, FiLogOut, FiMenu, FiSearch, FiShield } from 'react-icons/fi'
import Brand from '../common/Brand'

const navigation = [
  { id: 'dashboard', label: 'Dashboard', icon: FiHome },
  { id: 'report', label: 'File report', icon: FiFileText },
  { id: 'tracking', label: 'My activity', icon: FiSearch },
  { id: 'privacy', label: 'Privacy', icon: FiInfo },
]

function AppHeader({ activeTab, onLogout, onOpenVerifier, onTabChange, refreshReports }) {
  const [menuOpen, setMenuOpen] = useState(false)

  const selectTab = (tab) => {
    onTabChange(tab)
    setMenuOpen(false)
    if (tab === 'tracking') refreshReports()
  }

  return (
    <header>
      <Brand />
      <nav className={menuOpen ? 'open' : ''}>
        {navigation.map(({ id, label, icon: Icon }) => (
          <button key={id} className={activeTab === id ? 'active' : ''} onClick={() => selectTab(id)}>
            <Icon />{label}
          </button>
        ))}
      </nav>
      <div className="header-actions">
        <button className="verifier-link" onClick={onOpenVerifier}><FiShield /> Verifier</button>
        <button className="logout" onClick={onLogout} title="Sign out"><FiLogOut /></button>
        <button className="menu" onClick={() => setMenuOpen((open) => !open)}><FiMenu /></button>
      </div>
    </header>
  )
}

export default AppHeader
