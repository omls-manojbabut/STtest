import React, { lazy, Suspense } from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import reportWebVitals from './reportWebVitals';
import { PublicClientApplication } from '@azure/msal-browser';
import { MsalProvider } from '@azure/msal-react';
import { msalConfig } from './authConfig';
import 'bootstrap/dist/css/bootstrap.min.css';
import 'react-bootstrap-table-next/dist/react-bootstrap-table2.min.css';
import 'ag-grid-community/styles/ag-grid.css';
import 'ag-grid-community/styles/ag-theme-quartz.css';
import 'react-toastify/dist/ReactToastify.css';
import { GlobalProvider } from './services/GlobalContext';
import Skeleton from './components/Skeleton';

export const msalInstance = new PublicClientApplication(msalConfig);

const App = lazy(() => import('./App'))

async function main() {
  try {
    await msalInstance.initialize(); // ✅ REQUIRED
    await msalInstance.handleRedirectPromise(); // ✅ REQUIRED for loginRedirect()
    const root = ReactDOM.createRoot(document.getElementById('root'));
    root.render(
      <React.StrictMode>
        <MsalProvider instance={msalInstance}>
          <GlobalProvider>
            <Suspense fallback={<Skeleton />}>
              <App />
            </Suspense>
          </GlobalProvider>
        </MsalProvider>
      </React.StrictMode>
    );
  } catch (error) {
    console.error('MSAL Initialization error:', error);
  }
}
main();
// If you want to start measuring performance in your app, pass a function
// to log results (for example: reportWebVitals(console.log))
// or send to an analytics endpoint. Learn more: https://bit.ly/CRA-vitals
reportWebVitals();
