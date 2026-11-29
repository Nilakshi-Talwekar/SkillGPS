import { useSkillGPS } from '../../store.jsx';

export default function QuizTab() {
  const {
    quizStatus,
    quizSkills,
    quizSkillIndex,
    quizQuestionIndex,
    quizError,
    quizUpdating,
    currentQuizSkill,
    currentQuizQuestion,
    currentQuizAnswer,
    quizResults,
    needsWorkResults,
    quizNextLabel,
    haveIds,
    startQuiz,
    closeQuiz,
    chooseQuizAnswer,
    nextQuizQuestion,
    updateRoadmapFromQuiz,
  } = useSkillGPS();

  return (
    <div className="tab-stack">
      {quizStatus === 'idle' ? (
        <section className="card verify-card">
          <div className="verify-copy">
            <p className="eyebrow">Skill check</p>
            <p className="muted">
              Prove what you already know and keep your roadmap honest.
            </p>
          </div>
          <button
            className="verify-button"
            type="button"
            onClick={startQuiz}
            disabled={!haveIds.length}
          >
            Verify my skills
          </button>
        </section>
      ) : (
        <section className="card quiz-card">
          <div className="quiz-head">
            <div>
              <p className="eyebrow">Skill check</p>
              <h3>AI skill quiz</h3>
            </div>
            <button
              className="reset-button"
              type="button"
              onClick={closeQuiz}
            >
              Close
            </button>
          </div>

          {quizStatus === 'loading' && (
            <div
              className="quiz-loading"
              role="status"
              aria-label="Loading quiz"
            >
              <p className="muted">Building your quiz…</p>
              <div className="shimmer" />
              <div className="shimmer short" />
            </div>
          )}

          {quizStatus === 'error' && (
            <p className="error-text" role="alert">
              {quizError}
            </p>
          )}

          {quizStatus === 'ready' &&
            currentQuizSkill &&
            currentQuizQuestion && (
              <>
                <div className="quiz-meta">
                  <span>
                    Skill {quizSkillIndex + 1} of {quizSkills.length}
                  </span>
                  <span>
                    Question {quizQuestionIndex + 1} of{' '}
                    {currentQuizSkill.questions.length}
                  </span>
                </div>
                <h3 className="quiz-skill">{currentQuizSkill.skill}</h3>
                <p className="quiz-question">{currentQuizQuestion.q}</p>
                <div className="quiz-options">
                  {currentQuizQuestion.options.map((option, index) => (
                    <button
                      key={`${currentQuizQuestion.q}-${index}`}
                      type="button"
                      className={`quiz-option${
                        currentQuizAnswer === index ? ' is-selected' : ''
                      }`}
                      onClick={() => chooseQuizAnswer(index)}
                    >
                      {option}
                    </button>
                  ))}
                </div>
                <button
                  className="quiz-next"
                  type="button"
                  onClick={nextQuizQuestion}
                  disabled={currentQuizAnswer == null}
                >
                  {quizNextLabel}
                </button>
              </>
            )}

          {quizStatus === 'done' && (
            <>
              <h3 className="quiz-skill">Your results</h3>
              <div className="quiz-results">
                {quizResults.map((result) => (
                  <div className="quiz-result" key={result.skill}>
                    <div>
                      <div className="quiz-result-name">{result.skill}</div>
                      <div className="quiz-score">
                        {result.correct}/{result.total} correct
                      </div>
                    </div>
                    <span
                      className={`quiz-verdict ${
                        result.correct >= 2
                          ? 'is-verified'
                          : 'is-needs-work'
                      }`}
                    >
                      {result.correct >= 2 ? 'Verified' : 'Needs work'}
                    </span>
                  </div>
                ))}
              </div>
              {quizError && (
                <p className="error-text quiz-error" role="alert">
                  {quizError}
                </p>
              )}
              <div className="quiz-actions">
                <button
                  className="primary quiz-update"
                  type="button"
                  onClick={updateRoadmapFromQuiz}
                  disabled={quizUpdating || !needsWorkResults.length}
                >
                  {quizUpdating ? 'Updating…' : 'Update my roadmap'}
                </button>
              </div>
            </>
          )}
        </section>
      )}
    </div>
  );
}
