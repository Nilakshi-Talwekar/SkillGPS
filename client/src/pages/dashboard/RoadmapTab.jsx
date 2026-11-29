import { useSkillGPS } from '../../store.jsx';

export default function RoadmapTab() {
  const { result, hoursPerWeek, weeks, coach } = useSkillGPS();

  return (
    <div className="tab-stack">
      {!result.roadmap.feasible && (
        <div className="warning" role="alert">
          <strong>This plan won&apos;t fit your timeframe.</strong>
          <span>
            You need about {result.roadmap.totalHours} hours; {hoursPerWeek}{' '}
            hrs/week × {weeks} weeks gives {hoursPerWeek * weeks} hours.
          </span>
        </div>
      )}

      <section className="roadmap">
        <div className="section-head">
          <h3>Your roadmap</h3>
          <span className="muted">
            {result.roadmap.weeks.length} weeks planned
          </span>
        </div>

        <div className="week-grid">
          {result.roadmap.weeks.map((week, index) => (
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
              {coach?.weeks?.[index]?.why && (
                <p className="week-why">{coach.weeks[index].why}</p>
              )}
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
