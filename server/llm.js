import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { getDb } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '.env'), quiet: true });

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
const TIMEOUT_MS = 8000;
const FALLBACK = 'LLM unavailable right now. Please try again.';

// Single integration point for all LLM usage.
export async function llm(prompt, options = {}) {
  let db;
  let hash;

  try {
    db = getDb();
    hash = crypto.createHash('sha256').update(prompt).digest('hex');

    if (!options.fresh) {
      const cached = db
        .prepare('SELECT response FROM llm_cache WHERE prompt_hash = ?')
        .get(hash);
      if (cached) return cached.response;
    }
  } catch {
    return FALLBACK;
  }

  const apiKey = process.env.GROQ_API_KEY;
  const model = process.env.GROQ_MODEL;
  if (!apiKey || !model) return FALLBACK;

  let response;

  try {
    const res = await fetch(GROQ_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.2,
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (!res.ok) throw new Error(`Groq request failed: ${res.status}`);

    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content;
    if (typeof text !== 'string' || !text.trim()) {
      throw new Error('Groq returned an empty response');
    }

    response = text.trim();
  } catch {
    return FALLBACK;
  }

  try {
    db.prepare(
      'INSERT OR REPLACE INTO llm_cache (prompt_hash, prompt, response) VALUES (?, ?, ?)'
    ).run(hash, prompt, response);
  } catch {
    // A cache write failure must not block a valid response.
  }

  return response;
}
