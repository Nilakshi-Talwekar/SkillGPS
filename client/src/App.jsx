import { useEffect, useState } from 'react';

export default function App() {
  const [health, setHealth] = useState('loading...');

  useEffect(() => {
    fetch('/api/health')
      .then((res) => res.json())
      .then((data) => setHealth(JSON.stringify(data)))
      .catch((err) => setHealth(`error: ${err.message}`));
  }, []);

  return <pre>{health}</pre>;
}
