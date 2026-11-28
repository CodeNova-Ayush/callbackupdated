'use client';

import React, { Component, ReactNode } from 'react';
import { ClerkProvider } from '@clerk/nextjs';
import { AuthProvider } from './AuthProvider';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class ClerkErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.warn('[SafeClerkProvider] Clerk failed to load, falling back to LocalAuth:', error);
  }

  render() {
    if (this.state.hasError) {
      return <AuthProvider>{this.props.children}</AuthProvider>;
    }
    return this.props.children;
  }
}

export function SafeClerkProvider({
  children,
  publishableKey,
}: {
  children: ReactNode;
  publishableKey?: string;
}) {
  const cleanKey = (publishableKey || process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || '').trim();
  const isValidClerk = Boolean(
    cleanKey &&
    cleanKey.startsWith('pk_') &&
    cleanKey.length > 20 &&
    !cleanKey.includes('callback.ai') &&
    !cleanKey.includes('your_clerk')
  );

  if (!isValidClerk) {
    return <AuthProvider>{children}</AuthProvider>;
  }

  return (
    <ClerkErrorBoundary>
      <ClerkProvider
        publishableKey={cleanKey}
        signInFallbackRedirectUrl="/dashboard"
        signUpFallbackRedirectUrl="/dashboard"
      >
        <AuthProvider>{children}</AuthProvider>
      </ClerkProvider>
    </ClerkErrorBoundary>
  );
}

