import { useEffect, useRef, useState } from 'react';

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

const PAGE_LINES = {
  '': "Let's go!",
  onboard: "Let's build your route",
  discover: 'Where are we heading?',
  analyzing: 'Plotting your route...',
  dashboard: 'We made it!',
};

export default function Bot({ route }) {
  const isLanding = !route || !PAGE_LINES[route];
  const pageLine = PAGE_LINES[route] ?? PAGE_LINES[''];
  const lastMotivation = useRef('');
  const [bubble, setBubble] = useState(() => ({ text: pageLine, key: 0 }));
  const [jumping, setJumping] = useState(false);

  useEffect(() => {
    if (isLanding) return undefined;

    setBubble((previous) => ({ text: pageLine, key: previous.key + 1 }));

    const interval = setInterval(() => {
      const options = MOTIVATIONS.filter(
        (line) => line !== lastMotivation.current
      );
      const next = options[Math.floor(Math.random() * options.length)];
      lastMotivation.current = next;
      setBubble((previous) => ({ text: next, key: previous.key + 1 }));
    }, 6000);

    return () => clearInterval(interval);
  }, [pageLine, route]);

  useEffect(() => {
    if (route !== 'dashboard') {
      setJumping(false);
      return undefined;
    }

    const start = setTimeout(() => setJumping(true), 250);
    const end = setTimeout(() => setJumping(false), 950);

    return () => {
      clearTimeout(start);
      clearTimeout(end);
    };
  }, [route]);

  if (isLanding) return null;

  return (
    <div
      className={`bot-mascot is-floating${jumping ? ' is-jumping' : ''}`}
      aria-hidden="true"
    >
      <div className="bot-jump">
        <div className="bot-float">
          <div className="bot-stage">
            <div className="bot-perspective">
              <div className="bot-spin">
                <div className="bot-figure">
                  <svg
                    className="bot-sprite"
                    viewBox="0 0 64 64"
                    width="100%"
                    height="100%"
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

                      <linearGradient
                        id="botSide"
                        x1="0"
                        y1="0"
                        x2="1"
                        y2="0"
                      >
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

                      <linearGradient
                        id="botVisor"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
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

                      <radialGradient
                        id="botOrangeBall"
                        cx="35%"
                        cy="30%"
                        r="80%"
                      >
                        <stop offset="0%" className="bot-stop-orange-light" />
                        <stop offset="65%" className="bot-stop-orange" />
                        <stop
                          offset="100%"
                          className="bot-stop-orange"
                          stopOpacity="0.8"
                        />
                      </radialGradient>

                      <linearGradient
                        id="botOrange"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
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
                      <line
                        className="bot-limb"
                        x1="23"
                        y1="41"
                        x2="13"
                        y2="48"
                      />
                    </g>
                    <g className="bot-arm bot-arm-right">
                      <line
                        className="bot-limb-shadow"
                        x1="41"
                        y1="41"
                        x2="51"
                        y2="48"
                      />
                      <line
                        className="bot-limb"
                        x1="41"
                        y1="41"
                        x2="51"
                        y2="48"
                      />
                    </g>
                    <g className="bot-leg bot-leg-left">
                      <line
                        className="bot-limb-shadow"
                        x1="27"
                        y1="49"
                        x2="24"
                        y2="59"
                      />
                      <line
                        className="bot-limb"
                        x1="27"
                        y1="49"
                        x2="24"
                        y2="59"
                      />
                    </g>
                    <g className="bot-leg bot-leg-right">
                      <line
                        className="bot-limb-shadow"
                        x1="37"
                        y1="49"
                        x2="40"
                        y2="59"
                      />
                      <line
                        className="bot-limb"
                        x1="37"
                        y1="49"
                        x2="40"
                        y2="59"
                      />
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
                    <circle
                      className="bot-eye-glint"
                      cx="26.2"
                      cy="20.8"
                      r="0.8"
                    />
                    <circle
                      className="bot-eye-glint"
                      cx="36.2"
                      cy="20.8"
                      r="0.8"
                    />
                  </svg>
                </div>
              </div>
            </div>

            <div className="bot-bubble">
              <span className="bot-bubble-text" key={bubble.key}>
                {bubble.text}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="bot-ground-shadow" />
    </div>
  );
}
