import { FiChevronRight } from 'react-icons/fi'

const steps = [
  ['01', 'Anonymous submission', 'Identity detached at entry.'],
  ['02', 'Evidence review', 'Authorized verification only.'],
  ['03', 'Atomic strike', 'One verified incident, one count.'],
]

function StrikeProtocol({ onPrivacyClick }) {
  return (
    <section className="panel protocol">
      <p className="kicker">HOW A STRIKE HAPPENS</p>
      <h2>Proof before punishment.</h2>
      <div className="protocol-steps">
        {steps.map(([number, title, text]) => (
          <div key={number}><span>{number}</span><div><b>{title}</b><p>{text}</p></div></div>
        ))}
      </div>
      <button className="text-button" onClick={onPrivacyClick}>Explore the privacy model <FiChevronRight /></button>
    </section>
  )
}

export default StrikeProtocol
