import React from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from './shim';
import { App } from './App';
// The reminder voice and the offline kit used to be two loose scripts next to the bundle.
// They live in src now, so the repo and the live app cannot drift apart.
import './lib/reminder-voice.js';
import './lib/offline-kit.js';
import './style.css';

createRoot(document.getElementById('root')!).render(
    <HashRouter>
        <App />
    </HashRouter>,
);
