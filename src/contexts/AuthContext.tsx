import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { auth, googleProvider } from '../firebase';
import {
  ensureUserProfile,
  updateUserPreferences,
  type UserProfileRecord,
} from '../services/firestoreService';
import type { SupportedLanguage } from '../utils/languages';

interface AuthContextValue {
  user: User | null;
  profile: UserProfileRecord | null;
  authReady: boolean;
  authLoading: boolean;
  authError: string | null;
  isGuestMode: boolean;
  selectedLanguage: SupportedLanguage;
  setSelectedLanguage: (lang: SupportedLanguage) => void;
  enterGuestMode: () => void;
  exitGuestMode: () => void;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<boolean>;
  signInWithEmail: (email: string, password: string) => Promise<boolean>;
  signUpWithEmail: (name: string, email: string, password: string) => Promise<boolean>;
  resetPassword: (email: string) => Promise<boolean>;
  resendVerificationEmail: () => Promise<boolean>;
  logOut: () => Promise<void>;
  savePreferences: (
    updates: Partial<Pick<UserProfileRecord, 'displayName' | 'preferredLanguage' | 'autoPlayVoice' | 'speechRate'>>,
  ) => Promise<void>;
  getIdToken: () => Promise<string | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function mapFirebaseAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Google sign-in was cancelled before completing.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the sign-in popup. Please allow popups for this site and try again.';
    case 'auth/network-request-failed':
      return 'Network connection error during sign-in. Please check your internet connection.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email using another sign-in method.';
    case 'auth/operation-not-allowed':
      return 'Email/password sign-in is not currently enabled in Firebase Console for this project. Please use Google Sign-In or enable the Email/Password provider in Firebase Authentication.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. Please check your credentials and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a few minutes before trying again.';
    default:
      return err instanceof Error ? err.message : 'Authentication failed. Please try again.';
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfileRecord | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isGuestMode, setIsGuestMode] = useState(false);
  const [selectedLanguage, setSelectedLanguageState] = useState<SupportedLanguage>('English');

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser && firebaseUser.emailVerified) {
        setIsGuestMode(false);
        try {
          const loaded = await ensureUserProfile(
            firebaseUser.uid,
            firebaseUser.displayName || 'Citizen',
            firebaseUser.email,
            selectedLanguage,
          );
          setProfile(loaded);
          setSelectedLanguageState(loaded.preferredLanguage);
        } catch {
          // Graceful fallback if Firestore rule or quota rejects initial profile sync
          setProfile({
            uid: firebaseUser.uid,
            displayName: firebaseUser.displayName || 'Citizen',
            email: firebaseUser.email || undefined,
            preferredLanguage: selectedLanguage,
            autoPlayVoice: false,
            speechRate: 1.0,
          });
        }
      } else {
        setProfile(null);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  const setSelectedLanguage = useCallback(
    (lang: SupportedLanguage) => {
      setSelectedLanguageState(lang);
      if (user && user.emailVerified) {
        setProfile((prev) => (prev ? { ...prev, preferredLanguage: lang } : prev));
        void updateUserPreferences(user.uid, { preferredLanguage: lang }).catch(() => {
          // Ignore transient preference write failure
        });
      }
    },
    [user],
  );

  const enterGuestMode = useCallback(() => {
    setAuthError(null);
    setIsGuestMode(true);
  }, []);

  const exitGuestMode = useCallback(() => {
    setIsGuestMode(false);
  }, []);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      setIsGuestMode(false);
      return true;
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
      return false;
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      if (!cred.user.emailVerified) {
        setAuthError('Please verify your email address before accessing cloud history. Check your inbox or click Resend Verification.');
        return false;
      }
      setIsGuestMode(false);
      return true;
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
      return false;
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const signUpWithEmail = useCallback(async (name: string, email: string, password: string) => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      if (name.trim()) {
        await updateProfile(cred.user, { displayName: name.trim().slice(0, 120) });
      }
      await sendEmailVerification(cred.user);
      setAuthError('Account created. A verification link has been sent to your email address. Verify your email, then sign in.');
      return false;
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
      return false;
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      return true;
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
      return false;
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) return false;
    setAuthLoading(true);
    setAuthError(null);
    try {
      await sendEmailVerification(auth.currentUser);
      return true;
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
      return false;
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const logOut = useCallback(async () => {
    setAuthLoading(true);
    try {
      await signOut(auth);
      setProfile(null);
      setIsGuestMode(false);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const savePreferences = useCallback(
    async (
      updates: Partial<Pick<UserProfileRecord, 'displayName' | 'preferredLanguage' | 'autoPlayVoice' | 'speechRate'>>,
    ) => {
      if (updates.preferredLanguage) {
        setSelectedLanguageState(updates.preferredLanguage);
      }
      if (user && user.emailVerified) {
        setProfile((prev) => (prev ? { ...prev, ...updates } : prev));
        await updateUserPreferences(user.uid, updates);
      }
    },
    [user],
  );

  const getIdToken = useCallback(async (): Promise<string | null> => {
    if (!auth.currentUser) return null;
    try {
      return await auth.currentUser.getIdToken();
    } catch {
      return null;
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        authReady,
        authLoading,
        authError,
        isGuestMode,
        selectedLanguage,
        setSelectedLanguage,
        enterGuestMode,
        exitGuestMode,
        clearAuthError,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        resetPassword,
        resendVerificationEmail,
        logOut,
        savePreferences,
        getIdToken,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
