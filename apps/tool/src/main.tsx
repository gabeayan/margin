import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { countVisit } from '../../../shared/analytics';
import './styles.css';

countVisit('tool');

const root = document.getElementById('root');
if (root)
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );

// Printing from any page expands every "Show the math" panel so the paper copy is complete.
window.addEventListener('beforeprint', () => {
  document.querySelectorAll('details').forEach((d) => d.setAttribute('open', ''));
});
