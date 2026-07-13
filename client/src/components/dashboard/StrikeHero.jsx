function StrikeHero({ dashboard }) {
  const warningCount = Math.min(3, Math.max(0, Number(dashboard.strikes) || 0))
  const strikesLeft = Math.max(0, 3 - warningCount)
  const percentage = (warningCount / 3) * 100
  const isImpeached = warningCount >= 3

  return (
    <section className={`hero-card strike-hero warning-level-${warningCount} ${isImpeached ? 'impeached' : ''}`}>
      <div className="strike-copy">
        <p className="eyebrow"><span /> {isImpeached ? 'THRESHOLD REACHED' : 'LIVE ACCOUNTABILITY METER'}</p>
        <h1>Warnings: <strong>{warningCount}/3</strong></h1>
        <p className="strikes-left"><b>{strikesLeft} {strikesLeft === 1 ? 'strike' : 'strikes'} left until Impeachment!</b></p>
        {isImpeached && <p className="impeachment-message">Three independently verified strikes have activated the accountability protocol.</p>}
      </div>
      <div className="meter-wrap">
        <div className="meter-labels"><span>{isImpeached ? 'Impeachment threshold reached' : 'Current warning progress'}</span><b>{Math.round(percentage)}%</b></div>
        <div className="giant-meter" role="progressbar" aria-label="Warnings until impeachment" aria-valuemin="0" aria-valuemax="3" aria-valuenow={warningCount} aria-valuetext={`${warningCount} of 3 warnings`}>
          <div className="meter-fill" style={{ width: `${percentage}%` }} />
          {[1, 2].map((number) => <i aria-hidden="true" key={number} style={{ left: `${number * 33.333}%` }} />)}
        </div>
        <div className="meter-numbers" aria-hidden="true"><span>0</span><span>Warning 1</span><span>Warning 2</span><span>Impeachment</span></div>
      </div>
    </section>
  )
}

export default StrikeHero
