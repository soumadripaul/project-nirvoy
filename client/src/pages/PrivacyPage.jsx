import { FiCheck, FiShield, FiX } from 'react-icons/fi'

const threats = [
  ['Database leakage', 'AES-256-GCM content encryption keeps descriptions unreadable without the separate key.'],
  ['Roll reversal', 'Keyed HMACs replace unsalted hashes, blocking roll-number lookup tables.'],
  ['Malicious access', 'Identity and complaint data never share a record; verification is role-gated.'],
  ['Duplicate strikes', 'Normalized fingerprints detect repeats; atomic decisions prevent race-condition double counts.'],
  ['Metadata exposure', 'JPEG APP segments and nonessential PNG chunks are removed before hashing and storage.'],
  ['Anonymous spam', 'Credential hashes enforce a 3-per-24-hour quota without storing the student identity.'],
]

function PrivacyPage() {
  return (
    <div className="narrow-page">
      <div className="page-heading"><div><p className="kicker">PRIVACY & THREAT MODEL</p><h1>Anonymity you can inspect.</h1><p>Clear boundaries for what ShadowStrike knows—and what it deliberately forgets.</p></div></div>
      <div className="privacy-grid">
        <section className="panel"><span className="privacy-icon green"><FiCheck /></span><h2>What we store</h2><ul><li>Encrypted complaint description</li><li>Category, date, and review status</li><li>Sanitized evidence and SHA-256 hash</li><li>Hashed anonymous quota credential</li></ul></section>
        <section className="panel"><span className="privacy-icon red"><FiX /></span><h2>What we never store</h2><ul><li>Roll number in any complaint</li><li>Reporter names or reviewer identity</li><li>Original photo metadata or GPS</li><li>Plaintext complaint descriptions</li></ul></section>
      </div>
      <section className="panel threat"><p className="kicker">THREAT MODEL</p><h2>Designed for hostile conditions</h2>
        <div className="threat-grid">{threats.map(([title, text]) => <div key={title}><FiShield /><div><b>{title}</b><p>{text}</p></div></div>)}</div>
      </section>
    </div>
  )
}

export default PrivacyPage
