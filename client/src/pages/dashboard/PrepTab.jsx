import { useSkillGPS } from '../../store.jsx';

function PrepSection({ id, title, text, copied, onCopy, children }) {
  return (
    <section className="prep-section">
      <div className="prep-section-head">
        <h4>{title}</h4>
        <button
          className="copy-button"
          type="button"
          onClick={() => onCopy(id, text)}
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      {children}
    </section>
  );
}

export default function PrepTab() {
  const {
    prepStatus,
    prepData,
    prepError,
    copiedPrepSection,
    generatePrep,
    copyPrepSection,
  } = useSkillGPS();

  return (
    <div className="tab-stack">
      <section className="card prep-card">
        <div className="prep-head">
          <div>
            <p className="eyebrow">Opportunity prep</p>
            <h3>Prepare for opportunities</h3>
            <p className="muted">
              Interview questions, resume bullets, and a pitch built from your
              skills.
            </p>
          </div>
          <button
            className="prep-button"
            type="button"
            onClick={() => generatePrep(prepStatus === 'ready')}
            disabled={prepStatus === 'loading'}
          >
            {prepStatus === 'loading'
              ? 'Generating…'
              : prepStatus === 'ready'
                ? 'Regenerate prep kit'
                : 'Generate my prep kit'}
          </button>
        </div>

        {prepStatus === 'loading' && (
          <div
            className="prep-loading"
            role="status"
            aria-label="Generating prep kit"
          >
            <div className="shimmer" />
            <div className="shimmer short" />
            <div className="shimmer" />
          </div>
        )}

        {prepStatus === 'error' && (
          <p className="error-text" role="alert">
            {prepError}
          </p>
        )}

        {prepStatus === 'ready' && prepData && (
          <div className="prep-sections">
            <PrepSection
              id="interview"
              title="Interview questions"
              text={prepData.interviewQuestions.join('\n')}
              copied={copiedPrepSection === 'interview'}
              onCopy={copyPrepSection}
            >
              <ul className="prep-list">
                {prepData.interviewQuestions.map((question, index) => (
                  <li key={`${question}-${index}`}>{question}</li>
                ))}
              </ul>
            </PrepSection>

            <PrepSection
              id="resume"
              title="Resume bullets"
              text={prepData.resumeBullets.join('\n')}
              copied={copiedPrepSection === 'resume'}
              onCopy={copyPrepSection}
            >
              <ul className="prep-list">
                {prepData.resumeBullets.map((bullet, index) => (
                  <li key={`${bullet}-${index}`}>{bullet}</li>
                ))}
              </ul>
            </PrepSection>

            <PrepSection
              id="pitch"
              title="Elevator pitch"
              text={prepData.elevatorPitch}
              copied={copiedPrepSection === 'pitch'}
              onCopy={copyPrepSection}
            >
              <p className="prep-pitch">{prepData.elevatorPitch}</p>
            </PrepSection>
          </div>
        )}
      </section>
    </div>
  );
}
