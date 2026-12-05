import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut as firebaseSignOut } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase.ts';
import { apiRequest } from '../lib/api.ts';
import type {
  AuthSessionPayload,
  BusinessProfile,
  UserProfile,
  UserSubscriptionDTO,
} from '../shared/types.ts';

export interface ToastMessage {
  id: number;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface AuthContextValue {
  token: string | null;
  user: UserProfile | null;
  business: BusinessProfile | null;
  subscription: UserSubscriptionDTO | null;
  hasDemoData: boolean;
  isDemoMode: boolean;
  setIsDemoMode: (val: boolean) => void;
  initializing: boolean;
  isAuthenticated: boolean;
  toasts: ToastMessage[];
  pushToast: (type: ToastMessage['type'], text: string) => void;
  dismissToast: (id: number) => void;
  getActiveToken: () => Promise<string | null>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (payload: {
    fullName: string;
    email: string;
    password: string;
    businessName: string;
    businessType: string;
    phone?: string;
  }) => Promise<void>;
  loginWithGoogle: (extra?: { businessName?: string; businessType?: string }) => Promise<void>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
  setUser: React.Dispatch<React.SetStateAction<UserProfile | null>>;
  setBusiness: React.Dispatch<React.SetStateAction<BusinessProfile | null>>;
  setSubscription: React.Dispatch<React.SetStateAction<UserSubscriptionDTO | null>>;
  setHasDemoData: React.Dispatch<React.SetStateAction<boolean>>;
  updateToken: (newToken: string) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Auth token stored strictly in React memory (never localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const tokenRef = useRef<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [business, setBusiness] = useState<BusinessProfile | null>(null);
  const [subscription, setSubscription] = useState<UserSubscriptionDTO | null>(null);
  const [hasDemoData, setHasDemoData] = useState(false);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [initializing, setInitializing] = useState(true);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastIdRef = useRef(1);

  const pushToast = useCallback((type: ToastMessage['type'], text: string) => {
    const id = toastIdRef.current++;
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const updateToken = useCallback((newToken: string | null) => {
    tokenRef.current = newToken;
    setToken(newToken);
  }, []);

  const applySession = useCallback(
    (payload: AuthSessionPayload) => {
      updateToken(payload.token);
      setUser(payload.user);
      setBusiness(payload.business);
      setSubscription(payload.subscription);
      setHasDemoData(payload.hasDemoData);
    },
    [updateToken]
  );

  // Restore Firebase Google session if active on reload
  useEffect(() => {
    let active = true;
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!active) return;
      if (fbUser && !tokenRef.current?.startsWith('bt.')) {
        try {
          const idToken = await fbUser.getIdToken();
          const data = await apiRequest<AuthSessionPayload>('/api/auth/google', {
            method: 'POST',
            body: { idToken },
          });
          if (active) applySession(data);
        } catch (err) {
          console.error('Failed to sync Google session:', err);
        }
      }
      if (active) setInitializing(false);
    });
    return () => {
      active = false;
      unsub();
    };
  }, [applySession]);

  const getActiveToken = useCallback(async (): Promise<string | null> => {
    if (tokenRef.current?.startsWith('bt.')) {
      return tokenRef.current;
    }
    if (auth.currentUser) {
      const fresh = await auth.currentUser.getIdToken();
      updateToken(fresh);
      return fresh;
    }
    return tokenRef.current;
  }, [updateToken]);

  const refreshSession = useCallback(async () => {
    const activeToken = await getActiveToken();
    if (!activeToken) return;
    const data = await apiRequest<{
      user: UserProfile;
      business: BusinessProfile;
      subscription: UserSubscriptionDTO;
      hasDemoData: boolean;
    }>('/api/auth/me', { token: activeToken });
    setUser(data.user);
    setBusiness(data.business);
    setSubscription(data.subscription);
    setHasDemoData(data.hasDemoData);
    if (!data.hasDemoData) {
      setIsDemoMode(false);
    }
  }, [getActiveToken]);

  const loginWithEmail = useCallback(
    async (email: string, password: string) => {
      const data = await apiRequest<AuthSessionPayload>('/api/auth/login', {
        method: 'POST',
        body: { email, password },
      });
      applySession(data);
      pushToast('success', `Welcome back, ${data.user.fullName}.`);
    },
    [applySession, pushToast]
  );

  const registerWithEmail = useCallback(
    async (payload: {
      fullName: string;
      email: string;
      password: string;
      businessName: string;
      businessType: string;
      phone?: string;
    }) => {
      const data = await apiRequest<AuthSessionPayload>('/api/auth/register', {
        method: 'POST',
        body: payload,
      });
      applySession(data);
      pushToast('success', `Workspace created for ${data.business.name}.`);
    },
    [applySession, pushToast]
  );

  const loginWithGoogle = useCallback(
    async (extra?: { businessName?: string; businessType?: string }) => {
      const result = await signInWithPopup(auth, googleAuthProvider);
      const idToken = await result.user.getIdToken();
      const data = await apiRequest<AuthSessionPayload>('/api/auth/google', {
        method: 'POST',
        body: {
          idToken,
          businessName: extra?.businessName,
          businessType: extra?.businessType,
        },
      });
      applySession(data);
      pushToast('success', `Signed in as ${data.user.fullName}.`);
    },
    [applySession, pushToast]
  );

  const logout = useCallback(async () => {
    const activeToken = tokenRef.current;
    try {
      if (activeToken) {
        await apiRequest('/api/auth/logout', { method: 'POST', token: activeToken });
      }
    } catch {
      // Ignore network errors on logout
    }
    try {
      if (auth.currentUser) {
        await firebaseSignOut(auth);
      }
    } catch {
      // Ignore Firebase sign-out errors
    }
    updateToken(null);
    setUser(null);
    setBusiness(null);
    setSubscription(null);
    setHasDemoData(false);
    setIsDemoMode(false);
    pushToast('info', 'You have been signed out safely.');
  }, [pushToast, updateToken]);

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        business,
        subscription,
        hasDemoData,
        isDemoMode,
        setIsDemoMode,
        initializing,
        isAuthenticated: Boolean(token && user && business),
        toasts,
        pushToast,
        dismissToast,
        getActiveToken,
        loginWithEmail,
        registerWithEmail,
        loginWithGoogle,
        logout,
        refreshSession,
        setUser,
        setBusiness,
        setSubscription,
        setHasDemoData,
        updateToken,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
