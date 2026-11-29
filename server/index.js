import 'dotenv/config';
import express from 'express';
import { getDb } from './db.js';

const app = express();
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

const PORT = process.env.PORT || 3001;

getDb();
app.listen(PORT, () => {
  console.log(`SkillGPS server listening on http://localhost:${PORT}`);
});
