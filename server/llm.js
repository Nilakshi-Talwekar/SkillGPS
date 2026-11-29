import crypto from 'node:crypto';
import { getDb } from './db.js';

const FALLBACK = 'LLM unavailable. This is a hardcoded fallback response.';

// Single integration point for all LLM usage.
export async function llm(prompt) {
  const db = getDb();
  const hash = crypto.createHash('sha256').update(prompt).digest('hex');

  const cached = db
    .prepare('SELECT response FROM llm_cache WHERE prompt_hash = ?')
    .get(hash);
  if (cached) return cached.response;

  let response;
  try {
    // TODO: provider call goes here only.
    response = FALLBACK;
  } catch {
    response = FALLBACK;
  }

  db.prepare(
    'INSERT OR REPLACE INTO llm_cache (prompt_hash, prompt, response) VALUES (?, ?, ?)'
  ).run(hash, prompt, response);

  return response;
}
