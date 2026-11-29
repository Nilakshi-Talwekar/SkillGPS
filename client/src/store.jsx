import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { navigate } from './router.js';

const STORAGE_KEY = 'skillgps.progress';

const DEFAULT_PROFILE = {
  name: '',
  stage: '',
  goal: '',
  learningStyle: '',
};

function normalizeProfile(profile) {
  if (!profile || typeof profile !== 'object') return { ...DEFAULT_PROFILE };

  return {
    name: typeof profile.name === 'string' ? profile.name.slice(0, 80) : '',
    stage: typeof profile.stage === 'string' ? profile.stage : '',
    goal: typeof profile.goal === 'string' ? profile.goal : '',
    learningStyle:
      typeof profile.learningStyle === 'string' ? profile.learningStyle : '',
  };
}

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
    const profile = normalizeProfile(data.profile);
    const hasProfile = Object.values(profile).some(Boolean);

    if (!roleId && !skills.length && !learned.length && !hasProfile) return null;

    const hours = Number(data.hoursPerWeek);
    const savedWeeks = Number(data.weeks);
    const coverage = Number(data.coveragePct);

    return {
      roleId,
      roleName: typeof data.roleName === 'string' ? data.roleName : '',
      skills,
      learned,
      profile,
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

const SkillGPSContext = createContext(null);

export function useSkillGPS() {
  const context = useContext(SkillGPSContext);
  if (!context) {
    throw new Error('useSkillGPS must be used inside SkillGPSProvider');
  }
  return context;
}

export function SkillGPSProvider({ children }) {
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
  const [analysisStatus, setAnalysisStatus] = useState('idle');
  const [analysisError, setAnalysisError] = useState('');
  const [onboardStep, setOnboardStep] = useState(1);
  const [savedProgress, setSavedProgress] = useState(INITIAL_PROGRESS);
  const [profile, setProfile] = useState(() => ({
    ...DEFAULT_PROFILE,
    ...(INITIAL_PROGRESS?.profile ?? {}),
  }));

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

  const profileForApi = useMemo(() => {
    const name = profile.name.trim();
    if (!name && !profile.stage && !profile.goal && !profile.learningStyle) {
      return null;
    }
    return {
      name,
      stage: profile.stage,
      goal: profile.goal,
      learningStyle: profile.learningStyle,
    };
  }, [profile]);

  function persistProgress(overrides = {}) {
    const nextRoleId = overrides.roleId ?? roleId;
    const nextSkills = overrides.skills ?? [...selected];
    const nextHours = overrides.hoursPerWeek ?? hoursPerWeek;
    const nextWeeks = overrides.weeks ?? weeks;
    const nextLearned = overrides.learned ?? [...learned];
    const nextCoverage =
      overrides.coveragePct ??
      (result ? coveragePct : savedProgress?.coveragePct ?? coveragePct);
    const nextProfile = overrides.profile ?? profile;
    const matchedRole = roles.find((role) => role.id === nextRoleId);
    const nextRoleName =
      overrides.roleName ||
      matchedRole?.name ||
      (nextRoleId === INITIAL_PROGRESS?.roleId
        ? INITIAL_PROGRESS.roleName
        : '') ||
      '';

    const data = {
      roleId: nextRoleId,
      roleName: nextRoleName,
      skills: nextSkills,
      hoursPerWeek: nextHours,
      weeks: nextWeeks,
      learned: nextLearned,
      coveragePct: nextCoverage,
      profile: nextProfile,
    };

    writeSavedProgress(data);
    setSavedProgress(data);
  }

  function updateProfile(patch) {
    const next = { ...profile, ...patch };
    setProfile(next);
    persistProgress({ profile: next });
  }

  function updateRoleId(nextRoleId) {
    setRoleId(nextRoleId);
    persistProgress({ roleId: nextRoleId, coveragePct: 0 });
  }

  function toggleSkill(id) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
    persistProgress({ skills: [...next], coveragePct: 0 });
  }

  function updateHours(value) {
    setHoursPerWeek(value);
    persistProgress({ hoursPerWeek: value });
  }

  function updateWeeks(value) {
    setWeeks(value);
    persistProgress({ weeks: value });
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
        ...(profileForApi ? { profile: profileForApi } : {}),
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
      body: JSON.stringify({
        skills: names,
        ...(profileForApi ? { profile: profileForApi } : {}),
      }),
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
      setAnalysisStatus('ready');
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
    setDiscoveryStatus('loading');
    setDiscoveryError('');
    setDiscoveryResults([]);

    fetch('/api/discover', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        skills: [...selected],
        interests: [...interests],
        ...(profileForApi ? { profile: profileForApi } : {}),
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

  function chooseRoleFromDiscovery(role) {
    updateRoleId(role.id);
    setOnboardStep(2);
    navigate('#/onboard');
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

  function generatePrep(fresh = false) {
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
      body: JSON.stringify({
        roleName,
        skills: skillsForPrep,
        ...(fresh ? { fresh: true } : {}),
        ...(profileForApi ? { profile: profileForApi } : {}),
      }),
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

  async function analyzePath(options = {}) {
    const targetRoleId = options.roleId ?? roleId;
    if (!targetRoleId) {
      setAnalysisError('Choose a target role first.');
      setAnalysisStatus('error');
      navigate('#/analyzing');
      return;
    }

    const targetSkills = Array.isArray(options.skills)
      ? options.skills
      : [...selected];
    const targetHours = Number(options.hoursPerWeek ?? hoursPerWeek);
    const targetWeeks = Number(options.weeks ?? weeks);
    const targetRoleName =
      roles.find((role) => role.id === targetRoleId)?.name ??
      options.roleName ??
      targetRoleId;

    setAnalysisStatus('loading');
    setAnalysisError('');
    setError('');
    resetPrep();
    closeQuiz();
    setRoleId(targetRoleId);
    setSelected(new Set(targetSkills));
    setHoursPerWeek(targetHours);
    setWeeks(targetWeeks);
    navigate('#/analyzing');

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
      setAnalysisStatus('ready');
    } catch (err) {
      setAnalysisError(err.message);
      setAnalysisStatus('error');
    }
  }

  function startDemo() {
    const demoRoleId = 'full-stack-developer';
    const demoSkills = ['html', 'css', 'javascript'];
    setRoleId(demoRoleId);
    setSelected(new Set(demoSkills));
    setHoursPerWeek(10);
    setWeeks(12);
    setOnboardStep(4);
    analyzePath({
      roleId: demoRoleId,
      skills: demoSkills,
      hoursPerWeek: 10,
      weeks: 12,
    });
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
    if (!savedProgress) return;
    const savedRoleId =
      savedProgress.roleId || roles[0]?.id || '';
    analyzePath({
      roleId: savedRoleId,
      skills: savedProgress.skills,
      hoursPerWeek: savedProgress.hoursPerWeek,
      weeks: savedProgress.weeks,
      learnedIds: savedProgress.learned,
      roleName: savedProgress.roleName,
    });
  }

  function resetSession() {
    clearSavedProgress();
    setSavedProgress(null);
    setProfile({ ...DEFAULT_PROFILE });
    coachRequestId.current += 1;
    setCoach(null);
    setCoachStatus('idle');
    closeQuiz();
    discoveryRequestId.current += 1;
    setDiscoveryStatus('idle');
    setDiscoveryResults([]);
    setDiscoveryError('');
    setInterests(new Set());
    resetPrep();
    setResult(null);
    setLearned(new Set());
    setSelected(new Set());
    setHoursPerWeek(10);
    setWeeks(12);
    setError('');
    setAnalysisStatus('idle');
    setAnalysisError('');
    setOnboardStep(1);
  }

  function startOver() {
    resetSession();
    navigate('#/onboard');
  }

  function startFresh() {
    resetSession();
    setRoleId(roles[0]?.id ?? '');
    navigate('#/');
  }

  function startJourney() {
    setOnboardStep(1);
    navigate('#/onboard');
  }

  const value = {
    roles,
    skills,
    profile,
    updateProfile,
    roleId,
    updateRoleId,
    selected,
    toggleSkill,
    hoursPerWeek,
    updateHours,
    weeks,
    updateWeeks,
    result,
    learned,
    nameById,
    roleName,
    requiredIds,
    haveIds,
    gapIds,
    coveragePct,
    totalSkillHours,
    completedSkillHours,
    hoursProgressPct,
    finishLine,
    status,
    error,
    analysisStatus,
    analysisError,
    onboardStep,
    setOnboardStep,
    savedProgress,
    startJourney,
    startDemo,
    analyzePath,
    continueSavedPath,
    startFresh,
    startOver,
    coach,
    coachStatus,
    quizStatus,
    quizSkills,
    quizSkillIndex,
    quizQuestionIndex,
    quizAnswers,
    quizError,
    quizUpdating,
    currentQuizSkill,
    currentQuizQuestion,
    currentQuizAnswer,
    quizResults,
    needsWorkResults,
    quizNextLabel,
    startQuiz,
    closeQuiz,
    chooseQuizAnswer,
    nextQuizQuestion,
    updateRoadmapFromQuiz,
    interests,
    toggleInterest,
    discoveryStatus,
    discoveryResults,
    discoveryError,
    runDiscovery,
    chooseRoleFromDiscovery,
    prepStatus,
    prepData,
    prepError,
    copiedPrepSection,
    generatePrep,
    copyPrepSection,
    markSkillLearned,
    resetLearnedSkills,
  };

  return (
    <SkillGPSContext.Provider value={value}>
      {children}
    </SkillGPSContext.Provider>
  );
}
