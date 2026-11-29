import { useSkillGPS } from '../store.jsx';
import { navigate } from '../router.js';

const STEPS = ['Role', 'Skills', 'Schedule'];

export default function Onboard() {
  const {
    status,
    error,
    roles,
    roleId,
    updateRoleId,
    selected,
    toggleSkill,
    skills,
    hoursPerWeek,
    updateHours,
    weeks,
    updateWeeks,
    onboardStep,
    setOnboardStep,
    analyzePath,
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

  function goBack() {
    if (onboardStep > 1) setOnboardStep(onboardStep - 1);
    else navigate('#/');
  }

  function goNext() {
    if (onboardStep < 3) setOnboardStep(onboardStep + 1);
  }

  return (
    <main className="onboard-page">
      <div className="page-head">
        <p className="eyebrow">Build your route</p>
        <h1>Tell us where you are.</h1>
        <p className="muted">
          Three quick steps, then we map the gap between you and your target
          role.
        </p>
      </div>

      <section className="card wizard-card">
        <div className="wizard-progress" aria-label="Onboarding progress">
          {STEPS.map((label, index) => {
            const step = index + 1;
            return (
              <div
                key={label}
                className={`wizard-step${step === onboardStep ? ' is-active' : ''}${
                  step < onboardStep ? ' is-done' : ''
                }`}
              >
                <span className="wizard-dot">{step}</span>
                <span>{label}</span>
              </div>
            );
          })}
        </div>

        <div className="wizard-track" aria-hidden="true">
          <div
            className="wizard-track-fill"
            style={{ width: `${(onboardStep / 3) * 100}%` }}
          />
        </div>

        <div className="wizard-body">
          {onboardStep === 1 && (
            <>
              <h2 className="wizard-title">What role are you aiming for?</h2>
              <div className="field">
                <label htmlFor="role">Target role</label>
                <select
                  id="role"
                  value={roleId}
                  onChange={(event) => updateRoleId(event.target.value)}
                  required
                >
                  {roles.map((role) => (
                    <option key={role.id} value={role.id}>
                      {role.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="wizard-unsure">
                <button
                  className="discover-link"
                  type="button"
                  onClick={() => navigate('#/discover')}
                >
                  Not sure? Find my path
                </button>
              </div>
            </>
          )}

          {onboardStep === 2 && (
            <>
              <h2 className="wizard-title">What do you already know?</h2>
              <fieldset className="field skill-field">
                <legend>
                  Current skills{' '}
                  <span className="hint">({selected.size} selected)</span>
                </legend>
                <div className="chips">
                  {skills.map((skill) => {
                    const isSelected = selected.has(skill.id);
                    return (
                      <button
                        key={skill.id}
                        type="button"
                        className={`chip chip-select${
                          isSelected ? ' is-selected' : ''
                        }`}
                        aria-pressed={isSelected}
                        onClick={() => toggleSkill(skill.id)}
                      >
                        {skill.name}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            </>
          )}

          {onboardStep === 3 && (
            <>
              <h2 className="wizard-title">How much time can you commit?</h2>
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
                    onChange={(event) => updateHours(Number(event.target.value))}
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
                    onChange={(event) => updateWeeks(Number(event.target.value))}
                  />
                </div>
              </div>
            </>
          )}
        </div>

        <div className="wizard-actions">
          <button
            className="secondary wizard-back"
            type="button"
            onClick={goBack}
          >
            Back
          </button>
          {onboardStep < 3 ? (
            <button
              className="primary wizard-next"
              type="button"
              onClick={goNext}
            >
              Next
            </button>
          ) : (
            <button
              className="primary wizard-next"
              type="button"
              onClick={() =>
                analyzePath({
                  roleId,
                  skills: [...selected],
                  hoursPerWeek,
                  weeks,
                })
              }
            >
              Analyze my path
            </button>
          )}
        </div>
      </section>
    </main>
  );
}
