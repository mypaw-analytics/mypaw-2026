import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {initCloudBackup} from './utils/cloudBackup';
import {initInstallPrompt} from './utils/installPrompt';

initCloudBackup();
initInstallPrompt();

createRoot(document.getElementById('root')!).render(<App />);
