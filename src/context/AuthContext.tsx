import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import type { User as FirebaseUser } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase.ts';
import type { UserProfile } from '../types/store.ts';

interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
  profile: UserProfile | null;
  loading: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<UserProfile | null>;
  signOutUser: () => Promise<void>;
  authFetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
  refreshProfile: () => Promise<UserProfile | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const tokenRef = useRef<string | null>(null);

  const syncProfile = useCallback(async (user: FirebaseUser): Promise<UserProfile | null> => {
    try {
      const token = await user.getIdToken();
      tokenRef.current = token;

      const res = await fetch('/api/auth/me', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || 'Unable to verify user profile.');
      }
      const data = await res.json();
      setProfile(data.user);
      setAuthError(null);
      return data.user as UserProfile;
    } catch (error) {
      console.error('Failed to sync profile:', error);
      setAuthError(
        error instanceof Error ? error.message : 'Authentication sync failed.',
      );
      return null;
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        await syncProfile(user);
      } else {
        tokenRef.current = null;
        setProfile(null);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, [syncProfile]);

  const signInWithGoogle = useCallback(async (): Promise<UserProfile | null> => {
    setAuthError(null);
    try {
      const credential = await signInWithPopup(auth, googleAuthProvider);
      setFirebaseUser(credential.user);
      return await syncProfile(credential.user);
    } catch (error) {
      console.error('Google sign-in error:', error);
      const message =
        error instanceof Error ? error.message : 'Sign-in was cancelled.';
      setAuthError(message);
      return null;
    }
  }, [syncProfile]);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    tokenRef.current = null;
    setFirebaseUser(null);
    setProfile(null);
    setAuthError(null);
  }, []);

  const authFetch = useCallback(
    async (input: RequestInfo | URL, init: RequestInit = {}) => {
      const currentUser = auth.currentUser;
      let token = tokenRef.current;
      if (currentUser) {
        token = await currentUser.getIdToken();
        tokenRef.current = token;
      }

      const headers = new Headers(init.headers);
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      if (init.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }

      return fetch(input, {
        ...init,
        headers,
      });
    },
    [],
  );

  const refreshProfile = useCallback(async () => {
    if (!auth.currentUser) return null;
    return syncProfile(auth.currentUser);
  }, [syncProfile]);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        loading,
        authError,
        signInWithGoogle,
        signOutUser,
        authFetch,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider.');
  }
  return ctx;
}
