import React from 'react'
import { FiShield } from 'react-icons/fi'
import './SecondaryNavbar.css'

export default function SecondaryNavbar({
  icon: Icon,
  theme = 'default',
  title,
  subtitle,
  centerBadgeIcon: BadgeIcon = FiShield,
  centerBadgeText = 'Internal school response system · Not emergency services',
  actions,
}) {
  return (
    <header className="secondary-navbar">
      <div className="sn-brand">
        <span className={`sn-icon theme-${theme}`}>
          {Icon && <Icon />}
        </span>
        <div className="sn-titles">
          <b>{title}</b>
          <small>{subtitle}</small>
        </div>
      </div>
      <div className="sn-center-badge">
        <BadgeIcon /> {centerBadgeText}
      </div>
      <div className="sn-actions">
        {actions}
      </div>
    </header>
  )
}
