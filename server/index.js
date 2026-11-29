import 'dotenv/config';
import express from 'express';
import { getDb } from './db.js';
import {
  roles,
  skills,
  requiredSkills,
  gap,
  roadmap,
  discoverRoles,
  criticalPath,
  topologicalSort,
} from './graph.js';
import { llm } from './llm.js';

const skillById = new Map(skills.map((skill) => [skill.id, skill]));

const COACH_TIMEOUT_MS = 20000;
const QUIZ_TIMEOUT_MS = 20000;
const DISCOVER_TIMEOUT_MS = 20000;
const PREP_TIMEOUT_MS = 20000;

function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('LLM request timed out')), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function weekLabel(week) {
  if (typeof week === 'number') return `Week ${week}`;
  const label = String(week ?? '').trim();
  return /^week\b/i.test(label) ? label : `Week ${label}`;
}

function cleanProfile(profile) {
  if (!profile || typeof profile !== 'object') return null;

  const name =
    typeof profile.name === 'string' ? profile.name.trim().slice(0, 80) : '';
  const stage =
    typeof profile.stage === 'string' ? profile.stage.trim().slice(0, 80) : '';
  const goal =
    typeof profile.goal === 'string' ? profile.goal.trim().slice(0, 80) : '';
  const learningStyle =
    typeof profile.learningStyle === 'string'
      ? profile.learningStyle.trim().slice(0, 80)
      : '';

  if (!name && !stage && !goal && !learningStyle) return null;
  return { name, stage, goal, learningStyle };
}

function buildCoachPrompt(roleName, weeks, profile = null) {
  const roadmapText = weeks
    .map(
      (week) =>
        `${weekLabel(week.week)}: ${
          week.skills.length ? week.skills.join(', ') : 'review and catch up'
        }`
    )
    .join('\n');
  const firstName = profile?.name ? profile.name.split(/\s+/)[0] : '';

  return [
    'You are the SkillGPS AI career coach.',
    `A student is following a roadmap for the role "${roleName}".`,
    ...(profile
      ? [
          'Student profile:',
          ...(firstName ? [`- First name: ${firstName}`] : []),
          ...(profile.stage ? [`- Stage: ${profile.stage}`] : []),
          ...(profile.goal ? [`- Goal: ${profile.goal}`] : []),
          ...(profile.learningStyle
            ? [`- Learning style: ${profile.learningStyle}`]
            : []),
          '',
        ]
      : []),
    'Roadmap:',
    roadmapText,
    '',
    'Reply with ONLY valid JSON. No markdown, no code fences, no extra text.',
    'Use exactly this shape:',
    '{"summary":"one motivating sentence","weeks":[{"week":"Week 1","why":"one short sentence on why these skills come now"}],"project":{"title":"short project title","description":"two sentences using the skills from the roadmap"}}',
    ...(firstName
      ? [`Address the student as ${JSON.stringify(firstName)} in the summary.`]
      : []),
    ...(profile?.learningStyle
      ? [
          `Suggest activities that match their learning style: ${profile.learningStyle}.`,
        ]
      : []),
    `Include exactly one entry in "weeks" for each of the ${weeks.length} roadmap weeks, in order, using the same week labels.`,
  ].join('\n');
}

function parseCoachJson(text) {
  if (typeof text !== 'string') return null;

  let cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');

  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end <= start) return null;

  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    return null;
  }
}

function normalizeCoach(parsed, weeks) {
  if (!parsed || typeof parsed !== 'object') return null;

  const summary = typeof parsed.summary === 'string' ? parsed.summary.trim() : '';
  if (!summary) return null;

  const project = parsed.project;
  if (
    !project ||
    typeof project.title !== 'string' ||
    typeof project.description !== 'string' ||
    !project.title.trim() ||
    !project.description.trim()
  ) {
    return null;
  }

  if (!Array.isArray(parsed.weeks)) return null;

  const normalizedWeeks = weeks.map((week, index) => {
    const label = weekLabel(week.week);
    const match =
      parsed.weeks.find(
        (entry) =>
          entry &&
          typeof entry.week === 'string' &&
          entry.week.trim().toLowerCase() === label.toLowerCase()
      ) || parsed.weeks[index];

    const why = match && typeof match.why === 'string' ? match.why.trim() : '';
    return why ? { week: label, why } : null;
  });

  if (normalizedWeeks.some((week) => !week)) return null;

  return {
    summary,
    weeks: normalizedWeeks,
    project: {
      title: project.title.trim(),
      description: project.description.trim(),
    },
  };
}

function templatedCoach(roleName, weeks) {
  const allSkills = [...new Set(weeks.flatMap((week) => week.skills))];
  const highlights = allSkills.slice(0, 8);
  const skillPhrase = highlights.length
    ? highlights.join(', ')
    : 'the core skills in your roadmap';

  const plannedWeeks = weeks.map((week, index) => {
    const label = weekLabel(week.week);

    if (!week.skills.length) {
      return {
        week: label,
        why: 'Use this week to review earlier material and catch up before the next push.',
      };
    }

    const focus = week.skills.slice(0, 2).join(' and ');
    const verb =
      week.skills.length === 1
        ? index === 0
          ? 'sets'
          : 'builds'
        : index === 0
          ? 'set'
          : 'build';

    return {
      week: label,
      why:
        index === 0
          ? `${focus} ${verb} the foundation for everything that follows.`
          : `${focus} ${verb} on the previous weeks so later skills click into place.`,
    };
  });

  return {
    summary: `You're building real momentum toward ${roleName} — keep going one week at a time.`,
    weeks: plannedWeeks,
    project: {
      title: `${roleName} Capstone`,
      description: `Build a portfolio-ready ${roleName} project that puts ${skillPhrase} into practice. It turns your weekly roadmap into one concrete result you can show to employers.`,
    },
  };
}

function buildQuizPrompt(names, profile = null) {
  const stage = profile?.stage ?? '';
  const difficulty =
    stage === '1st year' || stage === '2nd year'
      ? 'beginner'
      : stage === 'Working professional'
        ? 'intermediate-to-advanced'
        : 'beginner-to-intermediate';

  return [
    'You are the SkillGPS quiz generator.',
    `Create a skill-verification quiz for these skills: ${names
      .map((name) => JSON.stringify(name))
      .join(', ')}.`,
    ...(stage ? [`Student stage: ${stage}.`] : []),
    '',
    'Reply with ONLY valid JSON. No markdown, no code fences, no extra text.',
    'Use exactly this shape:',
    '[{"skill":"Skill name","questions":[{"q":"question text","options":["A","B","C","D"],"answer":0}]}]',
    'Rules:',
    '- Include one object per skill, in the same order as the input.',
    '- Use the exact skill names from the input.',
    `- Each skill gets exactly 3 ${difficulty} multiple-choice questions.`,
    '- Each question has exactly 4 options.',
    '- "answer" is the zero-based index (0-3) of the correct option.',
    '- Keep questions and options concise.',
  ].join('\n');
}

function parseQuizJson(text) {
  if (typeof text !== 'string') return null;

  let cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');

  const start = cleaned.indexOf('[');
  const end = cleaned.lastIndexOf(']');
  if (start === -1 || end <= start) return null;

  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    return null;
  }
}

function normalizeQuiz(parsed, names) {
  if (!Array.isArray(parsed)) return null;

  const quiz = names.map((name, index) => {
    const entry =
      parsed.find(
        (item) =>
          item &&
          typeof item === 'object' &&
          typeof item.skill === 'string' &&
          item.skill.trim().toLowerCase() === name.toLowerCase()
      ) || parsed[index];

    if (!entry || !Array.isArray(entry.questions)) return null;

    const questions = entry.questions.slice(0, 3).map((question) => {
      if (!question || typeof question.q !== 'string' || !question.q.trim()) {
        return null;
      }
      if (
        !Array.isArray(question.options) ||
        question.options.length !== 4 ||
        !question.options.every(
          (option) => typeof option === 'string' && option.trim()
        )
      ) {
        return null;
      }
      if (
        !Number.isInteger(question.answer) ||
        question.answer < 0 ||
        question.answer > 3
      ) {
        return null;
      }

      return {
        q: question.q.trim(),
        options: question.options.map((option) => option.trim()),
        answer: question.answer,
      };
    });

    if (questions.length !== 3 || questions.some((question) => !question)) {
      return null;
    }

    return { skill: name, questions };
  });

  return quiz.some((item) => !item) ? null : quiz;
}

function buildFallbackQuestions(name) {
  const bank = [
    {
      q: `Which approach is the best first step when learning ${name}?`,
      correct: 'Practice the core basics with a small example',
      wrong: [
        'Memorize advanced edge cases first',
        'Skip the fundamentals',
        'Only watch videos without practicing',
      ],
    },
    {
      q: `What is a reliable sign you understand ${name}?`,
      correct: 'You can apply it to a new small problem',
      wrong: [
        'You watched a full tutorial',
        'You copied a working example',
        'You memorized the key terms',
      ],
    },
    {
      q: `How should you respond to a mistake in a ${name} exercise?`,
      correct: 'Inspect the error and try again',
      wrong: [
        'Ignore it and move on',
        'Delete the exercise',
        'Assume the tool is broken',
      ],
    },
  ];
  const answerPositions = [1, 2, 3];

  return bank.map((item, index) => {
    const answer = answerPositions[index];
    const options = item.wrong.slice(0, 3);
    options.splice(answer, 0, item.correct);
    return { q: item.q, options, answer };
  });
}

function fallbackQuiz(names) {
  return names.map((name) => ({
    skill: name,
    questions: buildFallbackQuestions(name),
  }));
}

function buildDiscoverPrompt(discovered, interests, profile = null) {
  const roleLines = discovered
    .map(
      (role) =>
        `${role.name}: ${role.fit}% fit; matched: ${
          role.matched.length ? role.matched.join(', ') : 'none'
        }; missing: ${role.missing} required skills`
    )
    .join('\n');

  return [
    'You are the SkillGPS career discovery coach.',
    `Student interests: ${interests.length ? interests.join(', ') : 'none stated'}.`,
    ...(profile?.goal
      ? [
          `Student goal: ${profile.goal}. Mention this goal naturally in each reason.`,
        ]
      : []),
    'Top role matches:',
    roleLines,
    '',
    'For each role, write one short sentence explaining why it suits this student.',
    'Reply with ONLY valid JSON. No markdown, no code fences, no extra text.',
    'Use exactly this shape:',
    '{"reasons":[{"role":"Role name","why":"one sentence"}]}',
    'Use the exact role names and include one entry per role, in order.',
  ].join('\n');
}

function parseDiscoverJson(text) {
  if (typeof text !== 'string') return null;

  let cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');

  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end <= start) return null;

  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    return null;
  }
}

function normalizeDiscoverReasons(parsed, discovered) {
  if (!parsed || !Array.isArray(parsed.reasons)) return null;

  const reasons = discovered.map((role, index) => {
    const match =
      parsed.reasons.find(
        (item) =>
          item &&
          typeof item.role === 'string' &&
          item.role.trim().toLowerCase() === role.name.toLowerCase()
      ) || parsed.reasons[index];

    const why = match && typeof match.why === 'string' ? match.why.trim() : '';
    return why || null;
  });

  return reasons.every(Boolean) ? reasons : null;
}

function templatedReason(role, interests, profile = null) {
  const shared = role.tags.filter((tag) =>
    interests.some((interest) => interest.toLowerCase() === tag)
  );
  const goal = profile?.goal ? profile.goal.toLowerCase() : '';
  const goalSuffix = goal ? ` for your goal of ${goal}` : '';

  if (role.matched.length >= 2) {
    return `Your ${role.matched
      .slice(0, 2)
      .join(' and ')} skills already give you a head start toward ${role.name}${goalSuffix}.`;
  }
  if (role.matched.length === 1) {
    return `Your ${role.matched[0]} skill is a useful first step toward ${role.name}${goalSuffix}.`;
  }
  if (shared.length) {
    return `Your interest in ${shared[0]} makes ${role.name} a strong direction to explore${goalSuffix}.`;
  }
  return goal
    ? `${role.name} is a promising direction to explore as you build your skills for your goal of ${goal}.`
    : `${role.name} is a promising direction to explore as you build your skills.`;
}

function buildPrepPrompt(roleName, skills, fresh = false, profile = null) {
  return [
    'You are the SkillGPS opportunity-prep coach.',
    `Target role: ${JSON.stringify(roleName)}.`,
    `Student skills: ${
      skills.length ? skills.map((skill) => JSON.stringify(skill)).join(', ') : 'none yet'
    }.`,
    '',
    'Create a concise prep kit tailored to the role and the skills the student already has.',
    ...(profile?.goal
      ? [`Tailor the prep kit to the student's goal: ${profile.goal}.`]
      : []),
    ...(profile?.stage
      ? [`Match the difficulty and examples to the student's stage: ${profile.stage}.`]
      : []),
    'Reply with ONLY valid JSON. No markdown, no code fences, no extra text.',
    'Use exactly this shape:',
    '{"interviewQuestions":["..."],"resumeBullets":["..."],"elevatorPitch":"..."}',
    'Rules:',
    '- Exactly 5 interview questions tailored to the role and the student skills.',
    '- Exactly 3 resume bullets, each starting with a strong action verb and using the student skills.',
    '- elevatorPitch must be exactly two sentences.',
    ...(fresh
      ? [
          `Give different questions and wording from last time. Variation seed: ${Math.floor(
            Math.random() * 1e9
          )}.`,
        ]
      : []),
  ].join('\n');
}

function parsePrepJson(text) {
  if (typeof text !== 'string') return null;

  let cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');

  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end <= start) return null;

  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    return null;
  }
}

function normalizePrep(parsed) {
  if (!parsed || typeof parsed !== 'object') return null;

  const interviewQuestions = Array.isArray(parsed.interviewQuestions)
    ? parsed.interviewQuestions
        .filter((question) => typeof question === 'string' && question.trim())
        .map((question) => question.trim())
    : [];
  const resumeBullets = Array.isArray(parsed.resumeBullets)
    ? parsed.resumeBullets
        .filter((bullet) => typeof bullet === 'string' && bullet.trim())
        .map((bullet) => bullet.trim())
    : [];
  const elevatorPitch =
    typeof parsed.elevatorPitch === 'string' ? parsed.elevatorPitch.trim() : '';

  if (
    interviewQuestions.length !== 5 ||
    resumeBullets.length !== 3 ||
    !elevatorPitch
  ) {
    return null;
  }

  return { interviewQuestions, resumeBullets, elevatorPitch };
}

function templatedPrep(roleName, skills) {
  const focus = skills.slice(0, 3).join(', ') || 'your current skills';
  const topSkill = skills[0] || 'your core skills';

  return {
    interviewQuestions: [
      `What draws you to the ${roleName} role?`,
      `How have you applied ${topSkill} in a project or coursework?`,
      `Walk us through a problem you solved using ${focus}.`,
      `How do you approach learning a new skill for a ${roleName} task?`,
      `What would you want to accomplish in your first six months as a ${roleName}?`,
    ],
    resumeBullets: [
      `Built a project that applied ${topSkill} to solve a practical problem.`,
      `Collaborated on a team deliverable using ${focus} to create a working solution.`,
      `Learned and applied new tools quickly to strengthen readiness for ${roleName} work.`,
    ],
    elevatorPitch: `I am preparing for a ${roleName} role by building on my experience with ${focus}. I am eager to apply these skills to real projects and keep growing with your team.`,
  };
}

const app = express();
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/llm-test', async (_req, res) => {
  const response = await llm('Say hello in 5 words');
  res.json({ response });
});

app.get('/api/roles', (_req, res) => {
  res.json(roles);
});

app.get('/api/skills', (_req, res) => {
  res.json(skills);
});

app.post('/api/analyze', (req, res) => {
  const { roleId, skills: haveSkills, hoursPerWeek, weeks } = req.body ?? {};

  if (typeof roleId !== 'string' || !roles.some((role) => role.id === roleId)) {
    return res.status(400).json({ error: 'Unknown or missing roleId' });
  }
  if (!Array.isArray(haveSkills)) {
    return res.status(400).json({ error: 'skills must be an array of skill ids' });
  }
  if (!Number.isFinite(hoursPerWeek) || hoursPerWeek <= 0) {
    return res.status(400).json({ error: 'hoursPerWeek must be a positive number' });
  }
  if (!Number.isInteger(weeks) || weeks <= 0) {
    return res.status(400).json({ error: 'weeks must be a positive integer' });
  }

  try {
    const required = requiredSkills(roleId);
    const haveSet = new Set(haveSkills.filter((id) => typeof id === 'string'));
    const have = required.filter((id) => haveSet.has(id));
    const gapIds = gap(roleId, haveSkills);
    const coveragePct = required.length
      ? Math.round((have.length / required.length) * 100)
      : 100;

    res.json({
      have,
      gap: gapIds,
      coveragePct,
      roadmap: roadmap(gapIds, hoursPerWeek, weeks),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/coach', async (req, res) => {
  const { roleName, weeks, profile } = req.body ?? {};

  if (typeof roleName !== 'string' || !roleName.trim() || !Array.isArray(weeks)) {
    return res.status(400).json({ error: 'roleName and weeks are required' });
  }

  const safeWeeks = weeks
    .filter(
      (week) =>
        week &&
        Array.isArray(week.skills) &&
        (typeof week.week === 'number' || typeof week.week === 'string')
    )
    .map((week) => ({
      week: week.week,
      skills: week.skills.filter((skill) => typeof skill === 'string'),
    }));

  if (!safeWeeks.length) {
    return res.status(400).json({ error: 'weeks must contain at least one week' });
  }

  const name = roleName.trim();
  const studentProfile = cleanProfile(profile);

  try {
    const prompt = buildCoachPrompt(name, safeWeeks, studentProfile);
    const raw = await withTimeout(llm(prompt), COACH_TIMEOUT_MS);
    const coach =
      normalizeCoach(parseCoachJson(raw), safeWeeks) ||
      templatedCoach(name, safeWeeks);
    return res.json(coach);
  } catch {
    return res.json(templatedCoach(name, safeWeeks));
  }
});

app.post('/api/quiz', async (req, res) => {
  const { skills: requested, profile } = req.body ?? {};

  if (!Array.isArray(requested)) {
    return res.status(400).json({ error: 'skills must be an array of names' });
  }

  const names = [
    ...new Set(
      requested
        .filter((name) => typeof name === 'string' && name.trim())
        .map((name) => name.trim())
    ),
  ].slice(0, 4);

  if (!names.length) {
    return res.json([]);
  }

  const studentProfile = cleanProfile(profile);

  try {
    const prompt = buildQuizPrompt(names, studentProfile);
    const raw = await withTimeout(llm(prompt), QUIZ_TIMEOUT_MS);
    const quiz = normalizeQuiz(parseQuizJson(raw), names);
    return res.json(quiz || fallbackQuiz(names));
  } catch {
    return res.json(fallbackQuiz(names));
  }
});

app.post('/api/discover', async (req, res) => {
  const body = req.body ?? {};
  const haveSkills = Array.isArray(body.skills)
    ? body.skills.filter((id) => typeof id === 'string')
    : [];
  const interests = Array.isArray(body.interests)
    ? body.interests
        .filter((interest) => typeof interest === 'string' && interest.trim())
        .map((interest) => interest.trim().toLowerCase())
    : [];
  const studentProfile = cleanProfile(body.profile);

  try {
    const discovered = discoverRoles(haveSkills, interests);
    const prompt = buildDiscoverPrompt(discovered, interests, studentProfile);

    let reasons = null;
    try {
      const raw = await withTimeout(llm(prompt), DISCOVER_TIMEOUT_MS);
      reasons = normalizeDiscoverReasons(parseDiscoverJson(raw), discovered);
    } catch {
      reasons = null;
    }

    return res.json(
      discovered.map((role, index) => ({
        id: role.id,
        name: role.name,
        fit: role.fit,
        matched: role.matched,
        missing: role.missing,
        why: reasons?.[index] || templatedReason(role, interests, studentProfile),
      }))
    );
  } catch {
    return res.json([]);
  }
});

app.post('/api/prep', async (req, res) => {
  const { roleName, skills: requested, fresh, profile } = req.body ?? {};
  const useFresh = fresh === true;
  const studentProfile = cleanProfile(profile);
  const name =
    typeof roleName === 'string' && roleName.trim()
      ? roleName.trim()
      : 'target';
  const skillNames = Array.isArray(requested)
    ? [
        ...new Set(
          requested
            .filter((skill) => typeof skill === 'string' && skill.trim())
            .map((skill) => skill.trim())
        ),
      ]
    : [];

  try {
    const prompt = buildPrepPrompt(name, skillNames, useFresh, studentProfile);
    const raw = await withTimeout(
      llm(prompt, { fresh: useFresh }),
      PREP_TIMEOUT_MS
    );
    return res.json(
      normalizePrep(parsePrepJson(raw)) || templatedPrep(name, skillNames)
    );
  } catch {
    return res.json(templatedPrep(name, skillNames));
  }
});

app.post('/api/reality', (req, res) => {
  const { roleId, skills: haveSkills, hoursPerWeek } = req.body ?? {};

  if (typeof roleId !== 'string' || !roles.some((role) => role.id === roleId)) {
    return res.status(400).json({ error: 'Unknown or missing roleId' });
  }
  if (!Array.isArray(haveSkills)) {
    return res.status(400).json({ error: 'skills must be an array of skill ids' });
  }
  if (!Number.isFinite(hoursPerWeek) || hoursPerWeek <= 0) {
    return res.status(400).json({ error: 'hoursPerWeek must be a positive number' });
  }

  try {
    const required = requiredSkills(roleId);
    const gapIds = gap(roleId, haveSkills);
    const totalHours = gapIds.reduce(
      (sum, id) => sum + (skillById.get(id)?.hours ?? 0),
      0
    );
    const order = topologicalSort(gapIds);
    const fastIds = order.slice(0, Math.ceil(order.length * 0.6));
    const fastHours = fastIds.reduce(
      (sum, id) => sum + (skillById.get(id)?.hours ?? 0),
      0
    );
    const weeksNeeded =
      Math.round((totalHours / hoursPerWeek) * 10) / 10;
    const finishWeeks = Math.ceil(totalHours / hoursPerWeek);
    const coverage = required.length
      ? Math.round(
          ((required.length - gapIds.length) / required.length) * 100
        )
      : 100;

    return res.json({
      criticalPath: criticalPath(roleId, haveSkills),
      totalHours,
      weeksNeeded,
      finishWeeks,
      coverage,
      fastTrack: {
        skills: fastIds
          .map((id) => skillById.get(id)?.name)
          .filter(Boolean),
        hours: fastHours,
        weeks: Math.ceil(fastHours / hoursPerWeek),
      },
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 3001;

getDb();
app.listen(PORT, () => {
  console.log(`SkillGPS server listening on http://localhost:${PORT}`);
});
