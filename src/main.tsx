import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {initCloudBackup} from './utils/cloudBackup';

initCloudBackup();

createRoot(document.getElementById('root')!).render(<App />);
