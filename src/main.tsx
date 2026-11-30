import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {ErrorBoundary} from './components/ErrorBoundary.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary
    fallbackTitle="Aplikacioni 3DPanel hasi një gabim gjatë ngarkimit"
    fallbackDescription="Rifreskoni faqen ose klikoni 'Provo përsëri' për ta rikthyer hapësirën e punës."
  >
    <App />
  </ErrorBoundary>
);

