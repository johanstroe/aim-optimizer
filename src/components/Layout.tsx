import { NavLink, useLocation } from 'react-router-dom';
import { LayoutDashboard, BarChart2, Settings, Crosshair, LogOut, GitCompare } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';

const NAV_ITEMS = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/analytics', icon: BarChart2, label: 'Analytics' },
  { to: '/compare', icon: GitCompare, label: 'Compare' },
  { to: '/settings', icon: Settings, label: 'Settings' },
];

interface LayoutProps {
  children: React.ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  const location = useLocation();

  const handleSignOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <div className="min-h-screen bg-background flex">
      {/* Sidebar */}
      <aside className="w-16 lg:w-60 flex flex-col border-r"
        style={{ background: 'hsl(var(--sidebar-background))', borderColor: 'hsl(var(--sidebar-border))' }}>
        {/* Logo */}
        <div className="p-4 border-b flex items-center gap-3"
          style={{ borderColor: 'hsl(var(--sidebar-border))' }}>
          <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 animate-pulse-glow"
            style={{ background: 'hsl(185 100% 50% / 0.15)', border: '1px solid hsl(185 100% 50% / 0.4)' }}>
            <Crosshair className="w-4 h-4" style={{ color: 'hsl(185 100% 50%)' }} />
          </div>
          <span className="hidden lg:block text-sm font-black tracking-tight">
            <span style={{ color: 'hsl(185 100% 50%)' }}>SENS</span>
            <span style={{ color: 'hsl(var(--sidebar-foreground))' }}> FINDER</span>
          </span>
        </div>

        {/* Nav */}
        <nav className="flex-1 p-2 space-y-1">
          {NAV_ITEMS.map(({ to, icon: Icon, label }) => {
            const active = location.pathname === to;
            return (
              <NavLink
                key={to}
                to={to}
                className="flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 group"
                style={{
                  background: active ? 'hsl(185 100% 50% / 0.12)' : 'transparent',
                  color: active ? 'hsl(185 100% 50%)' : 'hsl(var(--sidebar-foreground))',
                  border: active ? '1px solid hsl(185 100% 50% / 0.25)' : '1px solid transparent',
                }}
              >
                <Icon className="w-5 h-5 flex-shrink-0" />
                <span className="hidden lg:block text-sm font-medium">{label}</span>
                {active && (
                  <div className="hidden lg:block ml-auto w-1.5 h-1.5 rounded-full"
                    style={{ background: 'hsl(185 100% 50%)' }} />
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Sign out */}
        <div className="p-2 border-t" style={{ borderColor: 'hsl(var(--sidebar-border))' }}>
          <button
            onClick={handleSignOut}
            className="flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 w-full hover:bg-white/5"
            style={{ color: 'hsl(var(--muted-foreground))' }}
          >
            <LogOut className="w-5 h-5 flex-shrink-0" />
            <span className="hidden lg:block text-sm font-medium">Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 overflow-auto relative">
        {/* Background video */}
        <video
          autoPlay
          loop
          muted
          playsInline
          className="fixed inset-0 w-full h-full object-cover opacity-[0.08] pointer-events-none -z-10"
        >
          <source src="/bg-video.mp4" type="video/mp4" />
        </video>
        <div className="fixed inset-0 bg-background/85 pointer-events-none -z-10" />
        <div className="relative z-0">
          {children}
        </div>
      </main>
    </div>
  );
}
