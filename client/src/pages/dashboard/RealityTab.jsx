import { useEffect, useRef, useState } from 'react';
import { useSkillGPS } from '../../store.jsx';

const MIN_HOURS = 2;
const MAX_HOURS = 30;

export default function RealityTab() {
  const { roleId, haveIds, hoursPerWeek } = useSkillGPS();
  const [simHours, setSimHours] = useState(hoursPerWeek);
  const [data, setData] = useState(null);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const requestId = useRef(0);

  useEffect(() => {
    const currentRequest = requestId.current + 1;
    requestId.current = currentRequest;
    setStatus('loading');
    setError('');

    const timer = setTimeout(() => {
      fetch('/api/reality', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roleId,
          skills: [...haveIds],
          hoursPerWeek: Number(simHours),
        }),
      })
        .then((res) => {
          if (!res.ok) throw new Error('Reality check unavailable');
          return res.json();
        })
        .then((json) => {
          if (currentRequest !== requestId.current) return;
          setData(json);
          setStatus('ready');
        })
        .catch(() => {
          if (currentRequest !== requestId.current) return;
          setStatus('error');
          setError('Could not run the reality check. Please try again.');
        });
    }, 300);

    return () => clearTimeout(timer);
  }, [roleId, haveIds, simHours, retry]);

  if (status === 'loading' && !data) {
    return (
      <div className="tab-stack">
        <section
          className="card reality-loading"
          role="status"
          aria-label="Running reality check"
        >
          <div className="shimmer" />
          <div className="shimmer short" />
          <div className="shimmer" />
        </section>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="tab-stack">
        <section className="card">
          <p className="error-text" role="alert">
            {error}
          </p>
          <button
            className="secondary"
            type="button"
            onClick={() => setRetry((value) => value + 1)}
          >
            Try again
          </button>
        </section>
      </div>
    );
  }

  if (!data) return null;

  const chain = data.criticalPath?.chain ?? [];
  const bottleneck = data.criticalPath?.bottleneck;
  const sliderPct =
    ((simHours - MIN_HOURS) / (MAX_HOURS - MIN_HOURS)) * 100;

  return (
    <div className="tab-stack reality-tab">
      <section className="card reality-card">
        <div className="reality-card-head">
          <div>
            <p className="eyebrow">Critical path</p>
            <h3>
              {chain.length ? `${chain.length} skills` : 'No remaining skills'}
            </h3>
          </div>
          {data.criticalPath?.hours > 0 && (
            <span className="reality-pill">{data.criticalPath.hours} hrs</span>
          )}
        </div>

        {chain.length ? (
          <div className="reality-chain-scroll">
            <div className="reality-chain">
              {chain.map((skill, index) => (
                <div className="reality-chain-step" key={`${skill}-${index}`}>
                  {index > 0 && (
                    <span className="reality-link" aria-hidden="true" />
                  )}
                  <div
                    className={`reality-node${
                      skill === bottleneck ? ' is-bottleneck' : ''
                    }`}
                  >
                    <span>{skill}</span>
                    {skill === bottleneck && (
                      <span className="reality-bottleneck-label">
                        Bottleneck
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <p className="muted">
            You have covered every required skill for this role.
          </p>
        )}
      </section>

      <section className="card reality-whatif">
        <div className="reality-weeks">
          <p className="eyebrow">What if?</p>
          <div className="reality-weeks-row">
            <span className="reality-weeks-value" key={data.finishWeeks}>
              {data.finishWeeks}
            </span>
            <span className="reality-weeks-unit">weeks</span>
          </div>
          <p className="muted">
            ≈ {data.weeksNeeded} weeks at {simHours} hrs/week
          </p>
          {status === 'loading' && (
            <span className="reality-updating">Updating…</span>
          )}
        </div>

        <div className="reality-slider-wrap">
          <div className="label-row">
            <label htmlFor="reality-hours">Hours per week</label>
            <span className="value">{simHours} hrs</span>
          </div>
          <input
            id="reality-hours"
            className="reality-slider"
            type="range"
            min={MIN_HOURS}
            max={MAX_HOURS}
            step="1"
            value={simHours}
            onChange={(event) => setSimHours(Number(event.target.value))}
            style={{ '--value-pct': `${sliderPct}%` }}
          />
        </div>
      </section>

      <section className="card reality-compare">
        <div className="reality-card-head">
          <div>
            <p className="eyebrow">Plan comparison</p>
            <h3>Full plan vs Fast track</h3>
          </div>
          <span className="reality-pill">{data.coverage}% covered</span>
        </div>

        <div className="reality-columns">
          <div className="reality-plan is-full">
            <p className="reality-plan-label">Full plan</p>
            <div className="reality-plan-number">
              {data.totalHours}
              <span>hrs</span>
            </div>
            <p className="muted">{data.finishWeeks} weeks</p>
          </div>

          <div className="reality-plan is-fast">
            <p className="reality-plan-label">Fast track</p>
            <div className="reality-plan-number">
              {data.fastTrack.hours}
              <span>hrs</span>
            </div>
            <p className="muted">{data.fastTrack.weeks} weeks</p>
            {data.fastTrack.skills.length > 0 && (
              <p className="reality-fast-skills">
                {data.fastTrack.skills.join(' · ')}
              </p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
