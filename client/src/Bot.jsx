import { useEffect, useRef, useState } from 'react';
import { useSkillGPS } from './store.jsx';

const STOPS = [
  { key: 'start', label: 'Start', speech: "Let's go!" },
  { key: 'about', label: 'About you', speech: 'Tell me about you' },
  { key: 'role', label: 'Role', speech: 'Where are we heading?' },
  { key: 'skills', label: 'Skills', speech: 'What can you already do?' },
  { key: 'analyze', label: 'Analyze', speech: 'Plotting your route...' },
  { key: 'dashboard', label: 'Dashboard', speech: 'We made it!' },
];

const MOTIVATIONS = [
  'Small steps every day beat big plans',
  'Skills are built, not born',
  'One project beats ten tutorials',
  'Progress, not perfection',
  'You are closer than you think',
  'Show up, build, repeat',
  'Your next skill opens the next door',
  'Consistency compounds',
  'Start small, ship something',
  'Every expert was once a beginner',
  'Learn it, build it, share it',
  'The gap closes one week at a time',
  'Curiosity is a career skill',
  'Done is better than perfect',
];

function stopIndexFor(route, onboardStep) {
  if (route === 'dashboard') return 5;
  if (route === 'analyzing') return 4;
  if (route === 'discover') return 2;
  if (route === 'onboard') {
    return Math.min(4, Math.max(1, Number(onboardStep) || 1));
  }
  return 0;
}

export default function Bot({ route }) {
  const { onboardStep } = useSkillGPS();
  const targetIndex = stopIndexFor(route, onboardStep);
  const previousIndex = useRef(targetIndex);
  const lastMotivation = useRef('');
  const [facing, setFacing] = useState('right');
  const [walking, setWalking] = useState(false);
  const [jumping, setJumping] = useState(false);
  const [bubble, setBubble] = useState(() => ({
    text: STOPS[targetIndex].speech,
    key: 0,
  }));

  useEffect(() => {
    const previous = previousIndex.current;
    if (previous === targetIndex) return undefined;

    previousIndex.current = targetIndex;
    setFacing(targetIndex > previous ? 'right' : 'left');
    setWalking(true);
    setJumping(false);

    const walkTimer = setTimeout(() => setWalking(false), 1200);
    let jumpStart = null;
    let jumpEnd = null;

    if (targetIndex === 5) {
      jumpStart = setTimeout(() => {
        setJumping(true);
        jumpEnd = setTimeout(() => setJumping(false), 700);
      }, 1200);
    }

    return () => {
      clearTimeout(walkTimer);
      if (jumpStart) clearTimeout(jumpStart);
      if (jumpEnd) clearTimeout(jumpEnd);
    };
  }, [targetIndex]);

  useEffect(() => {
    setBubble((previous) => ({
      text: STOPS[targetIndex].speech,
      key: previous.key + 1,
    }));

    const interval = setInterval(() => {
      const options = MOTIVATIONS.filter(
        (line) => line !== lastMotivation.current
      );
      const next = options[Math.floor(Math.random() * options.length)];
      lastMotivation.current = next;
      setBubble((previous) => ({ text: next, key: previous.key + 1 }));
    }, 8000);

    return () => clearInterval(interval);
  }, [targetIndex, route]);

  const pct = (targetIndex / (STOPS.length - 1)) * 100;
  const bubbleSide = targetIndex >= 4 ? 'is-left' : 'is-right';
  const isWalking = walking || route === 'analyzing';

  return (
    <div className="bot-route" aria-hidden="true">
      <div className="bot-track">
        <div className="bot-line" />

        {STOPS.map((stop, index) => (
          <div
            key={stop.key}
            className={`bot-stop${index === targetIndex ? ' is-current' : ''}`}
            style={{ left: `${(index / (STOPS.length - 1)) * 100}%` }}
          >
            <span className="bot-stop-dot" />
            <span className="bot-stop-label">{stop.label}</span>
          </div>
        ))}

        <div
          className={`bot-walker${isWalking ? ' is-walking' : ''}${
            jumping ? ' is-jumping' : ''
          }`}
          style={{ left: `${pct}%` }}
        >
          <div className="bot-shadow" />
          <div className={`bot-motion${jumping ? ' is-jumping' : ''}`}>
            <div
              className={`bot-figure${facing === 'left' ? ' is-left' : ''}${
                isWalking ? ' is-walking' : ''
              }`}
            >
              <svg
                className="bot-sprite"
                viewBox="0 0 64 64"
                width="48"
                height="48"
              >
                <defs>
                  <radialGradient id="botBody" cx="32%" cy="22%" r="78%">
                    <stop
                      offset="0%"
                      className="bot-stop-navy"
                      stopOpacity="0.42"
                    />
                    <stop
                      offset="55%"
                      className="bot-stop-bg"
                      stopOpacity="0.88"
                    />
                    <stop offset="100%" className="bot-stop-bg" />
                  </radialGradient>

                  <linearGradient id="botSide" x1="0" y1="0" x2="1" y2="0">
                    <stop
                      offset="0%"
                      className="bot-stop-bg"
                      stopOpacity="0"
                    />
                    <stop
                      offset="55%"
                      className="bot-stop-bg"
                      stopOpacity="0"
                    />
                    <stop
                      offset="100%"
                      className="bot-stop-bg"
                      stopOpacity="0.72"
                    />
                  </linearGradient>

                  <radialGradient id="botGloss" cx="30%" cy="20%" r="65%">
                    <stop
                      offset="0%"
                      className="bot-stop-cream"
                      stopOpacity="0.55"
                    />
                    <stop
                      offset="100%"
                      className="bot-stop-cream"
                      stopOpacity="0"
                    />
                  </radialGradient>

                  <linearGradient id="botVisor" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" className="bot-stop-bg" />
                    <stop
                      offset="55%"
                      className="bot-stop-navy"
                      stopOpacity="0.18"
                    />
                    <stop offset="100%" className="bot-stop-bg" />
                  </linearGradient>

                  <radialGradient id="botEye" cx="35%" cy="30%" r="80%">
                    <stop
                      offset="0%"
                      className="bot-stop-cream"
                      stopOpacity="0.9"
                    />
                    <stop offset="35%" className="bot-stop-teal" />
                    <stop offset="100%" className="bot-stop-teal" />
                  </radialGradient>

                  <radialGradient id="botOrangeBall" cx="35%" cy="30%" r="80%">
                    <stop offset="0%" className="bot-stop-orange-light" />
                    <stop offset="65%" className="bot-stop-orange" />
                    <stop
                      offset="100%"
                      className="bot-stop-orange"
                      stopOpacity="0.8"
                    />
                  </radialGradient>

                  <linearGradient id="botOrange" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" className="bot-stop-orange-light" />
                    <stop offset="55%" className="bot-stop-orange" />
                    <stop
                      offset="100%"
                      className="bot-stop-orange"
                      stopOpacity="0.8"
                    />
                  </linearGradient>

                  <clipPath id="botHeadClip">
                    <rect x="12" y="8" width="40" height="28" rx="12" />
                  </clipPath>
                  <clipPath id="botBodyClip">
                    <rect x="22" y="36" width="20" height="14" rx="6" />
                  </clipPath>
                </defs>

                <g className="bot-arm bot-arm-left">
                  <line
                    className="bot-limb-shadow"
                    x1="23"
                    y1="41"
                    x2="13"
                    y2="48"
                  />
                  <line className="bot-limb" x1="23" y1="41" x2="13" y2="48" />
                </g>
                <g className="bot-arm bot-arm-right">
                  <line
                    className="bot-limb-shadow"
                    x1="41"
                    y1="41"
                    x2="51"
                    y2="48"
                  />
                  <line className="bot-limb" x1="41" y1="41" x2="51" y2="48" />
                </g>
                <g className="bot-leg bot-leg-left">
                  <line
                    className="bot-limb-shadow"
                    x1="27"
                    y1="49"
                    x2="24"
                    y2="59"
                  />
                  <line className="bot-limb" x1="27" y1="49" x2="24" y2="59" />
                </g>
                <g className="bot-leg bot-leg-right">
                  <line
                    className="bot-limb-shadow"
                    x1="37"
                    y1="49"
                    x2="40"
                    y2="59"
                  />
                  <line className="bot-limb" x1="37" y1="49" x2="40" y2="59" />
                </g>

                <g className="bot-antenna">
                  <line
                    className="bot-antenna-line"
                    x1="32"
                    y1="10"
                    x2="32"
                    y2="4"
                  />
                  <circle
                    className="bot-antenna-tip"
                    cx="32"
                    cy="2.5"
                    r="2.6"
                  />
                </g>

                <rect
                  className="bot-body"
                  x="22"
                  y="36"
                  width="20"
                  height="14"
                  rx="6"
                />
                <rect
                  className="bot-side-shade"
                  x="22"
                  y="36"
                  width="20"
                  height="14"
                  rx="6"
                  clipPath="url(#botBodyClip)"
                />
                <rect
                  className="bot-body-outline"
                  x="22"
                  y="36"
                  width="20"
                  height="14"
                  rx="6"
                />
                <circle className="bot-chest" cx="32" cy="43" r="2" />

                <rect
                  className="bot-head"
                  x="12"
                  y="8"
                  width="40"
                  height="28"
                  rx="12"
                />
                <rect
                  className="bot-side-shade"
                  x="12"
                  y="8"
                  width="40"
                  height="28"
                  rx="12"
                  clipPath="url(#botHeadClip)"
                />
                <ellipse
                  className="bot-gloss"
                  cx="27"
                  cy="14"
                  rx="12"
                  ry="4.5"
                  clipPath="url(#botHeadClip)"
                />
                <rect
                  className="bot-head-outline"
                  x="12"
                  y="8"
                  width="40"
                  height="28"
                  rx="12"
                />

                <rect
                  className="bot-visor"
                  x="19"
                  y="15"
                  width="26"
                  height="14"
                  rx="7"
                />
                <rect
                  className="bot-visor-gloss"
                  x="22"
                  y="17"
                  width="12"
                  height="2.5"
                  rx="1.25"
                />
                <ellipse
                  className="bot-eye"
                  cx="27"
                  cy="22"
                  rx="2.4"
                  ry="3.2"
                />
                <ellipse
                  className="bot-eye"
                  cx="37"
                  cy="22"
                  rx="2.4"
                  ry="3.2"
                />
                <circle className="bot-eye-glint" cx="26.2" cy="20.8" r="0.8" />
                <circle className="bot-eye-glint" cx="36.2" cy="20.8" r="0.8" />
              </svg>
            </div>
          </div>

          <div className={`bot-bubble ${bubbleSide}`}>
            <span className="bot-bubble-text" key={bubble.key}>
              {bubble.text}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
