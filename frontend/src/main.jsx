import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, HashRouter } from 'react-router-dom';
import App from './App.jsx';
import { AuthProvider } from './AuthContext.jsx';
import AppErrorBoundary from './components/AppErrorBoundary.jsx';
import '../../assets/vendor/bootstrap/bootstrap-5.3.9.min.css';
import '../../assets/css/app.css';
import '../../assets/css/reatoz-library.css';
import './index.css';
import './print.css';
import './reference-layout-preview.css';
import './reatoz-school-theme.css';

const Router = import.meta.env.VITE_ROUTER_MODE === 'hash' ? HashRouter : BrowserRouter;

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Router>
      <AppErrorBoundary>
        <AuthProvider>
          <App />
        </AuthProvider>
      </AppErrorBoundary>
    </Router>
  </React.StrictMode>
);
