function StrikeHero({ dashboard }) {
  const percentage = Math.min(100, (dashboard.strikes / 3) * 100)

  if (dashboard.strikes >= 3) {
    return (
      <section className="impeached hero-card">
        <div className="impeach-seal">3</div>
        <div>
          <p className="eyebrow">THRESHOLD REACHED</p>
          <h1>Impeachment confirmed.</h1>
          <p>Three independently verified strikes have been recorded. The accountability protocol is now active.</p>
        </div>
      </section>
    )
  }

  return (
    <section className="hero-card strike-hero">
      <div className="strike-copy">
        <p className="eyebrow"><span /> LIVE ACCOUNTABILITY METER</p>
        <h1>Warnings: <strong>{dashboard.strikes}/3</strong></h1>
        <p><b>{dashboard.strikesLeft} {dashboard.strikesLeft === 1 ? 'strike' : 'strikes'} left</b> until impeachment.</p>
      </div>
      <div className="meter-wrap">
        <div className="meter-labels"><span>Current standing</span><b>{Math.round(percentage)}%</b></div>
        <div className="giant-meter">
          <div className="meter-fill" style={{ width: `${percentage}%` }} />
          {[1, 2].map((number) => <i key={number} style={{ left: `${number * 33.333}%` }} />)}
        </div>
        <div className="meter-numbers"><span>0</span><span>Warning 1</span><span>Warning 2</span><span>Impeachment</span></div>
      </div>
    </section>
  )
}

export default StrikeHero
