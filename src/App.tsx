import { useEffect, useState } from 'react';
import { api, setAuthToken, type BootstrapStatus, type UserProfile } from './lib/api.ts';
import { AuthPortal } from './components/AuthPortal.tsx';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { UserDashboard } from './components/UserDashboard.tsx';
import { OwnerDashboard } from './components/OwnerDashboard.tsx';

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [bootstrapStatus, setBootstrapStatus] = useState<BootstrapStatus | null>(null);
  const [initializing, setInitializing] = useState(true);

  const fetchBootstrapStatus = async () => {
    try {
      const status = await api.getBootstrapStatus();
      setBootstrapStatus(status);
    } catch {
      setBootstrapStatus({ needsAdminSetup: false, envAdminConfigured: false });
    } finally {
      setInitializing(false);
    }
  };

  useEffect(() => {
    fetchBootstrapStatus();
  }, []);

  const handleAuthenticated = (token: string, profile: UserProfile) => {
    setAuthToken(token);
    setUser(profile);
  };

  const handleLogout = () => {
    setAuthToken(null);
    setUser(null);
    fetchBootstrapStatus();
  };

  if (initializing) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-slate-300 border-t-slate-900" />
      </div>
    );
  }

  if (!user) {
    return (
      <AuthPortal
        bootstrapStatus={bootstrapStatus}
        onAuthenticated={handleAuthenticated}
        onBootstrapComplete={fetchBootstrapStatus}
      />
    );
  }

  if (user.role === 'admin') {
    return <AdminDashboard user={user} onLogout={handleLogout} />;
  }

  if (user.role === 'store_owner') {
    return <OwnerDashboard user={user} onLogout={handleLogout} />;
  }

  return <UserDashboard user={user} onLogout={handleLogout} />;
}
