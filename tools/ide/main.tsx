// Entry of the IDE page. React lives only under tools/ide; the game and the table page stay plain.
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app.tsx';
import './ide.css';

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
