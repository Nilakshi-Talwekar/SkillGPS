# AGENTS.md

## Rules

- Skill-gap and roadmap logic is deterministic code in `server/graph.js` (no LLM).
- LLM is used only through one function `llm(prompt)` in `server/llm.js`, with a SQLite cache and a hardcoded fallback.
- Edit only the files I name. No new dependencies without asking.
- Keep replies short. No explanations. Show only what changed.
- Do not build any features yet.
