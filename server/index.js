import 'dotenv/config';
import express from 'express';
import { getDb } from './db.js';
import { roles, skills, requiredSkills, gap, roadmap } from './graph.js';
import { llm } from './llm.js';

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

const PORT = process.env.PORT || 3001;

getDb();
app.listen(PORT, () => {
  console.log(`SkillGPS server listening on http://localhost:${PORT}`);
});
