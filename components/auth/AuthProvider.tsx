'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import Link from 'next/link';
import { useUser as useClerkUser, useClerk } from '@clerk/nextjs';
import { auth_client } from '@/lib/auth-client';
import { clear_legacy_cover_letter_keys } from '@/lib/client-cover-letter-store';
import { clear_legacy_resume_keys } from '@/lib/client-resume-store';

const rawKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || '';
export const isRealClerkKey = Boolean(
  rawKey &&
  rawKey.startsWith('pk_') &&
  !rawKey.includes('callback.ai') &&
  !rawKey.includes('your_clerk') &&
  rawKey !== 'pk_test_Y2xlcmsuY2FsbGJhY2suYWkk'
);

export interface AppUser {
  id: string;
  fullName: string;
  firstName: string;
  lastName: string;
  primaryEmailAddress: { emailAddress: string };
  imageUrl: string;
}

interface AuthContextType {
  isSignedIn: boolean;
  isLoaded: boolean;
  user: AppUser | null;
  signOut: (options?: { redirectUrl?: string }) => Promise<void>;
  login: (userIdentifier: string, name?: string) => void;
}

const AuthContext = createContext<AuthContextType>({
  isSignedIn: false,
  isLoaded: true,
  user: null,
  signOut: async () => {},
  login: () => {},
});

const cached_profile_prefixes = [
  'callback_ai_saved_resume_',
  'active_resume_data',
  'active_candidate_name',
  'is_authenticated',
  'user_name',
  'user_email',
];

export const clear_cached_profile = () => {
  if (typeof window === 'undefined') return;
  clear_legacy_resume_keys();
  clear_legacy_cover_letter_keys();
  Object.keys(localStorage)
    .filter((key) => cached_profile_prefixes.some((prefix) => key.startsWith(prefix)))
    .forEach((key) => localStorage.removeItem(key));
};

export function ClerkAuthProvider({ children }: { children: React.ReactNode }) {
  const { user: clerkUser, isLoaded, isSignedIn } = useClerkUser();
  const { signOut: clerkSignOut } = useClerk();

  const mappedUser: AppUser | null = isSignedIn && clerkUser
    ? {
        id: clerkUser.id,
        fullName:
          [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(' ') ||
          clerkUser.username ||
          'Candidate',
        firstName: clerkUser.firstName || 'Candidate',
        lastName: clerkUser.lastName || '',
        primaryEmailAddress: {
          emailAddress: clerkUser.primaryEmailAddress?.emailAddress || '',
        },
        imageUrl: clerkUser.imageUrl || '',
      }
    : null;

  const handleSignOut = async (options?: { redirectUrl?: string }) => {
    clear_cached_profile();
    await clerkSignOut({ redirectUrl: options?.redirectUrl || '/' });
  };

  return (
    <AuthContext.Provider
      value={{
        isLoaded,
        isSignedIn: Boolean(isSignedIn),
        user: mappedUser,
        signOut: handleSignOut,
        login: () => {},
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function FallbackAuthProvider({ children }: { children: React.ReactNode }) {
  const { data: session, isPending } = auth_client.useSession();
  const [localUser, setLocalUser] = useState<AppUser | null>(null);
  const [isLocalLoaded, setIsLocalLoaded] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const isAuth = localStorage.getItem('is_authenticated') === 'true';
      const storedName = localStorage.getItem('user_name');
      const storedEmail = localStorage.getItem('user_email');
      if (isAuth && storedEmail) {
        const parts = (storedName || 'Candidate').split(' ');
        setLocalUser({
          id: 'user_' + storedEmail.split('@')[0],
          fullName: storedName || 'Candidate',
          firstName: parts[0] || 'Candidate',
          lastName: parts.slice(1).join(' '),
          primaryEmailAddress: { emailAddress: storedEmail },
          imageUrl: '',
        });
      }
      setIsLocalLoaded(true);
    }
  }, []);

  let activeUser: AppUser | null = null;
  let activeSignedIn = false;

  if (session?.user) {
    const parts = session.user.name.split(' ');
    activeUser = {
      id: session.user.id,
      fullName: session.user.name,
      firstName: parts[0] || session.user.name,
      lastName: parts.slice(1).join(' '),
      primaryEmailAddress: { emailAddress: session.user.email },
      imageUrl: session.user.image || '',
    };
    activeSignedIn = true;
  } else if (localUser) {
    activeUser = localUser;
    activeSignedIn = true;
  }

  const handleSignOut = async (options?: { redirectUrl?: string }) => {
    clear_cached_profile();
    try {
      await auth_client.signOut();
    } catch (e) {
      // Ignore
    }
    setLocalUser(null);
    if (options?.redirectUrl && typeof window !== 'undefined') {
      window.location.href = options.redirectUrl;
    }
  };

  const handleLogin = (userIdentifier: string, name?: string) => {
    const finalName = name || userIdentifier.split('@')[0].replace(/[._-]/g, ' ') || 'Candidate';
    const capName = finalName.charAt(0).toUpperCase() + finalName.slice(1);
    const email = userIdentifier.includes('@') ? userIdentifier : `${userIdentifier}@candidate.ai`;
    if (typeof window !== 'undefined') {
      localStorage.setItem('is_authenticated', 'true');
      localStorage.setItem('user_name', capName);
      localStorage.setItem('user_email', email);
    }
    const parts = capName.split(' ');
    setLocalUser({
      id: 'user_' + email.split('@')[0],
      fullName: capName,
      firstName: parts[0],
      lastName: parts.slice(1).join(' '),
      primaryEmailAddress: { emailAddress: email },
      imageUrl: '',
    });
  };

  return (
    <AuthContext.Provider
      value={{
        isLoaded: !isPending && isLocalLoaded,
        isSignedIn: activeSignedIn,
        user: activeUser,
        signOut: handleSignOut,
        login: handleLogin,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  if (isRealClerkKey) {
    return <ClerkAuthProvider>{children}</ClerkAuthProvider>;
  }
  return <FallbackAuthProvider>{children}</FallbackAuthProvider>;
}

export function useAppAuth() {
  const ctx = useContext(AuthContext);
  return {
    isLoaded: ctx.isLoaded,
    isSignedIn: ctx.isSignedIn,
    userId: ctx.user?.id || null,
    sessionId: ctx.isSignedIn ? 'sess_active' : null,
    signOut: ctx.signOut,
    login: ctx.login,
    getToken: async () => null,
  };
}

export function useAppUser() {
  const ctx = useContext(AuthContext);
  return {
    isLoaded: ctx.isLoaded,
    isSignedIn: ctx.isSignedIn,
    user: ctx.user,
    login: ctx.login,
  };
}

export const useUser = useAppUser;
export const useAuth = useAppAuth;

export function UserButton({ afterSignOutUrl = '/' }: { afterSignOutUrl?: string }) {
  const { isSignedIn, signOut } = useAppAuth();
  const { user } = useAppUser();
  const [isOpen, setIsOpen] = useState(false);

  if (!isSignedIn) {
    return (
      <Link
        href="/sign-in"
        className="px-3.5 py-1.5 rounded-full bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 font-bold text-xs shadow-2xs hover:shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
      >
        <span>Sign In</span>
      </Link>
    );
  }

  const initials = user?.fullName
    ? user.fullName
        .split(' ')
        .map((n: string) => n[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'U';

  return (
    <div className="relative inline-block text-left">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-8 h-8 rounded-full bg-[#1C152E] text-white flex items-center justify-center font-bold text-xs shadow-xs hover:ring-2 hover:ring-[#1C152E]/20 transition-all cursor-pointer overflow-hidden"
      >
        {user?.imageUrl ? (
          <img src={user.imageUrl} alt={user.fullName} className="w-full h-full object-cover" />
        ) : (
          <span>{initials}</span>
        )}
      </button>
      {isOpen && (
        <div className="absolute right-0 mt-2 w-48 bg-white rounded-2xl shadow-xl border border-slate-200 py-2 z-50 animate-in fade-in zoom-in-95 duration-150">
          <div className="px-3 py-1.5 border-b border-slate-100">
            <p className="text-xs font-bold text-slate-800">{user?.fullName || 'Candidate'}</p>
            <p className="text-[10px] text-slate-400 truncate">
              {user?.primaryEmailAddress?.emailAddress || ''}
            </p>
          </div>
          <Link
            href="/dashboard"
            onClick={() => setIsOpen(false)}
            className="block px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50 font-medium"
          >
            Dashboard
          </Link>
          <button
            type="button"
            onClick={async () => {
              if (signOut) await signOut();
              setIsOpen(false);
              window.location.href = afterSignOutUrl;
            }}
            className="w-full text-left px-3 py-1.5 text-xs text-rose-600 hover:bg-rose-50 font-bold cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      )}
    </div>
  );
}
