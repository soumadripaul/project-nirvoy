import Brand from '../common/Brand'

function AppFooter({ onPrivacyClick }) {
  return (
    <footer>
      <Brand />
      <span>Mission 01 · Built for accountability without exposure.</span>
      <button onClick={onPrivacyClick}>Privacy architecture</button>
    </footer>
  )
}

export default AppFooter
