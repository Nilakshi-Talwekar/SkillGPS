import { useEffect, useState } from 'react';
import { useSkillGPS } from '../store.jsx';
import { navigate } from '../router.js';

const MESSAGES = [
  'Mapping your skills...',
  'Finding your gaps...',
  'Plotting your route...',
];

export default function Analyzing() {
  const { analysisStatus, analysisError, result } = useSkillGPS();
  const [minElapsed, setMinElapsed] = useState(false);
  const [messageIndex, setMessageIndex] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => setMinElapsed(true), 2500);
    const interval = setInterval(() => {
      setMessageIndex((current) => (current + 1) % MESSAGES.length);
    }, 850);

    return () => {
      clearTimeout(timer);
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    if (analysisStatus === 'idle') {
      navigate(result ? '#/dashboard' : '#/');
    }
  }, [analysisStatus, result]);

  useEffect(() => {
    if (minElapsed && analysisStatus === 'ready' && result) {
      navigate('#/dashboard');
    }
  }, [minElapsed, analysisStatus, result]);

  if (analysisStatus === 'error' && minElapsed) {
    return (
      <main className="analyzing-page">
        <section className="card analyzing-card">
          <p className="eyebrow">Something went wrong</p>
          <h1>We couldn&apos;t finish your plan.</h1>
          <p className="error-text" role="alert">
            {analysisError}
          </p>
          <button
            className="primary"
            type="button"
            onClick={() => navigate('#/onboard')}
          >
            Back to onboarding
          </button>
        </section>
      </main>
    );
  }

  return (
    <main className="analyzing-page">
      <section className="analyzing-card">
        <div className="analyzing-spinner" aria-hidden="true" />
        <p className="eyebrow">Analyzing</p>
        <h1>{MESSAGES[messageIndex]}</h1>
        <p className="muted">This usually takes a few seconds.</p>
      </section>
    </main>
  );
}
