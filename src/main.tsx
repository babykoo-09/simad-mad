import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {runOneTimeCachePurgeIfNeeded} from './utils/cacheManager.ts';

runOneTimeCachePurgeIfNeeded();

createRoot(document.getElementById('root')!).render(<App />);
