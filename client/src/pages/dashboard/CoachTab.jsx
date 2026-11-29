import { useSkillGPS } from '../../store.jsx';

export default function CoachTab() {
  const { coach, coachStatus } = useSkillGPS();

  return (
    <div className="tab-stack">
      {coachStatus === 'loading' ? (
        <section className="card coach-card">
          <div className="coach-head">
            <span className="coach-badge">AI Coach</span>
          </div>
          <div
            className="coach-loading"
            role="status"
            aria-label="Loading AI Coach"
          >
            <div className="shimmer" />
            <div className="shimmer short" />
          </div>
        </section>
      ) : coachStatus === 'ready' && coach ? (
        <section className="card coach-card">
          <div className="coach-head">
            <span className="coach-badge">AI Coach</span>
          </div>
          <p className="coach-summary">{coach.summary}</p>
        </section>
      ) : (
        <section className="card notice">
          Coach insights are unavailable right now. Your roadmap is still ready
          to follow.
        </section>
      )}

      {coach?.project && (
        <section className="card project-card">
          <p className="eyebrow">Capstone project</p>
          <h3>{coach.project.title}</h3>
          <p className="project-description">{coach.project.description}</p>
        </section>
      )}
    </div>
  );
}
