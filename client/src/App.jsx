import { useEffect, useMemo, useRef, useState } from 'react';
import SkillGraph from './SkillGraph.jsx';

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

const STORAGE_KEY = 'skillgps.progress';

function readSavedProgress() {
  try {
    if (typeof window === 'undefined') return null;
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;

    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object') return null;

    const roleId = typeof data.roleId === 'string' ? data.roleId : '';
    const skills = Array.isArray(data.skills)
      ? [...new Set(data.skills.filter((id) => typeof id === 'string'))]
      : [];
    const learned = Array.isArray(data.learned)
      ? [...new Set(data.learned.filter((id) => typeof id === 'string'))]
      : [];

    if (!roleId && !skills.length && !learned.length) return null;

    const hours = Number(data.hoursPerWeek);
    const savedWeeks = Number(data.weeks);
    const coverage = Number(data.coveragePct);

    return {
      roleId,
      roleName: typeof data.roleName === 'string' ? data.roleName : '',
      skills,
      learned,
      hoursPerWeek: Number.isFinite(hours)
        ? Math.min(30, Math.max(2, Math.round(hours)))
        : 10,
      weeks: Number.isFinite(savedWeeks)
        ? Math.min(24, Math.max(4, Math.round(savedWeeks)))
        : 12,
      coveragePct: Number.isFinite(coverage)
        ? Math.min(100, Math.max(0, Math.round(coverage)))
        : 0,
    };
  } catch {
    return null;
  }
}

function writeSavedProgress(data) {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Storage failures should never break the app.
  }
}

function clearSavedProgress() {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage failures should never break the app.
  }
}

const INITIAL_PROGRESS = readSavedProgress();

export default function App() {
  const [roles, setRoles] = useState([]);
  const [skills, setSkills] = useState([]);
  const [roleId, setRoleId] = useState(INITIAL_PROGRESS?.roleId ?? '');
  const [selected, setSelected] = useState(
    () => new Set(INITIAL_PROGRESS?.skills ?? [])
  );
  const [hoursPerWeek, setHoursPerWeek] = useState(
    INITIAL_PROGRESS?.hoursPerWeek ?? 10
  );
  const [weeks, setWeeks] = useState(INITIAL_PROGRESS?.weeks ?? 12);
  const [result, setResult] = useState(null);
  const [learned, setLearned] = useState(
    () => new Set(INITIAL_PROGRESS?.learned ?? [])
  );
  const [coach, setCoach] = useState(null);
  const [coachStatus, setCoachStatus] = useState('idle');
  const coachRequestId = useRef(0);
  const [quizStatus, setQuizStatus] = useState('idle');
  const [quizSkills, setQuizSkills] = useState([]);
  const [quizSkillIndex, setQuizSkillIndex] = useState(0);
  const [quizQuestionIndex, setQuizQuestionIndex] = useState(0);
  const [quizAnswers, setQuizAnswers] = useState([]);
  const [quizError, setQuizError] = useState('');
  const [quizUpdating, setQuizUpdating] = useState(false);
  const quizRequestId = useRef(0);
  const [discoveryOpen, setDiscoveryOpen] = useState(false);
  const [discoveryStatus, setDiscoveryStatus] = useState('idle');
  const [discoveryResults, setDiscoveryResults] = useState([]);
  const [discoveryError, setDiscoveryError] = useState('');
  const [interests, setInterests] = useState(() => new Set());
  const discoveryRequestId = useRef(0);
  const [prepStatus, setPrepStatus] = useState('idle');
  const [prepData, setPrepData] = useState(null);
  const [prepError, setPrepError] = useState('');
  const [copiedPrepSection, setCopiedPrepSection] = useState('');
  const prepRequestId = useRef(0);
  const copyTimer = useRef(null);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [welcomeOpen, setWelcomeOpen] = useState(Boolean(INITIAL_PROGRESS));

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
        setRoleId((current) => {
          if (current && roleList.some((role) => role.id === current)) {
            return current;
          }
          return roleList[0]?.id ?? '';
        });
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
  const welcomeRoleName = INITIAL_PROGRESS
    ? roles.find((role) => role.id === INITIAL_PROGRESS.roleId)?.name ||
      INITIAL_PROGRESS.roleName ||
      INITIAL_PROGRESS.roleId ||
      'Your saved path'
    : '';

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

  const skillHourById = useMemo(
    () => new Map(skills.map((skill) => [skill.id, Number(skill.hours) || 0])),
    [skills]
  );
  const totalSkillHours = useMemo(
    () =>
      requiredIds.reduce(
        (sum, id) => sum + (skillHourById.get(id) || 0),
        0
      ),
    [requiredIds, skillHourById]
  );
  const completedSkillHours = useMemo(
    () =>
      haveIds.reduce((sum, id) => sum + (skillHourById.get(id) || 0), 0),
    [haveIds, skillHourById]
  );
  const remainingSkillHours = Math.max(
    0,
    totalSkillHours - completedSkillHours
  );
  const hoursProgressPct = totalSkillHours
    ? Math.round((completedSkillHours / totalSkillHours) * 100)
    : 0;
  const finishWeeks =
    hoursPerWeek > 0 ? Math.ceil(remainingSkillHours / hoursPerWeek) : 0;
  const finishLine =
    remainingSkillHours === 0
      ? 'You have completed every required skill hour.'
      : `At ${hoursPerWeek} hrs/week you finish in about ${finishWeeks} week${
          finishWeeks === 1 ? '' : 's'
        }.`;

  const idByName = useMemo(
    () => new Map(skills.map((skill) => [skill.name, skill.id])),
    [skills]
  );

  const quizResults = useMemo(
    () =>
      quizSkills.map((skill, skillIndex) => {
        const answers = quizAnswers[skillIndex] || [];
        const correct = skill.questions.reduce(
          (count, question, questionIndex) =>
            count + (answers[questionIndex] === question.answer ? 1 : 0),
          0
        );
        return { skill: skill.skill, correct, total: skill.questions.length };
      }),
    [quizSkills, quizAnswers]
  );

  const currentQuizSkill = quizSkills[quizSkillIndex];
  const currentQuizQuestion = currentQuizSkill?.questions[quizQuestionIndex];
  const currentQuizAnswer = quizAnswers[quizSkillIndex]?.[quizQuestionIndex];
  const needsWorkResults = quizResults.filter((result) => result.correct < 2);
  const isLastQuizQuestion = currentQuizSkill
    ? quizQuestionIndex + 1 >= currentQuizSkill.questions.length
    : false;
  const isLastQuizSkill = quizSkillIndex + 1 >= quizSkills.length;
  const quizNextLabel = !isLastQuizQuestion
    ? 'Next question'
    : isLastQuizSkill
      ? 'See results'
      : 'Next skill';

  function persistProgress(overrides = {}) {
    const nextRoleId = overrides.roleId ?? roleId;
    const nextSkills = overrides.skills ?? [...selected];
    const nextHours = overrides.hoursPerWeek ?? hoursPerWeek;
    const nextWeeks = overrides.weeks ?? weeks;
    const nextLearned = overrides.learned ?? [...learned];
    const nextCoverage = overrides.coveragePct ?? coveragePct;
    const matchedRole = roles.find((role) => role.id === nextRoleId);
    const nextRoleName =
      overrides.roleName ||
      matchedRole?.name ||
      (nextRoleId === INITIAL_PROGRESS?.roleId
        ? INITIAL_PROGRESS.roleName
        : '') ||
      '';

    writeSavedProgress({
      roleId: nextRoleId,
      roleName: nextRoleName,
      skills: nextSkills,
      hoursPerWeek: nextHours,
      weeks: nextWeeks,
      learned: nextLearned,
      coveragePct: nextCoverage,
    });
  }

  function toggleSkill(id) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
    persistProgress({ skills: [...next], coveragePct: 0 });
  }

  function loadCoach(data, targetRole) {
    const requestId = coachRequestId.current + 1;
    coachRequestId.current = requestId;
    setCoach(null);
    setCoachStatus('loading');

    fetch('/api/coach', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        roleName: targetRole,
        weeks: data.roadmap.weeks,
      }),
    })
      .then((res) => {
        if (!res.ok) throw new Error('Coach unavailable');
        return res.json();
      })
      .then((coachData) => {
        if (requestId !== coachRequestId.current) return;
        setCoach(coachData);
        setCoachStatus('ready');
      })
      .catch(() => {
        if (requestId !== coachRequestId.current) return;
        setCoach(null);
        setCoachStatus('hidden');
      });
  }

  function startQuiz() {
    const names = [
      ...new Set(haveIds.map((id) => nameById.get(id)).filter(Boolean)),
    ].slice(0, 4);

    if (!names.length) return;

    const requestId = quizRequestId.current + 1;
    quizRequestId.current = requestId;
    setQuizStatus('loading');
    setQuizSkills([]);
    setQuizAnswers([]);
    setQuizSkillIndex(0);
    setQuizQuestionIndex(0);
    setQuizError('');

    fetch('/api/quiz', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ skills: names }),
    })
      .then((res) => {
        if (!res.ok) throw new Error('Quiz unavailable');
        return res.json();
      })
      .then((data) => {
        if (requestId !== quizRequestId.current) return;
        if (!Array.isArray(data) || data.length === 0) {
          throw new Error('No quiz available');
        }
        setQuizSkills(data);
        setQuizAnswers(
          data.map((skill) => Array(skill.questions.length).fill(null))
        );
        setQuizStatus('ready');
      })
      .catch(() => {
        if (requestId !== quizRequestId.current) return;
        setQuizStatus('error');
        setQuizError('Could not load the quiz. Please try again.');
      });
  }

  function closeQuiz() {
    quizRequestId.current += 1;
    setQuizStatus('idle');
    setQuizSkills([]);
    setQuizAnswers([]);
    setQuizSkillIndex(0);
    setQuizQuestionIndex(0);
    setQuizError('');
    setQuizUpdating(false);
  }

  function chooseQuizAnswer(optionIndex) {
    setQuizAnswers((prev) =>
      prev.map((answers, index) =>
        index === quizSkillIndex
          ? answers.map((answer, questionIndex) =>
              questionIndex === quizQuestionIndex ? optionIndex : answer
            )
          : answers
      )
    );
  }

  function nextQuizQuestion() {
    if (!currentQuizSkill || currentQuizAnswer == null) return;

    if (quizQuestionIndex + 1 < currentQuizSkill.questions.length) {
      setQuizQuestionIndex(quizQuestionIndex + 1);
    } else if (quizSkillIndex + 1 < quizSkills.length) {
      setQuizSkillIndex(quizSkillIndex + 1);
      setQuizQuestionIndex(0);
    } else {
      const verifiedIds = quizResults
        .filter((result) => result.correct >= 2)
        .map((result) => idByName.get(result.skill))
        .filter(Boolean);
      const nextLearned = new Set(learned);
      for (const id of verifiedIds) nextLearned.add(id);
      const covered = requiredIds.filter((id) => nextLearned.has(id)).length;
      const nextCoverage = requiredIds.length
        ? Math.round((covered / requiredIds.length) * 100)
        : 0;

      setLearned(nextLearned);
      persistProgress({
        learned: [...nextLearned],
        coveragePct: nextCoverage,
      });
      setQuizStatus('done');
    }
  }

  async function updateRoadmapFromQuiz() {
    if (!needsWorkResults.length) return;

    const idsToRemove = new Set(
      needsWorkResults
        .map((result) => idByName.get(result.skill))
        .filter(Boolean)
    );
    const remainingIds = haveIds.filter((id) => !idsToRemove.has(id));

    setQuizUpdating(true);
    setQuizError('');

    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roleId,
          skills: remainingIds,
          hoursPerWeek: Number(hoursPerWeek),
          weeks: Number(weeks),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Update failed');

      setResult(data);
      setLearned(new Set(data.have));
      setSelected(new Set(data.have));
      persistProgress({
        roleId,
        skills: [...data.have],
        learned: [...data.have],
        hoursPerWeek: Number(hoursPerWeek),
        weeks: Number(weeks),
        coveragePct: data.coveragePct,
      });
      resetPrep();
      closeQuiz();
      loadCoach(data, roleName);
    } catch {
      setQuizError('Could not update your roadmap. Please try again.');
    } finally {
      setQuizUpdating(false);
    }
  }

  function toggleInterest(interest) {
    setInterests((prev) => {
      const next = new Set(prev);
      if (next.has(interest)) next.delete(interest);
      else next.add(interest);
      return next;
    });
  }

  function runDiscovery() {
    const requestId = discoveryRequestId.current + 1;
    discoveryRequestId.current = requestId;
    setDiscoveryOpen(true);
    setDiscoveryStatus('loading');
    setDiscoveryError('');
    setDiscoveryResults([]);

    fetch('/api/discover', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        skills: [...selected],
        interests: [...interests],
      }),
    })
      .then((res) => {
        if (!res.ok) throw new Error('Discovery unavailable');
        return res.json();
      })
      .then((data) => {
        if (requestId !== discoveryRequestId.current) return;
        if (!Array.isArray(data)) throw new Error('Invalid discovery response');
        setDiscoveryResults(data);
        setDiscoveryStatus('ready');
      })
      .catch(() => {
        if (requestId !== discoveryRequestId.current) return;
        setDiscoveryResults([]);
        setDiscoveryStatus('error');
        setDiscoveryError('Could not load matches. Please try again.');
      });
  }

  function closeDiscovery() {
    discoveryRequestId.current += 1;
    setDiscoveryOpen(false);
    setDiscoveryStatus('idle');
    setDiscoveryResults([]);
    setDiscoveryError('');
  }

  function chooseRoleFromDiscovery(role) {
    setRoleId(role.id);
    discoveryRequestId.current += 1;
    setDiscoveryOpen(false);
    setDiscoveryStatus('idle');
    setDiscoveryResults([]);
    runAnalysis(role.id);
  }

  function resetPrep() {
    prepRequestId.current += 1;
    setPrepStatus('idle');
    setPrepData(null);
    setPrepError('');
    setCopiedPrepSection('');
    if (copyTimer.current) {
      clearTimeout(copyTimer.current);
      copyTimer.current = null;
    }
  }

  function generatePrep() {
    const skillsForPrep = [
      ...new Set(haveIds.map((id) => nameById.get(id)).filter(Boolean)),
    ];
    const requestId = prepRequestId.current + 1;
    prepRequestId.current = requestId;
    setPrepStatus('loading');
    setPrepData(null);
    setPrepError('');
    setCopiedPrepSection('');

    fetch('/api/prep', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ roleName, skills: skillsForPrep }),
    })
      .then((res) => {
        if (!res.ok) throw new Error('Prep unavailable');
        return res.json();
      })
      .then((data) => {
        if (requestId !== prepRequestId.current) return;
        setPrepData(data);
        setPrepStatus('ready');
      })
      .catch(() => {
        if (requestId !== prepRequestId.current) return;
        setPrepStatus('error');
        setPrepError('Could not generate your prep kit. Please try again.');
      });
  }

  async function copyPrepSection(section, text) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedPrepSection(section);
      if (copyTimer.current) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopiedPrepSection(''), 1500);
    } catch {
      setCopiedPrepSection('');
    }
  }

  async function runAnalysis(targetRoleId, options = {}) {
    if (!targetRoleId) return;

    const targetSkills = Array.isArray(options.skills)
      ? options.skills
      : [...selected];
    const targetHours = Number(options.hoursPerWeek ?? hoursPerWeek);
    const targetWeeks = Number(options.weeks ?? weeks);
    const targetRoleName =
      roles.find((role) => role.id === targetRoleId)?.name ??
      options.roleName ??
      targetRoleId;

    setSubmitting(true);
    setError('');
    setWelcomeOpen(false);
    setDiscoveryOpen(false);
    resetPrep();
    setRoleId(targetRoleId);
    setSelected(new Set(targetSkills));
    setHoursPerWeek(targetHours);
    setWeeks(targetWeeks);

    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roleId: targetRoleId,
          skills: targetSkills,
          hoursPerWeek: targetHours,
          weeks: targetWeeks,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Analysis failed');

      const required = [...data.have, ...data.gap];
      const requiredSet = new Set(required);
      const nextLearned = new Set(data.have);
      for (const id of options.learnedIds ?? []) {
        if (requiredSet.has(id)) nextLearned.add(id);
      }
      const covered = required.filter((id) => nextLearned.has(id)).length;
      const nextCoverage = required.length
        ? Math.round((covered / required.length) * 100)
        : 0;

      setResult(data);
      setLearned(nextLearned);
      persistProgress({
        roleId: targetRoleId,
        roleName: targetRoleName,
        skills: targetSkills,
        hoursPerWeek: targetHours,
        weeks: targetWeeks,
        learned: [...nextLearned],
        coveragePct: nextCoverage,
      });
      loadCoach(data, targetRoleName);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    runAnalysis(roleId);
  }

  function markSkillLearned(id) {
    if (learned.has(id)) return;
    const next = new Set(learned);
    next.add(id);
    setLearned(next);
    const covered = requiredIds.filter((skillId) => next.has(skillId)).length;
    const nextCoverage = requiredIds.length
      ? Math.round((covered / requiredIds.length) * 100)
      : 0;
    persistProgress({ learned: [...next], coveragePct: nextCoverage });
  }

  function resetLearnedSkills() {
    if (!result) return;
    const next = new Set(result.have);
    setLearned(next);
    const covered = requiredIds.filter((id) => next.has(id)).length;
    const nextCoverage = requiredIds.length
      ? Math.round((covered / requiredIds.length) * 100)
      : 0;
    persistProgress({ learned: [...next], coveragePct: nextCoverage });
  }

  function continueSavedPath() {
    if (!INITIAL_PROGRESS) return;
    const savedRoleId = INITIAL_PROGRESS.roleId || roles[0]?.id || '';
    runAnalysis(savedRoleId, {
      skills: INITIAL_PROGRESS.skills,
      hoursPerWeek: INITIAL_PROGRESS.hoursPerWeek,
      weeks: INITIAL_PROGRESS.weeks,
      learnedIds: INITIAL_PROGRESS.learned,
      roleName: INITIAL_PROGRESS.roleName,
    });
  }

  function startFresh() {
    clearSavedProgress();
    setWelcomeOpen(false);
    startOver();
    setRoleId(roles[0]?.id ?? '');
  }

  function startOver() {
    clearSavedProgress();
    setWelcomeOpen(false);
    coachRequestId.current += 1;
    setCoach(null);
    setCoachStatus('idle');
    closeQuiz();
    closeDiscovery();
    resetPrep();
    setInterests(new Set());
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

      {welcomeOpen && INITIAL_PROGRESS && (
        <section className="card welcome-card">
          <div>
            <p className="eyebrow">Welcome back</p>
            <h3>{welcomeRoleName}</h3>
            <p className="muted">{INITIAL_PROGRESS.coveragePct}% coverage</p>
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

      {status === 'loading' && <div className="card notice">Loading your map…</div>}

      {status === 'error' && (
        <div className="card notice error-text" role="alert">
          {error}
        </div>
      )}

      {status === 'ready' && !result && (
        <>
          <form className="card form-card" onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="role">Target role</label>
            <select
              id="role"
              value={roleId}
              onChange={(event) => {
                const nextRoleId = event.target.value;
                setRoleId(nextRoleId);
                persistProgress({ roleId: nextRoleId, coveragePct: 0 });
              }}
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
                onChange={(event) => {
                  const value = Number(event.target.value);
                  setHoursPerWeek(value);
                  persistProgress({ hoursPerWeek: value });
                }}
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
                onChange={(event) => {
                  const value = Number(event.target.value);
                  setWeeks(value);
                  persistProgress({ weeks: value });
                }}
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

          <div className="discover-entry">
            <button
              className="discover-link"
              type="button"
              onClick={runDiscovery}
            >
              Not sure of your goal? Find my path
            </button>
          </div>
        </form>

        {discoveryOpen && (
          <section className="card discovery-card">
            <div className="discovery-head">
              <div>
                <p className="eyebrow">Career discovery</p>
                <h3>Find my path</h3>
                <p className="muted">
                  Using {selected.size} selected skill
                  {selected.size === 1 ? '' : 's'}. Pick a few interests to
                  refine the matches.
                </p>
              </div>
              <button
                className="reset-button"
                type="button"
                onClick={closeDiscovery}
              >
                Close
              </button>
            </div>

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
                      disabled={submitting}
                    >
                      Choose this role
                    </button>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
        </>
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

          {(coachStatus === 'loading' || (coachStatus === 'ready' && coach)) && (
            <section className="card coach-card">
              <div className="coach-head">
                <span className="coach-badge">AI Coach</span>
              </div>
              {coachStatus === 'loading' ? (
                <div
                  className="coach-loading"
                  role="status"
                  aria-label="Loading AI Coach"
                >
                  <div className="shimmer" />
                  <div className="shimmer short" />
                </div>
              ) : (
                <p className="coach-summary">{coach.summary}</p>
              )}
            </section>
          )}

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

          <section className="card graph-card">
            <SkillGraph
              skills={skills}
              requiredIds={requiredIds}
              learned={learned}
              canReset={learned.size > result.have.length}
              onLearn={markSkillLearned}
              onReset={resetLearnedSkills}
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
                onClick={generatePrep}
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

          {coach?.project && (
            <section className="card project-card">
              <p className="eyebrow">Capstone project</p>
              <h3>{coach.project.title}</h3>
              <p className="project-description">{coach.project.description}</p>
            </section>
          )}

          <button className="secondary" type="button" onClick={startOver}>
            Start over
          </button>
        </main>
      )}
    </div>
  );
}
