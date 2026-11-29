import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const data = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'data', 'skills.json'), 'utf8')
);

export const skills = data.skills;
export const roles = data.roles;

const skillById = new Map(skills.map((skill) => [skill.id, skill]));
const skillOrder = new Map(skills.map((skill, index) => [skill.id, index]));

function byOrder(a, b) {
  return skillOrder.get(a) - skillOrder.get(b);
}

function getRole(roleId) {
  const role = roles.find((item) => item.id === roleId);
  if (!role) throw new Error(`Unknown role: ${roleId}`);
  return role;
}

// The role's skills plus all transitive prerequisites.
export function requiredSkills(roleId) {
  const role = getRole(roleId);
  const required = new Set();

  function visit(id) {
    if (required.has(id)) return;
    const skill = skillById.get(id);
    if (!skill) throw new Error(`Unknown skill: ${id}`);
    required.add(id);
    skill.prereqs.forEach(visit);
  }

  role.skills.forEach(visit);
  return skills.map((skill) => skill.id).filter((id) => required.has(id));
}

// Required skills the student does not already have.
export function gap(roleId, haveIds = []) {
  const have = new Set(haveIds);
  return requiredSkills(roleId).filter((id) => !have.has(id));
}

// Deterministic role fit: coverage plus interest tag bonuses, capped at 100.
export function discoverRoles(haveIds = [], interests = []) {
  const normalizedInterests = [
    ...new Set(
      interests
        .filter((interest) => typeof interest === 'string')
        .map((interest) => interest.trim().toLowerCase())
        .filter(Boolean)
    ),
  ];

  return roles
    .map((role, index) => {
      const required = requiredSkills(role.id);
      const missingIds = gap(role.id, haveIds);
      const missingSet = new Set(missingIds);
      const matchedIds = required.filter((id) => !missingSet.has(id));
      const baseFit = required.length
        ? Math.round((matchedIds.length / required.length) * 100)
        : 100;
      const tags = Array.isArray(role.tags)
        ? role.tags.map((tag) => tag.trim().toLowerCase()).filter(Boolean)
        : [];
      const interestMatches = normalizedInterests.filter((interest) =>
        tags.includes(interest)
      ).length;

      return {
        id: role.id,
        name: role.name,
        fit: Math.min(100, baseFit + interestMatches * 10),
        matched: matchedIds
          .map((id) => skillById.get(id)?.name)
          .filter(Boolean),
        missing: missingIds.length,
        tags,
        index,
      };
    })
    .sort((a, b) => b.fit - a.fit || a.index - b.index)
    .slice(0, 3);
}

export function topologicalSort(ids) {
  const included = new Set(ids);
  const indegree = new Map();
  const children = new Map();

  for (const id of ids) {
    indegree.set(id, 0);
    children.set(id, []);
  }

  for (const id of ids) {
    for (const prereq of skillById.get(id).prereqs) {
      if (!included.has(prereq)) continue;
      indegree.set(id, indegree.get(id) + 1);
      children.get(prereq).push(id);
    }
  }

  const ready = ids.filter((id) => indegree.get(id) === 0).sort(byOrder);
  const sorted = [];

  while (ready.length > 0) {
    const id = ready.shift();
    sorted.push(id);

    for (const child of children.get(id)) {
      indegree.set(child, indegree.get(child) - 1);
      if (indegree.get(child) === 0) {
        ready.push(child);
        ready.sort(byOrder);
      }
    }
  }

  if (sorted.length !== ids.length) {
    throw new Error('Skill graph contains a cycle');
  }

  return sorted;
}

// Deterministic Kahn topological sort plus weekly hour-bucket scheduling.
export function roadmap(gapIds, hoursPerWeek, weeks) {
  if (!Array.isArray(gapIds)) throw new TypeError('gapIds must be an array');
  if (!Number.isFinite(hoursPerWeek) || hoursPerWeek <= 0) {
    throw new TypeError('hoursPerWeek must be a positive number');
  }
  if (!Number.isInteger(weeks) || weeks <= 0) {
    throw new TypeError('weeks must be a positive integer');
  }

  const ids = [...new Set(gapIds)].filter((id) => skillById.has(id));
  const sorted = topologicalSort(ids);

  const weekIds = [];
  const weekLoads = [];
  const weekOf = new Map();
  let totalHours = 0;

  for (const id of sorted) {
    const skill = skillById.get(id);
    totalHours += skill.hours;

    let minWeek = 0;
    for (const prereq of skill.prereqs) {
      if (weekOf.has(prereq)) {
        minWeek = Math.max(minWeek, weekOf.get(prereq) + 1);
      }
    }

    let week = minWeek;
    for (;;) {
      const load = weekLoads[week] || 0;
      if (load === 0 || load + skill.hours <= hoursPerWeek) break;
      week += 1;
    }

    if (!weekIds[week]) {
      weekIds[week] = [];
      weekLoads[week] = 0;
    }

    weekIds[week].push(id);
    weekLoads[week] += skill.hours;
    weekOf.set(id, week);
  }

  const scheduled = Array.from({ length: weekIds.length }, (_, index) => ({
    week: index + 1,
    skills: (weekIds[index] || []).map((id) => skillById.get(id).name),
  }));

  const feasible =
    scheduled.length <= weeks &&
    totalHours <= hoursPerWeek * weeks &&
    weekLoads.every((load) => load <= hoursPerWeek);

  return { weeks: scheduled, feasible, totalHours };
}

// Longest prerequisite chain among the gap skills, measured in total hours.
export function criticalPath(roleId, haveIds = []) {
  const gapIds = gap(roleId, haveIds);
  if (!gapIds.length) return { chain: [], hours: 0, bottleneck: null };

  const gapSet = new Set(gapIds);
  const order = topologicalSort(gapIds);
  const bestHours = new Map();
  const previous = new Map();

  for (const id of order) {
    const skill = skillById.get(id);
    let bestPrevHours = 0;
    let bestPrev = null;

    for (const prereq of skill.prereqs) {
      if (!gapSet.has(prereq)) continue;
      const candidate = bestHours.get(prereq);
      if (candidate !== undefined && candidate > bestPrevHours) {
        bestPrevHours = candidate;
        bestPrev = prereq;
      }
    }

    bestHours.set(id, skill.hours + bestPrevHours);
    previous.set(id, bestPrev);
  }

  let endId = order[0];
  let maxHours = bestHours.get(endId);
  for (const id of order) {
    const hours = bestHours.get(id);
    if (hours > maxHours) {
      maxHours = hours;
      endId = id;
    }
  }

  const chainIds = [];
  for (let cursor = endId; cursor; cursor = previous.get(cursor)) {
    chainIds.push(cursor);
  }
  chainIds.reverse();

  const children = new Map(order.map((id) => [id, []]));
  for (const id of order) {
    for (const prereq of skillById.get(id).prereqs) {
      if (children.has(prereq)) children.get(prereq).push(id);
    }
  }

  const descendants = new Map();
  for (let index = order.length - 1; index >= 0; index -= 1) {
    const id = order[index];
    const reachable = new Set();
    for (const child of children.get(id)) {
      reachable.add(child);
      for (const dependent of descendants.get(child)) {
        reachable.add(dependent);
      }
    }
    descendants.set(id, reachable);
  }

  let bottleneckId = chainIds[0];
  let maxDependents = -1;
  for (const id of chainIds) {
    const count = descendants.get(id).size;
    if (count > maxDependents) {
      maxDependents = count;
      bottleneckId = id;
    }
  }

  return {
    chain: chainIds.map((id) => skillById.get(id).name),
    hours: maxHours,
    bottleneck: skillById.get(bottleneckId).name,
  };
}
