import React from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from './shim';
import { App } from './App';
// The reminder voice and the offline kit used to be two loose scripts next to the bundle.
// They live in src now, so the repo and the live app cannot drift apart.
import './lib/reminder-voice.js';
import './style.css';

// The offline kit prefetches sounds and reads the stored tafsir: useful, but not part of
// drawing the first screen, so it is asked for once the app is on screen.
const startOfflineKit = () => {
    void import('./lib/offline-kit.js');
};
if ('requestIdleCallback' in window) {
    (window as unknown as { requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => void }).requestIdleCallback(startOfflineKit, { timeout: 3000 });
} else {
    window.setTimeout(startOfflineKit, 1200);
}

createRoot(document.getElementById('root')!).render(
    <HashRouter>
        <App />
    </HashRouter>,
);
