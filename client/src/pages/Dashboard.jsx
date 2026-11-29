import { useEffect, useState } from 'react';
import { useSkillGPS } from '../store.jsx';
import { navigate } from '../router.js';
import OverviewTab from './dashboard/OverviewTab.jsx';
import SkillMapTab from './dashboard/SkillMapTab.jsx';
import RoadmapTab from './dashboard/RoadmapTab.jsx';
import RealityTab from './dashboard/RealityTab.jsx';
import CoachTab from './dashboard/CoachTab.jsx';
import QuizTab from './dashboard/QuizTab.jsx';
import PrepTab from './dashboard/PrepTab.jsx';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'map', label: 'Skill Map' },
  { id: 'roadmap', label: 'Roadmap' },
  { id: 'reality', label: 'Reality Check' },
  { id: 'coach', label: 'AI Coach' },
  { id: 'verify', label: 'Verify Skills' },
  { id: 'prep', label: 'Prep Kit' },
];

export default function Dashboard() {
  const { result, roleName, coveragePct, analysisStatus, startOver } =
    useSkillGPS();
  const [tab, setTab] = useState('overview');

  useEffect(() => {
    if (analysisStatus === 'loading') {
      navigate('#/analyzing');
    } else if (!result) {
      navigate('#/onboard');
    }
  }, [result, analysisStatus]);

  if (!result) return null;

  return (
    <main className="dashboard-page">
      <div className="dashboard-head">
        <div>
          <p className="eyebrow">Your path to</p>
          <h1>{roleName}</h1>
          <p className="muted">
            {coveragePct}% coverage · {result.roadmap.weeks.length} week roadmap
          </p>
        </div>
        <button
          className="secondary dashboard-reset"
          type="button"
          onClick={startOver}
        >
          Start over
        </button>
      </div>

      <div className="tab-bar" role="tablist" aria-label="Dashboard sections">
        {TABS.map((item) => (
          <button
            key={item.id}
            role="tab"
            aria-selected={tab === item.id}
            className={`tab-button${tab === item.id ? ' is-active' : ''}`}
            type="button"
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="tab-panel" key={tab}>
        {tab === 'overview' && <OverviewTab />}
        {tab === 'map' && <SkillMapTab />}
        {tab === 'roadmap' && <RoadmapTab />}
        {tab === 'reality' && <RealityTab />}
        {tab === 'coach' && <CoachTab />}
        {tab === 'verify' && <QuizTab />}
        {tab === 'prep' && <PrepTab />}
      </div>
    </main>
  );
}
