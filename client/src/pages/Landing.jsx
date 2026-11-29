import { useSkillGPS } from '../store.jsx';

export default function Landing() {
  const {
    roles,
    savedProgress,
    startJourney,
    startDemo,
    continueSavedPath,
    startFresh,
  } = useSkillGPS();

  const savedRoleName = savedProgress
    ? roles.find((role) => role.id === savedProgress.roleId)?.name ||
      savedProgress.roleName ||
      savedProgress.roleId ||
      'Your saved path'
    : '';
  const savedFirstName = savedProgress?.profile?.name
    ? savedProgress.profile.name.trim().split(/\s+/)[0]
    : '';

  const routePath =
    'M -30 250 C 150 80, 320 300, 480 160 S 760 60, 930 210';

  return (
    <main className="landing-page">
      <section className="hero">
        <div className="hero-route" aria-hidden="true">
          <svg viewBox="0 0 900 320" preserveAspectRatio="xMidYMid slice">
            <path className="route-glow" d={routePath} />
            <path className="route-line" d={routePath} />
            <circle className="route-dot" r="4.5">
              <animateMotion
                dur="8s"
                repeatCount="indefinite"
                path={routePath}
              />
            </circle>
          </svg>
        </div>
        <p className="eyebrow">AI career planning for students</p>
        <h1 className="hero-title">SkillGPS</h1>
        <p className="hero-tagline">
          Know where you stand. See what you need. Get your plan.
        </p>
        <div className="hero-actions">
          <button
            className="primary hero-primary"
            type="button"
            onClick={startJourney}
          >
            Start my journey
          </button>
          <button
            className="secondary hero-secondary"
            type="button"
            onClick={startDemo}
          >
            Try demo
          </button>
        </div>
      </section>

      {savedProgress && (
        <section className="card welcome-card landing-welcome">
          <div>
            <p className="eyebrow">Welcome back</p>
            <h3>{savedFirstName ? `Hi ${savedFirstName}` : savedRoleName}</h3>
            <p className="muted">
              {savedFirstName ? `${savedRoleName} · ` : ''}
              {savedProgress.coveragePct}% coverage
            </p>
          </div>
          <div className="welcome-actions">
            <button
              className="primary welcome-continue"
              type="button"
              onClick={continueSavedPath}
            >
              Continue my path
            </button>
            <button
              className="secondary welcome-fresh"
              type="button"
              onClick={startFresh}
            >
              Start fresh
            </button>
          </div>
        </section>
      )}
    </main>
  );
}
