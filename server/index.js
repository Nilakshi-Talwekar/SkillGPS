import 'dotenv/config';
import express from 'express';
import { getDb } from './db.js';
import { roles, skills, requiredSkills, gap, roadmap } from './graph.js';
import { llm } from './llm.js';

const COACH_TIMEOUT_MS = 20000;

function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('Coach request timed out')), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function weekLabel(week) {
  if (typeof week === 'number') return `Week ${week}`;
  const label = String(week ?? '').trim();
  return /^week\b/i.test(label) ? label : `Week ${label}`;
}

function buildCoachPrompt(roleName, weeks) {
  const roadmapText = weeks
    .map(
      (week) =>
        `${weekLabel(week.week)}: ${
          week.skills.length ? week.skills.join(', ') : 'review and catch up'
        }`
    )
    .join('\n');

  return [
    'You are the SkillGPS AI career coach.',
    `A student is following a roadmap for the role "${roleName}".`,
    '',
    'Roadmap:',
    roadmapText,
    '',
    'Reply with ONLY valid JSON. No markdown, no code fences, no extra text.',
    'Use exactly this shape:',
    '{"summary":"one motivating sentence","weeks":[{"week":"Week 1","why":"one short sentence on why these skills come now"}],"project":{"title":"short project title","description":"two sentences using the skills from the roadmap"}}',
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
  const { roleName, weeks } = req.body ?? {};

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

  try {
    const prompt = buildCoachPrompt(name, safeWeeks);
    const raw = await withTimeout(llm(prompt), COACH_TIMEOUT_MS);
    const coach =
      normalizeCoach(parseCoachJson(raw), safeWeeks) ||
      templatedCoach(name, safeWeeks);
    return res.json(coach);
  } catch {
    return res.json(templatedCoach(name, safeWeeks));
  }
});

const PORT = process.env.PORT || 3001;

getDb();
app.listen(PORT, () => {
  console.log(`SkillGPS server listening on http://localhost:${PORT}`);
});
