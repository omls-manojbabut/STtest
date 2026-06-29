"use client";
import React, { lazy, Suspense } from 'react';
import { AuthenticatedTemplate, UnauthenticatedTemplate} from '@azure/msal-react';
import './App.css';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import Skeleton from './components/Skeleton';

const ErrorBoundary = lazy(() => import('./components/ErrorBoundary'))
const Header = lazy(() => import('./components/Header'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const AllCases = lazy(() => import('./pages/AllCases'))
const MyCases = lazy(() => import('./pages/MyCases'))
const Employeetracker = lazy(() => import('./pages/Employeetracker'))
const Admin = lazy(() => import('./pages/Admin'))
const TriageCases = lazy(() => import('./pages/TriageCases'))
const BookIn = lazy(() => import('./pages/BookIn'))
const Login = lazy(() => import('./Login'))
const ClientWorkFlowCases = lazy(() => import('./pages/ClientWorkFlowCases'))
const ImportLogs = lazy(() => import('./pages/ImportLogs'))
const ExportLogs = lazy(() => import('./pages/ExportLogs'))

function App() {
  return (
    <div className="App">
      <AuthenticatedTemplate>
      <div className="main-content">
        <Router>
        <Suspense fallback={<Skeleton />}>
        <ErrorBoundary>
        <Header />
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/all-cases" element={<AllCases />} />
            <Route path="/my-cases" element={<MyCases />} />
            <Route path="/employees" element={<Employeetracker />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="/triage-cases" element={<TriageCases />} />
            <Route path="/book-in" element={<BookIn />} />
            <Route path="/client-cases" element={<ClientWorkFlowCases />} />
            <Route path="/import-logs" element={<ImportLogs />} />
            <Route path="/import-logs/:id" element={<ImportLogs />} />
            <Route path="/export-logs" element={<ExportLogs />} />
          </Routes>
          <footer className="app-footer">
            <span>Powered by:</span>
            <img src="/ocmlsLogo.png" alt="OrciMed Life Sciences" className="footer-logo" />
          </footer>
          </ErrorBoundary >
          </Suspense>
        </Router>
      </div>
      <ToastContainer position="top-right" autoClose={4000} hideProgressBar={false} newestOnTop closeOnClick pauseOnFocusLoss draggable pauseOnHover />
      </AuthenticatedTemplate>
      <UnauthenticatedTemplate>
        <Suspense fallback={'Loading...'}>
        <Login />
        </Suspense>
      </UnauthenticatedTemplate>
    </div>
  );
}

export default App;
