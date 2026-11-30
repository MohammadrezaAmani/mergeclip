import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './app/App';
import { i18n, prepareLanguage } from './vision/i18n';
import { deviceLanguage } from './i18n/preference';
import { parseRoute, route, rtl } from './mergeclip/routes';
import ErrorBoundary from './components/common/ErrorBoundary';
import { initPwa } from './lib/pwa';
import './styles.css';
import './refined.css';
import './design-system.css';
import './shell.css';
import './mobile-fixes.css';
import './pwa.css';
import './template/template.css';
import './template/controls.css';
import './vision/vision.css';
import './app/settings.css';

async function bootstrap() {
  const path=location.hash.slice(1).split('?')[0] || '/';
  const language=path==='/'?deviceLanguage():parseRoute(path).locale;
  await prepareLanguage(language);
  if(path==='/')history.replaceState(history.state,'',location.pathname+location.search+'#'+route(language,'studio'));
  await i18n.changeLanguage(language);
  document.documentElement.lang = language;
  document.documentElement.dir = rtl(language) ? 'rtl' : 'ltr';
  createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </React.StrictMode>,
  );
}
initPwa();
void bootstrap().catch((error) => {
  console.error('MergeClip startup failed', error);
  // Keep the existing localized HTML and links if the language chunk cannot load.
  const root = document.getElementById('root');
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = '↻';
  button.setAttribute('aria-label', 'Reload');
  button.addEventListener('click', () => location.reload());
  root?.append(button);
});
