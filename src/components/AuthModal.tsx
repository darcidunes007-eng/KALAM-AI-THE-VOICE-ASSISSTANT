import React, { useState } from 'react';
import { Eye, EyeOff, Loader2, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function AuthModal({ isOpen, onClose, onSuccess }: AuthModalProps) {
  const {
    authLoading,
    authError,
    clearAuthError,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    resetPassword,
    enterGuestMode,
  } = useAuth();

  const [mode, setMode] = useState<'signin' | 'signup' | 'forgot'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [consentChecked, setConsentChecked] = useState(true);
  const [localMsg, setLocalMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleGoogle = async () => {
    setLocalMsg(null);
    const ok = await signInWithGoogle();
    if (ok) {
      onSuccess();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalMsg(null);
    clearAuthError();

    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setLocalMsg('Please enter a valid email address.');
      return;
    }

    if (mode === 'forgot') {
      const ok = await resetPassword(email);
      if (ok) {
        setLocalMsg('If an account exists for this email, a password reset link has been sent.');
      }
      return;
    }

    if (password.length < 6) {
      setLocalMsg('Password must be at least 6 characters.');
      return;
    }

    if (mode === 'signup') {
      if (!name.trim()) {
        setLocalMsg('Please enter your name.');
        return;
      }
      if (!consentChecked) {
        setLocalMsg('Please confirm the privacy and data handling notice to continue.');
        return;
      }
      const ok = await signUpWithEmail(name, email, password);
      if (ok) onSuccess();
    } else {
      const ok = await signInWithEmail(email, password);
      if (ok) onSuccess();
    }
  };

  const handleGuest = () => {
    enterGuestMode();
    onSuccess();
  };

  const displayError = localMsg || authError;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-portal-title"
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="max-w-md w-full rounded-2xl bg-[#171821] border border-[#D4AF70]/30 p-6 sm:p-8 space-y-6 shadow-2xl my-auto">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs tracking-[0.16em] uppercase text-[#D4AF70]">
              KALAM AI Access Portal
            </p>
            <h2 id="auth-portal-title" className="text-2xl font-display font-semibold text-[#F7F3EA]">
              {mode === 'signin' && 'Welcome Back'}
              {mode === 'signup' && 'Create Citizen Account'}
              {mode === 'forgot' && 'Reset Password'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in portal"
            className="p-1.5 rounded-lg text-[#AAA6A0] hover:text-[#F7F3EA]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Tabs */}
        {mode !== 'forgot' && (
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#101117] border border-[#D4AF70]/15">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setLocalMsg(null);
                clearAuthError();
              }}
              className={`py-2 text-xs font-semibold rounded-lg transition-colors ${
                mode === 'signin' ? 'bg-[#D4AF70] text-[#08090D]' : 'text-[#AAA6A0] hover:text-[#F7F3EA]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setLocalMsg(null);
                clearAuthError();
              }}
              className={`py-2 text-xs font-semibold rounded-lg transition-colors ${
                mode === 'signup' ? 'bg-[#D4AF70] text-[#08090D]' : 'text-[#AAA6A0] hover:text-[#F7F3EA]'
              }`}
            >
              Sign Up
            </button>
          </div>
        )}

        {/* Primary Google Authentication */}
        <button
          type="button"
          disabled={authLoading}
          onClick={handleGoogle}
          className="w-full flex items-center justify-center gap-3 px-4 py-3 rounded-xl bg-[#F7F3EA] text-[#08090D] text-sm font-semibold hover:bg-[#F5D78E] transition-colors disabled:opacity-60"
        >
          {authLoading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
          )}
          <span>Continue with Google</span>
        </button>

        <div className="flex items-center gap-3 text-xs text-[#AAA6A0]">
          <div className="h-[1px] flex-1 bg-[#D4AF70]/15" />
          <span>or with email</span>
          <div className="h-[1px] flex-1 bg-[#D4AF70]/15" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'signup' && (
            <div className="space-y-1.5">
              <label htmlFor="auth-name" className="block text-xs font-medium text-[#F7F3EA]">
                Full Name
              </label>
              <input
                id="auth-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#101117] border border-[#D4AF70]/25 text-sm text-[#F7F3EA] placeholder:text-[#AAA6A0]/60 focus:border-[#D4AF70] focus:outline-none"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="auth-email" className="block text-xs font-medium text-[#F7F3EA]">
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="citizen@example.com"
              autoComplete="email"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#101117] border border-[#D4AF70]/25 text-sm text-[#F7F3EA] placeholder:text-[#AAA6A0]/60 focus:border-[#D4AF70] focus:outline-none"
            />
          </div>

          {mode !== 'forgot' && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="auth-password" className="block text-xs font-medium text-[#F7F3EA]">
                  Password
                </label>
                {mode === 'signin' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot');
                      setLocalMsg(null);
                      clearAuthError();
                    }}
                    className="text-xs text-[#D4AF70] hover:text-[#F5D78E]"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-[#101117] border border-[#D4AF70]/25 text-sm text-[#F7F3EA] placeholder:text-[#AAA6A0]/60 focus:border-[#D4AF70] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#AAA6A0] hover:text-[#F7F3EA]"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          )}

          {mode === 'signup' && (
            <label className="flex items-start gap-2.5 text-xs text-[#AAA6A0] cursor-pointer">
              <input
                type="checkbox"
                checked={consentChecked}
                onChange={(e) => setConsentChecked(e.target.checked)}
                className="mt-0.5 accent-[#D4AF70]"
              />
              <span>
                I understand KALAM AI stores only my conversation history and preferences under my account and is not an official government portal.
              </span>
            </label>
          )}

          {displayError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-[#20212B] border border-[#D4AF70]/40 text-xs text-[#F5D78E] leading-relaxed"
            >
              {displayError}
            </div>
          )}

          <button
            type="submit"
            disabled={authLoading}
            className="w-full py-3 rounded-xl bg-[#D4AF70] text-[#08090D] text-sm font-semibold hover:bg-[#F5D78E] transition-colors disabled:opacity-60"
          >
            {mode === 'signin' && 'Sign In with Email'}
            {mode === 'signup' && 'Create Account'}
            {mode === 'forgot' && 'Send Reset Link'}
          </button>

          {mode === 'forgot' && (
            <button
              type="button"
              onClick={() => setMode('signin')}
              className="w-full text-xs text-[#AAA6A0] hover:text-[#F7F3EA] py-1"
            >
              Back to Sign In
            </button>
          )}
        </form>

        <div className="pt-3 border-t border-[#D4AF70]/15 space-y-3">
          <button
            type="button"
            onClick={handleGuest}
            className="w-full py-2.5 rounded-xl border border-[#D4AF70]/30 text-xs font-medium text-[#F7F3EA] hover:border-[#D4AF70] hover:bg-[#20212B] transition-colors"
          >
            Continue as Guest (Session Not Saved to Cloud)
          </button>
          <p className="flex items-center justify-center gap-1.5 text-[11px] text-[#AAA6A0]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#D4AF70]" />
            <span>Private user-isolated sessions via Firebase Security</span>
          </p>
        </div>
      </div>
    </div>
  );
}
