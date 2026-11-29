import { useMemo } from 'react';

const NODE_WIDTH = 180;
const NODE_HEIGHT = 46;
const COL_GAP = 72;
const ROW_GAP = 16;
const PAD = 22;

function splitLabel(name) {
  if (name.length <= 22) return [name];

  const words = name.split(' ');
  let bestIndex = 1;
  let bestDiff = Infinity;

  for (let i = 1; i < words.length; i += 1) {
    const left = words.slice(0, i).join(' ').length;
    const right = words.slice(i).join(' ').length;
    const diff = Math.abs(left - right);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestIndex = i;
    }
  }

  return [words.slice(0, bestIndex).join(' '), words.slice(bestIndex).join(' ')];
}

function buildLayout(skills, requiredIds) {
  const skillById = new Map(skills.map((skill) => [skill.id, skill]));
  const order = new Map(skills.map((skill, index) => [skill.id, index]));
  const ids = requiredIds.filter((id) => skillById.has(id));
  const included = new Set(ids);
  const depthCache = new Map();

  function depth(id) {
    if (depthCache.has(id)) return depthCache.get(id);
    const prereqs = skillById
      .get(id)
      .prereqs.filter((prereq) => included.has(prereq));
    const value = prereqs.length
      ? 1 + Math.max(...prereqs.map((prereq) => depth(prereq)))
      : 0;
    depthCache.set(id, value);
    return value;
  }

  const columns = new Map();
  for (const id of ids) {
    const column = depth(id);
    if (!columns.has(column)) columns.set(column, []);
    columns.get(column).push(id);
  }

  for (const column of columns.values()) {
    column.sort((a, b) => order.get(a) - order.get(b));
  }

  const columnCount = columns.size ? Math.max(...columns.keys()) + 1 : 0;
  const maxRows = columns.size
    ? Math.max(...[...columns.values()].map((column) => column.length))
    : 0;
  const gridHeight =
    maxRows * NODE_HEIGHT + Math.max(0, maxRows - 1) * ROW_GAP;

  const nodes = [];
  const positions = new Map();

  for (const [column, idsInColumn] of columns) {
    const columnHeight =
      idsInColumn.length * NODE_HEIGHT +
      Math.max(0, idsInColumn.length - 1) * ROW_GAP;
    const yStart = PAD + (gridHeight - columnHeight) / 2;

    idsInColumn.forEach((id, row) => {
      const skill = skillById.get(id);
      const x = PAD + column * (NODE_WIDTH + COL_GAP);
      const y = yStart + row * (NODE_HEIGHT + ROW_GAP);
      positions.set(id, { x, y });
      nodes.push({
        id,
        name: skill.name,
        hours: skill.hours,
        x,
        y,
        lines: splitLabel(skill.name),
      });
    });
  }

  const edges = [];
  for (const id of ids) {
    for (const prereq of skillById.get(id).prereqs) {
      if (positions.has(prereq)) {
        edges.push({ from: prereq, to: id });
      }
    }
  }

  return {
    nodes,
    edges,
    positions,
    width:
      PAD * 2 +
      columnCount * NODE_WIDTH +
      Math.max(0, columnCount - 1) * COL_GAP,
    height: PAD * 2 + gridHeight,
  };
}

function edgePath(from, to) {
  const startX = from.x + NODE_WIDTH;
  const startY = from.y + NODE_HEIGHT / 2;
  const endX = to.x;
  const endY = to.y + NODE_HEIGHT / 2;
  const midX = (startX + endX) / 2;
  return `M ${startX} ${startY} C ${midX} ${startY}, ${midX} ${endY}, ${endX} ${endY}`;
}

export default function SkillGraph({
  skills,
  requiredIds,
  learned,
  onLearn,
  onReset,
  canReset,
}) {
  const { nodes, edges, positions, width, height } = useMemo(
    () => buildLayout(skills, requiredIds),
    [skills, requiredIds]
  );

  if (!nodes.length) {
    return <p className="muted">No required skills to map yet.</p>;
  }

  return (
    <div className="skill-graph">
      <div className="graph-head">
        <div>
          <h3>Skill graph</h3>
          <p className="muted">Click an orange skill to mark it learned.</p>
        </div>
        <button
          className="reset-button"
          type="button"
          onClick={onReset}
          disabled={!canReset}
        >
          Reset
        </button>
      </div>

      <div className="graph-scroll">
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label="Skill prerequisite graph"
        >
          <defs>
            <marker
              id="skill-arrow"
              markerWidth="8"
              markerHeight="8"
              refX="7"
              refY="4"
              orient="auto"
            >
              <path d="M0,0 L8,4 L0,8 Z" />
            </marker>
          </defs>

          <g className="graph-edges">
            {edges.map((edge) => (
              <path
                key={`${edge.from}-${edge.to}`}
                className="graph-edge"
                d={edgePath(positions.get(edge.from), positions.get(edge.to))}
                markerEnd="url(#skill-arrow)"
              />
            ))}
          </g>

          <g className="graph-nodes">
            {nodes.map((node) => {
              const isHave = learned.has(node.id);
              const lines = node.lines;

              return (
                <g
                  key={node.id}
                  className={`graph-node ${isHave ? 'is-have' : 'is-gap'}${
                    isHave ? '' : ' is-clickable'
                  }`}
                  transform={`translate(${node.x} ${node.y})`}
                  role={isHave ? undefined : 'button'}
                  tabIndex={isHave ? undefined : 0}
                  aria-label={`${node.name}, ${node.hours} hours, ${
                    isHave ? 'learned' : 'still to learn'
                  }`}
                  onClick={isHave ? undefined : () => onLearn(node.id)}
                  onKeyDown={
                    isHave
                      ? undefined
                      : (event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            onLearn(node.id);
                          }
                        }
                  }
                >
                  <title>
                    {node.name} — {node.hours} hours
                  </title>
                  <rect width={NODE_WIDTH} height={NODE_HEIGHT} rx="12" />
                  <text
                    x={NODE_WIDTH / 2}
                    y={lines.length === 1 ? NODE_HEIGHT / 2 : NODE_HEIGHT / 2 - 8}
                    textAnchor="middle"
                    dominantBaseline="middle"
                  >
                    {lines.map((line, index) => (
                      <tspan
                        key={`${node.id}-${line}`}
                        x={NODE_WIDTH / 2}
                        dy={index === 0 ? 0 : 16}
                      >
                        {line}
                      </tspan>
                    ))}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      <div className="graph-legend">
        <span>
          <i className="swatch swatch-have" /> You have it
        </span>
        <span>
          <i className="swatch swatch-gap" /> Still to learn
        </span>
      </div>
    </div>
  );
}
