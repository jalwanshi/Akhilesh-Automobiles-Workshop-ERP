import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  EmailAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
  type User,
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { firebaseAuth, firestoreDb, isFirebaseConfigured } from '@/lib/firebase';
import { INACTIVITY_TIMEOUT_MS } from '@/constants/business';
import { useIdleTimeout } from '@/hooks/useIdleTimeout';
import {
  cachePinConfigLocally,
  getCachedPinConfig,
  hashPin,
  resetPinAttempts,
  verifyPinHash,
  type PinConfig,
} from './pinSecurity';

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  firebaseReady: boolean;
  authError: string | null;
  pinConfig: PinConfig;
  isPinLocked: boolean;
  login: (email: string, password: string, rememberSession: boolean) => Promise<void>;
  logout: () => Promise<void>;
  sendResetEmail: (email: string) => Promise<void>;
  lockScreen: () => void;
  unlockWithPin: (pin: string) => Promise<boolean>;
  unlockWithPassword: (password: string) => Promise<void>;
  changeOwnerPassword: (currentPassword: string, newPassword: string) => Promise<void>;
  configurePin: (currentPassword: string, newPin: string | null) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const DEFAULT_PIN_CONFIG: PinConfig = {
  pinEnabled: false,
  pinHash: null,
  pinSalt: null,
};

function mapFirebaseAuthError(code: string): string {
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. Please check your credentials.';
    case 'auth/too-many-requests':
      return 'Too many failed attempts. Please wait a few minutes and try again.';
    case 'auth/network-request-failed':
      return 'Network error. Please check your internet connection.';
    case 'auth/user-disabled':
      return 'This owner account has been disabled in Firebase.';
    default:
      return 'Authentication failed. Please try again.';
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const firebaseReady = isFirebaseConfigured();
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [pinConfig, setPinConfig] = useState<PinConfig>(DEFAULT_PIN_CONFIG);
  const [isPinLocked, setIsPinLocked] = useState(false);

  const loadPinConfig = useCallback(async () => {
    const cached = await getCachedPinConfig();
    if (cached) {
      setPinConfig(cached);
    }

    if (!firestoreDb) return;
    try {
      const snap = await getDoc(doc(firestoreDb, 'settings', 'business'));
      if (snap.exists()) {
        const data = snap.data();
        const remoteConfig: PinConfig = {
          pinEnabled: Boolean(data.pinEnabled),
          pinHash: typeof data.pinHash === 'string' ? data.pinHash : null,
          pinSalt: typeof data.pinSalt === 'string' ? data.pinSalt : null,
        };
        setPinConfig(remoteConfig);
        await cachePinConfigLocally(remoteConfig);
      }
    } catch {
      // Offline or rules not deployed yet — rely on cached config
    }
  }, []);

  useEffect(() => {
    if (!firebaseReady || !firebaseAuth) {
      setIsLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(firebaseAuth, async (fbUser) => {
      if (fbUser) {
        setUser(fbUser);
        setAuthError(null);
        await loadPinConfig();
      } else {
        setUser(null);
        setIsPinLocked(false);
      }
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, [firebaseReady, loadPinConfig]);

  // 15-minute inactivity timeout triggers PIN lock if PIN is enabled
  useIdleTimeout(
    Boolean(user && pinConfig.pinEnabled && !isPinLocked),
    INACTIVITY_TIMEOUT_MS,
    () => setIsPinLocked(true),
  );

  const login = useCallback(
    async (email: string, password: string, rememberSession: boolean) => {
      if (!firebaseAuth) {
        throw new Error('Firebase is not configured. Check your .env.local variables.');
      }
      const normalizedEmail = email.trim().toLowerCase();
      try {
        setAuthError(null);
        await setPersistence(
          firebaseAuth,
          rememberSession ? browserLocalPersistence : browserSessionPersistence,
        );
        await signInWithEmailAndPassword(firebaseAuth, normalizedEmail, password);
        setIsPinLocked(false);
      } catch (err: unknown) {
        const code = (err as { code?: string }).code ?? '';
        const msg = mapFirebaseAuthError(code);
        setAuthError(msg);
        throw new Error(msg);
      }
    },
    [],
  );

  const logout = useCallback(async () => {
    if (!firebaseAuth) return;
    await signOut(firebaseAuth);
    setUser(null);
    setIsPinLocked(false);
  }, []);

  const sendResetEmail = useCallback(async (email: string) => {
    if (!firebaseAuth) {
      throw new Error('Firebase is not configured.');
    }
    const normalizedEmail = email.trim().toLowerCase();
    try {
      await sendPasswordResetEmail(firebaseAuth, normalizedEmail);
    } catch (err: unknown) {
      const code = (err as { code?: string }).code ?? '';
      throw new Error(mapFirebaseAuthError(code));
    }
  }, []);

  const lockScreen = useCallback(() => {
    if (pinConfig.pinEnabled) {
      setIsPinLocked(true);
    }
  }, [pinConfig.pinEnabled]);

  const unlockWithPin = useCallback(
    async (pin: string): Promise<boolean> => {
      if (!pinConfig.pinHash || !pinConfig.pinSalt) return false;
      const valid = await verifyPinHash(pin, pinConfig.pinHash, pinConfig.pinSalt);
      if (valid) {
        await resetPinAttempts();
        setIsPinLocked(false);
      }
      return valid;
    },
    [pinConfig],
  );

  const reauthOwner = useCallback(
    async (currentPassword: string) => {
      if (!user || !user.email) throw new Error('No authenticated owner session.');
      const credential = EmailAuthProvider.credential(user.email, currentPassword);
      try {
        await reauthenticateWithCredential(user, credential);
      } catch (err: unknown) {
        const code = (err as { code?: string }).code ?? '';
        if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
          throw new Error('Current password is incorrect.');
        }
        throw new Error(mapFirebaseAuthError(code));
      }
    },
    [user],
  );

  const unlockWithPassword = useCallback(
    async (password: string) => {
      await reauthOwner(password);
      await resetPinAttempts();
      setIsPinLocked(false);
    },
    [reauthOwner],
  );

  const changeOwnerPassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      await reauthOwner(currentPassword);
      if (!user) throw new Error('Not authenticated.');
      await updatePassword(user, newPassword);
    },
    [reauthOwner, user],
  );

  const configurePin = useCallback(
    async (currentPassword: string, newPin: string | null) => {
      await reauthOwner(currentPassword);
      if (!firestoreDb) throw new Error('Firestore is not configured.');

      let nextConfig: PinConfig;
      if (newPin === null) {
        nextConfig = { pinEnabled: false, pinHash: null, pinSalt: null };
      } else {
        const { pinHash, pinSalt } = await hashPin(newPin);
        nextConfig = { pinEnabled: true, pinHash, pinSalt };
      }

      await setDoc(
        doc(firestoreDb, 'settings', 'business'),
        {
          ...nextConfig,
          updatedAt: new Date().toISOString(),
        },
        { merge: true },
      );

      await cachePinConfigLocally(nextConfig);
      await resetPinAttempts();
      setPinConfig(nextConfig);
      setIsPinLocked(false);
    },
    [reauthOwner],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        firebaseReady,
        authError,
        pinConfig,
        isPinLocked,
        login,
        logout,
        sendResetEmail,
        lockScreen,
        unlockWithPin,
        unlockWithPassword,
        changeOwnerPassword,
        configurePin,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

