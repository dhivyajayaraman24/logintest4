import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import TestLogin from './pages/TestLogin.jsx';
import './styles/test-login.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <TestLogin />
  </StrictMode>,
);
