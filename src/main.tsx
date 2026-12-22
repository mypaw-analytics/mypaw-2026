import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {initCloudBackup} from './utils/cloudBackup';
import {applyDevDeviceFromUrl} from './utils/devDevice';
import {initInstallPrompt} from './utils/installPrompt';
import {initTouchEffects} from './utils/touchEffects';

applyDevDeviceFromUrl();
initCloudBackup();
initInstallPrompt();
initTouchEffects();

createRoot(document.getElementById('root')!).render(<App />);
