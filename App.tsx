import React, { useCallback, useEffect, useState } from 'react';
import Dashboard from './components/Dashboard';
import LoginPage from './components/LoginPage';
import { getAuthStatus, loginJudge, logoutJudge } from './services/authClient';

type AuthState = 'checking' | 'authenticated' | 'unauthenticated';

function App() {
  const [authState, setAuthState] = useState<AuthState>('checking');

  const checkAuthStatus = useCallback(async () => {
    try {
      const status = await getAuthStatus();
      setAuthState(status.authenticated ? 'authenticated' : 'unauthenticated');
    } catch {
      setAuthState('unauthenticated');
    }
  }, []);

  useEffect(() => {
    checkAuthStatus();
  }, [checkAuthStatus]);

  const handleLogin = useCallback(async (username: string, password: string) => {
    await loginJudge(username, password);
    setAuthState('authenticated');
  }, []);

  const handleLogout = useCallback(async () => {
    await logoutJudge();
    setAuthState('unauthenticated');
  }, []);

  if (authState === 'checking') {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center">
        <div className="text-sm text-slate-300">Checking session...</div>
      </div>
    );
  }

  if (authState === 'unauthenticated') {
    return <LoginPage onLogin={handleLogin} />;
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <Dashboard onLogout={handleLogout} />
    </div>
  );
}

export default App;
