import { useEffect, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { LandingPage } from './components/LandingPage.tsx';
import { AuthPages } from './components/AuthPages.tsx';
import { WorkspaceShell } from './components/WorkspaceShell.tsx';

type PublicRoute = 'landing' | 'login' | 'register' | 'forgot';

function routeFromPath(pathname: string): PublicRoute {
  if (pathname === '/login') return 'login';
  if (pathname === '/register') return 'register';
  if (pathname === '/forgot-password') return 'forgot';
  return 'landing';
}

function pathFromRoute(route: PublicRoute): string {
  if (route === 'login') return '/login';
  if (route === 'register') return '/register';
  if (route === 'forgot') return '/forgot-password';
  return '/';
}

function BizzNestAppInner() {
  const { isAuthenticated, initializing, toasts, dismissToast } = useAuth();
  const [publicRoute, setPublicRoute] = useState<PublicRoute>(() =>
    routeFromPath(window.location.pathname)
  );

  useEffect(() => {
    const onPopState = () => {
      setPublicRoute(routeFromPath(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigatePublic = (next: PublicRoute) => {
    setPublicRoute(next);
    const nextPath = pathFromRoute(next);
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  return (
    <>
      {initializing ? (
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
          <div className="flex items-center gap-3 text-sm text-slate-600">
            <Loader2 className="w-5 h-5 animate-spin text-[#0B1F3A]" />
            <span>Loading BizzNest...</span>
          </div>
        </div>
      ) : isAuthenticated ? (
        <WorkspaceShell />
      ) : publicRoute === 'landing' ? (
        <LandingPage onNavigate={(r) => navigatePublic(r)} />
      ) : (
        <AuthPages mode={publicRoute} onSwitchMode={(m) => navigatePublic(m)} />
      )}

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2.5rem)]"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`px-4 py-3 rounded-lg border shadow-lg text-xs font-medium flex items-start justify-between gap-3 ${
                t.type === 'success'
                  ? 'bg-emerald-950 text-emerald-50 border-emerald-800'
                  : t.type === 'error'
                    ? 'bg-red-950 text-red-50 border-red-800'
                    : 'bg-[#0B1F3A] text-slate-50 border-slate-700'
              }`}
            >
              <span className="leading-relaxed">{t.text}</span>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                aria-label="Dismiss notification"
                className="text-white/70 hover:text-white shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BizzNestAppInner />
    </AuthProvider>
  );
}
