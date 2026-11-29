import assert from 'node:assert/strict';
import { gap, roadmap } from './graph.js';

let passed = 0;

function check(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`ok - ${name}`);
  } catch (err) {
    process.exitCode = 1;
    console.error(`not ok - ${name}`);
    console.error(err.message);
  }
}

check('Full Stack with HTML, CSS, JavaScript has a backend and databases gap', () => {
  const missing = gap('full-stack-developer', ['html', 'css', 'javascript']);
  assert.ok(missing.includes('node'), 'expected a Node.js gap');
  assert.ok(missing.includes('apis'), 'expected an APIs gap');
  assert.ok(missing.includes('databases'), 'expected a Databases gap');
  assert.ok(!missing.includes('html'), 'HTML should not be in the gap');
});

check('AI/ML with Python and basic maths gives a 12-week schedule', () => {
  const missing = gap('ai-ml-engineer', ['python', 'math']);
  const plan = roadmap(missing, 10, 12);

  assert.ok(plan.weeks.length > 0, 'expected a non-empty schedule');
  assert.ok(plan.totalHours > 0, 'expected total hours');
  assert.ok(
    plan.weeks.every(
      (week) => Number.isInteger(week.week) && Array.isArray(week.skills)
    ),
    'expected weekly buckets'
  );
  assert.ok(
    plan.weeks.some((week) => week.skills.includes('Statistics')),
    'expected Statistics in the schedule'
  );
});

console.log(`${passed}/2 checks passed`);
