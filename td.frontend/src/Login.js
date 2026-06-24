// src/App.js
import React from 'react';
import { useMsal, useIsAuthenticated } from '@azure/msal-react';
import 'bootstrap/dist/css/bootstrap.min.css';
import { loginRequest, msalConfig } from './authConfig';
import { PublicClientApplication } from '@azure/msal-browser';

export const SignInButton = () => {
  const { instance } = useMsal();
  const msalInstance = new PublicClientApplication(msalConfig);

  const handleLogin = async () => {
    await msalInstance.initialize();
    try {
      const loginResponse = await instance.loginPopup(loginRequest);

      if (loginResponse) {
        const userEmail = loginResponse.account.username;
        const userName = loginResponse.account.name;
        localStorage.setItem("userName", userName);
        localStorage.setItem("userEmail", userEmail);
      }
    } catch (err) {
      console.error("Login error: ", err);
    }
  };

  return (
    <div className="text-center">
      <button className="login-ms-button"
        onClick={handleLogin}
      >
        <img src='./microsoft.png' alt='Microsoft logo' />
        <span>Sign in with Microsoft</span>
      </button>
    </div>
  )
};

const SignOutButton = () => {
  const { instance } = useMsal();

  const handleLogout = () => {
    instance.logoutRedirect(); // or logoutPopup()
  };

  return <button className="btn btn-outline-dark mt-3" onClick={handleLogout}>Sign Out</button>;
};

function Login() {
  const isAuthenticated = useIsAuthenticated();

     return (
    <div className="login-page">
      <div className="login-shell">
        <div className="login-brand-panel">
          <div className="login-brand-card">
            <h1>SAFE TRACK</h1>
            <p>Track. Manage. Secure.</p>
          </div>
        </div>
        <div className="login-form-panel">
          <h1>Login</h1>
          {isAuthenticated ? <SignOutButton /> : <SignInButton />}
        </div>
      </div>
    </div>
  );
}
export default Login;
