import { useEffect, useMemo, useState } from 'react';
import SkillGraph from './SkillGraph.jsx';

export default function App() {
  const [roles, setRoles] = useState([]);
  const [skills, setSkills] = useState([]);
  const [roleId, setRoleId] = useState('');
  const [selected, setSelected] = useState(() => new Set());
  const [hoursPerWeek, setHoursPerWeek] = useState(10);
  const [weeks, setWeeks] = useState(12);
  const [result, setResult] = useState(null);
  const [learned, setLearned] = useState(() => new Set());
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      fetch('/api/roles').then((res) => {
        if (!res.ok) throw new Error('Could not load roles');
        return res.json();
      }),
      fetch('/api/skills').then((res) => {
        if (!res.ok) throw new Error('Could not load skills');
        return res.json();
      }),
    ])
      .then(([roleList, skillList]) => {
        if (cancelled) return;
        setRoles(roleList);
        setSkills(skillList);
        setRoleId(roleList[0]?.id ?? '');
        setStatus('ready');
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err.message);
        setStatus('error');
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const nameById = useMemo(
    () => new Map(skills.map((skill) => [skill.id, skill.name])),
    [skills]
  );

  const roleName = roles.find((role) => role.id === roleId)?.name ?? '';

  const requiredIds = useMemo(
    () => (result ? [...result.have, ...result.gap] : []),
    [result]
  );
  const haveIds = useMemo(
    () => requiredIds.filter((id) => learned.has(id)),
    [requiredIds, learned]
  );
  const gapIds = useMemo(
    () => requiredIds.filter((id) => !learned.has(id)),
    [requiredIds, learned]
  );
  const coveragePct = requiredIds.length
    ? Math.round((haveIds.length / requiredIds.length) * 100)
    : 0;

  function toggleSkill(id) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!roleId) return;

    setSubmitting(true);
    setError('');

    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roleId,
          skills: [...selected],
          hoursPerWeek: Number(hoursPerWeek),
          weeks: Number(weeks),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Analysis failed');
      setResult(data);
      setLearned(new Set(data.have));
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  function startOver() {
    setResult(null);
    setLearned(new Set());
    setSelected(new Set());
    setHoursPerWeek(10);
    setWeeks(12);
    setError('');
  }

  return (
    <div className="app">
      <header className="app-header">
        <div className="brand">
          Skill<span>GPS</span>
        </div>
        <p className="tagline">Map your skills. Find your route.</p>
      </header>

      {status === 'loading' && <div className="card notice">Loading your map…</div>}

      {status === 'error' && (
        <div className="card notice error-text" role="alert">
          {error}
        </div>
      )}

      {status === 'ready' && !result && (
        <form className="card form-card" onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="role">Target role</label>
            <select
              id="role"
              value={roleId}
              onChange={(event) => setRoleId(event.target.value)}
              required
            >
              {roles.map((role) => (
                <option key={role.id} value={role.id}>
                  {role.name}
                </option>
              ))}
            </select>
          </div>

          <fieldset className="field skill-field">
            <legend>
              Current skills <span className="hint">({selected.size} selected)</span>
            </legend>
            <div className="chips">
              {skills.map((skill) => {
                const isSelected = selected.has(skill.id);
                return (
                  <button
                    key={skill.id}
                    type="button"
                    className={`chip chip-select${isSelected ? ' is-selected' : ''}`}
                    aria-pressed={isSelected}
                    onClick={() => toggleSkill(skill.id)}
                  >
                    {skill.name}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="slider-grid">
            <div className="field">
              <div className="label-row">
                <label htmlFor="hours">Hours per week</label>
                <span className="value">{hoursPerWeek} hrs</span>
              </div>
              <input
                id="hours"
                type="range"
                min="2"
                max="30"
                step="1"
                value={hoursPerWeek}
                onChange={(event) => setHoursPerWeek(Number(event.target.value))}
              />
            </div>

            <div className="field">
              <div className="label-row">
                <label htmlFor="weeks">Weeks available</label>
                <span className="value">{weeks} wks</span>
              </div>
              <input
                id="weeks"
                type="range"
                min="4"
                max="24"
                step="1"
                value={weeks}
                onChange={(event) => setWeeks(Number(event.target.value))}
              />
            </div>
          </div>

          {error && (
            <p className="error-text" role="alert">
              {error}
            </p>
          )}

          <button className="primary" type="submit" disabled={submitting}>
            {submitting ? 'Analyzing…' : 'Analyze my path'}
          </button>
        </form>
      )}

      {result && (
        <main className="results">
          <section className="card summary-card">
            <div
              className="coverage-circle"
              style={{
                background: `conic-gradient(var(--orange) ${
                  coveragePct * 3.6
                }deg, #f1e7d7 0deg)`,
              }}
              role="img"
              aria-label={`${coveragePct}% skill coverage`}
            >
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

          <section className="card graph-card">
            <SkillGraph
              skills={skills}
              requiredIds={requiredIds}
              learned={learned}
              canReset={learned.size > result.have.length}
              onLearn={(id) =>
                setLearned((prev) => {
                  const next = new Set(prev);
                  next.add(id);
                  return next;
                })
              }
              onReset={() => setLearned(new Set(result.have))}
            />
          </section>

          {!result.roadmap.feasible && (
            <div className="warning" role="alert">
              <strong>This plan won&apos;t fit your timeframe.</strong>
              <span>
                You need about {result.roadmap.totalHours} hours; {hoursPerWeek}{' '}
                hrs/week × {weeks} weeks gives {hoursPerWeek * weeks} hours.
              </span>
            </div>
          )}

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

          <section className="roadmap">
            <div className="section-head">
              <h3>Your roadmap</h3>
              <span className="muted">{result.roadmap.weeks.length} weeks planned</span>
            </div>

            <div className="week-grid">
              {result.roadmap.weeks.map((week) => (
                <article className="week-card" key={week.week}>
                  <div className="week-badge">Week {week.week}</div>
                  {week.skills.length ? (
                    <ul>
                      {week.skills.map((name) => (
                        <li key={name}>{name}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="muted">Review &amp; catch up</p>
                  )}
                </article>
              ))}
            </div>
          </section>

          <button className="secondary" type="button" onClick={startOver}>
            Start over
          </button>
        </main>
      )}
    </div>
  );
}
