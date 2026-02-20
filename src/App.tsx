import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from '@/components/ui/toaster';
import { Toaster as Sonner } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import type { User } from '@supabase/supabase-js';
import AuthPage from '@/components/AuthPage';
import Layout from '@/components/Layout';
import Dashboard from '@/components/Dashboard';
import AnalyticsPage from '@/components/AnalyticsPage';
import SettingsPage from '@/components/SettingsPage';
import CompareSensPage from '@/components/CompareSensPage';

const queryClient = new QueryClient();

function AppRoutes({ user }: { user: User }) {
  return (
    <BrowserRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<Dashboard userId={user.id} />} />
          <Route path="/analytics" element={<AnalyticsPage userId={user.id} />} />
          <Route path="/compare" element={<CompareSensPage userId={user.id} />} />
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
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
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
          <AuthPage onAuth={() => {}} />
        )}
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
