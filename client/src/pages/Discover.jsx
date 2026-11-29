import { useSkillGPS } from '../store.jsx';

const INTERESTS = [
  'AI',
  'problem solving',
  'design',
  'building apps',
  'data',
  'maths',
  'cloud',
  'security',
];

export default function Discover() {
  const {
    status,
    error,
    selected,
    interests,
    toggleInterest,
    discoveryStatus,
    discoveryResults,
    discoveryError,
    runDiscovery,
    chooseRoleFromDiscovery,
  } = useSkillGPS();

  if (status === 'loading') {
    return <div className="card notice">Loading your map…</div>;
  }

  if (status === 'error') {
    return (
      <div className="card notice error-text" role="alert">
        {error}
      </div>
    );
  }

  return (
    <main className="discover-page">
      <div className="page-head">
        <p className="eyebrow">Career discovery</p>
        <h1>Find my path</h1>
        <p className="muted">
          Using {selected.size} selected skill
          {selected.size === 1 ? '' : 's'}. Pick a few interests to narrow the
          roles that fit you.
        </p>
      </div>

      <section className="card discovery-card">
        <div className="field interest-field">
          <span className="interest-label">What interests you?</span>
          <div className="chips">
            {INTERESTS.map((interest) => {
              const isSelected = interests.has(interest);
              return (
                <button
                  key={interest}
                  type="button"
                  className={`chip chip-select${
                    isSelected ? ' is-selected' : ''
                  }`}
                  aria-pressed={isSelected}
                  onClick={() => toggleInterest(interest)}
                >
                  {interest}
                </button>
              );
            })}
          </div>
        </div>

        <button
          className="discovery-submit"
          type="button"
          onClick={runDiscovery}
          disabled={discoveryStatus === 'loading'}
        >
          {discoveryStatus === 'loading'
            ? 'Finding matches…'
            : discoveryResults.length
              ? 'Update matches'
              : 'Find my path'}
        </button>

        {discoveryStatus === 'loading' && (
          <div
            className="discovery-loading"
            role="status"
            aria-label="Finding career matches"
          >
            <div className="shimmer" />
            <div className="shimmer short" />
          </div>
        )}

        {discoveryStatus === 'error' && (
          <p className="error-text" role="alert">
            {discoveryError}
          </p>
        )}

        {discoveryStatus === 'ready' && (
          <div className="discovery-results">
            {discoveryResults.map((role) => (
              <article className="discovery-role" key={role.id}>
                <div className="discovery-role-head">
                  <h4>{role.name}</h4>
                  <span className="fit-value">{role.fit}% fit</span>
                </div>
                <div className="fit-bar" aria-hidden="true">
                  <div
                    className="fit-fill"
                    style={{ width: `${role.fit}%` }}
                  />
                </div>
                <p className="discovery-why">{role.why}</p>
                <p className="discovery-meta">
                  {role.matched.length
                    ? `Matched: ${role.matched
                        .slice(0, 4)
                        .join(', ')}${role.matched.length > 4 ? '…' : ''}`
                    : 'No required skills matched yet'}
                  {' · '}
                  {role.missing} to learn
                </p>
                <button
                  className="choose-role"
                  type="button"
                  onClick={() => chooseRoleFromDiscovery(role)}
                >
                  Choose this role
                </button>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
