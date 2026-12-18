import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {initCloudBackup} from './utils/cloudBackup';
import {initInstallPrompt} from './utils/installPrompt';
import {initTouchEffects} from './utils/touchEffects';

initCloudBackup();
initInstallPrompt();
initTouchEffects();

createRoot(document.getElementById('root')!).render(<App />);
