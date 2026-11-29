import { useSkillGPS } from '../../store.jsx';

export default function OverviewTab() {
  const {
    result,
    profile,
    coveragePct,
    roleName,
    haveIds,
    requiredIds,
    nameById,
    gapIds,
    completedSkillHours,
    totalSkillHours,
    hoursProgressPct,
    finishLine,
  } = useSkillGPS();

  const firstName = profile.name.trim().split(/\s+/)[0];
  const ringRadius = 52;
  const ringLength = 2 * Math.PI * ringRadius;
  const ringOffset = ringLength * (1 - coveragePct / 100);

  return (
    <div className="tab-stack">
      {firstName && (
        <section className="card greeting-card">
          <p className="eyebrow">Mission control</p>
          <h2 className="greeting-title">
            Hi <span className="gradient-name">{firstName}</span>
          </h2>
          <p className="muted">
            {[profile.goal, profile.stage].filter(Boolean).join(' · ') ||
              'Your personalised route is ready.'}
          </p>
        </section>
      )}

      <section className="card summary-card">
        <div className="coverage-circle">
          <svg
            className="coverage-ring"
            viewBox="0 0 120 120"
            role="img"
            aria-label={`${coveragePct}% skill coverage`}
          >
            <defs>
              <linearGradient
                id="coverage-gradient"
                x1="0"
                y1="0"
                x2="1"
                y2="1"
              >
                <stop offset="0%" stopColor="#ff8a1f" />
                <stop offset="100%" stopColor="#2dd4bf" />
              </linearGradient>
            </defs>
            <circle
              className="coverage-track"
              cx="60"
              cy="60"
              r={ringRadius}
            />
            <circle
              className="coverage-progress"
              cx="60"
              cy="60"
              r={ringRadius}
              stroke="url(#coverage-gradient)"
              style={{
                '--ring-length': ringLength,
                '--ring-offset': ringOffset,
              }}
            />
          </svg>
          <div className="coverage-inner">
            <span className="coverage-value">{coveragePct}%</span>
            <span className="coverage-label">coverage</span>
          </div>
        </div>

        <div className="summary-copy">
          <p className="eyebrow">Your path to</p>
          <h2>{roleName}</h2>
          <p className="muted">
            {haveIds.length} of {requiredIds.length} required skills covered ·{' '}
            {result.roadmap.totalHours} learning hours
          </p>
        </div>
      </section>

      <section className="card progress-card">
        <div className="progress-head">
          <div>
            <p className="eyebrow">Your progress</p>
            <h3>Skills and hours</h3>
          </div>
          <span className="progress-pct">{coveragePct}%</span>
        </div>

        <div className="progress-row">
          <div className="progress-label">
            <span>Skills learned</span>
            <span>
              {haveIds.length} / {requiredIds.length}
            </span>
          </div>
          <div className="progress-bar" aria-hidden="true">
            <div
              className="progress-fill"
              style={{ width: `${coveragePct}%` }}
            />
          </div>
        </div>

        <div className="progress-row">
          <div className="progress-label">
            <span>Hours completed</span>
            <span>
              {completedSkillHours} / {totalSkillHours}
            </span>
          </div>
          <div className="progress-bar" aria-hidden="true">
            <div
              className="progress-fill is-hours"
              style={{ width: `${hoursProgressPct}%` }}
            />
          </div>
        </div>

        <p className="progress-finish">{finishLine}</p>
      </section>

      <div className="grid-two">
        <section className="card">
          <h3>You have</h3>
          {haveIds.length ? (
            <div className="chips">
              {haveIds.map((id) => (
                <span key={id} className="chip chip-have">
                  {nameById.get(id) ?? id}
                </span>
              ))}
            </div>
          ) : (
            <p className="muted">Nothing yet — that&apos;s okay.</p>
          )}
        </section>

        <section className="card">
          <h3>You need</h3>
          {gapIds.length ? (
            <div className="chips">
              {gapIds.map((id) => (
                <span key={id} className="chip chip-need">
                  {nameById.get(id) ?? id}
                </span>
              ))}
            </div>
          ) : (
            <p className="muted">No gaps — you&apos;re ready for this role.</p>
          )}
        </section>
      </div>
    </div>
  );
}
