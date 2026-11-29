import { useSkillGPS } from '../store.jsx';

export default function TopNav({ route }) {
  const { startJourney, profile } = useSkillGPS();
  const startActive = route === 'onboard' || route === 'analyzing';
  const firstName = profile.name.trim().split(/\s+/)[0];

  return (
    <nav className="top-nav" aria-label="Main navigation">
      <a className="nav-brand" href="#/">
        Skill<span>GPS</span>
      </a>
      {firstName && <span className="nav-greeting">Hi {firstName}</span>}
      <div className="nav-links">
        <a className={`nav-link${route === '' ? ' is-active' : ''}`} href="#/">
          Home
        </a>
        <button
          className={`nav-link${startActive ? ' is-active' : ''}`}
          type="button"
          onClick={startJourney}
        >
          Start
        </button>
        <a
          className={`nav-link${route === 'discover' ? ' is-active' : ''}`}
          href="#/discover"
        >
          Discover
        </a>
        <a
          className={`nav-link${route === 'dashboard' ? ' is-active' : ''}`}
          href="#/dashboard"
        >
          Dashboard
        </a>
      </div>
    </nav>
  );
}
