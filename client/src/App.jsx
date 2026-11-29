import { useEffect } from 'react';
import { useHashRoute } from './router.js';
import { SkillGPSProvider } from './store.jsx';
import TopNav from './components/TopNav.jsx';
import Landing from './pages/Landing.jsx';
import Onboard from './pages/Onboard.jsx';
import Discover from './pages/Discover.jsx';
import Analyzing from './pages/Analyzing.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Bot from './Bot.jsx';

function Page({ route }) {
  switch (route) {
    case 'onboard':
      return <Onboard />;
    case 'discover':
      return <Discover />;
    case 'analyzing':
      return <Analyzing />;
    case 'dashboard':
      return <Dashboard />;
    default:
      return <Landing />;
  }
}

export default function App() {
  const route = useHashRoute();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [route]);

  return (
    <SkillGPSProvider>
      <div className="app">
        <TopNav route={route} />
        <div className="page-shell" key={route}>
          <Page route={route} />
        </div>
        <Bot route={route} />
      </div>
    </SkillGPSProvider>
  );
}
