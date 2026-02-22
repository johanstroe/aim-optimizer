import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from '@/components/ui/toaster';
import { Toaster as Sonner } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { api, type User } from '@/lib/api';
import AuthPage from '@/components/AuthPage';
import Layout from '@/components/Layout';
import Dashboard from '@/components/Dashboard';
import AnalyticsPage from '@/components/AnalyticsPage';
import SettingsPage from '@/components/SettingsPage';

const queryClient = new QueryClient();

function AppRoutes({ user }: { user: User }) {
  return (
    <BrowserRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<Dashboard userId={user.id} />} />
          <Route path="/analytics" element={<AnalyticsPage userId={user.id} />} />
          <Route path="/settings" element={<SettingsPage userId={user.id} />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  );
}

function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getSession().then(({ user: u }) => {
      setUser(u);
      setLoading(false);
    });

    const checkAuth = () => {
      api.getSession().then(({ user: u }) => setUser(u));
    };
    const interval = setInterval(checkAuth, 2000);
    return () => clearInterval(interval);
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-2 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        {user ? (
          <AppRoutes user={user} />
        ) : (
          <AuthPage onAuth={() => api.getSession().then(({ user: u }) => setUser(u))} />
        )}
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
