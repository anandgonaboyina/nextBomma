'use client';

import { useState, useEffect } from 'react';
import { GoogleLogin } from '@react-oauth/google';

const API = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000').replace(/\/$/, '');

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  role?: 'user' | 'admin';
}

interface AuthModalProps {
  isOpen: boolean;
  initialMode?: 'login' | 'register';
  promptMessage?: string;
  onClose: () => void;
  onSuccess: (token: string, user: AuthUser) => void;
}

function PasswordField({
  label,
  value,
  onChange,
  placeholder = '••••••••',
  autoComplete = 'current-password',
  show,
  onToggleShow,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  autoComplete?: string;
  show: boolean;
  onToggleShow: () => void;
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-gray-700 mb-1">{label}</label>
      <div className="relative">
        <input
          type={show ? 'text' : 'password'}
          required
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full bg-white border border-gray-300 text-gray-900 rounded-lg pl-3.5 pr-10 py-2 text-sm focus:outline-none focus:border-blue-600"
        />
        <button
          type="button"
          onClick={onToggleShow}
          aria-label={show ? 'Hide password' : 'Show password'}
          className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400 hover:text-gray-600"
        >
          {show ? (
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" className="w-4 h-4">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 0 0 1.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.451 10.451 0 0 1 12 4.5c4.756 0 8.773 3.162 10.065 7.498a10.522 10.522 0 0 1-4.293 5.774M6.228 6.228 3 3m3.228 3.228 3.65 3.65m7.894 7.894L21 21m-3.228-3.228-3.65-3.65m0 0a3 3 0 1 0-4.243-4.243m4.242 4.242L9.88 9.88" />
            </svg>
          ) : (
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" className="w-4 h-4">
              <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 0 1 0-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178Z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
            </svg>
          )}
        </button>
      </div>
    </div>
  );
}

export default function AuthModal({
  isOpen,
  initialMode = 'login',
  promptMessage,
  onClose,
  onSuccess,
}: AuthModalProps) {
  const [tab, setTab] = useState<'login' | 'register'>(initialMode);
  const [loginMethod, setLoginMethod] = useState<'password' | 'otp'>('password');

  const [regStep, setRegStep] = useState<'email' | 'otp' | 'details'>('email');
  const [authSource, setAuthSource] = useState<'email' | 'google'>('email');

  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [loginOtpSent, setLoginOtpSent] = useState(false);
  const [setupToken, setSetupToken] = useState('');

  const [username, setUsername] = useState('');
  const [usernameStatus, setUsernameStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle');
  const [usernameMsg, setUsernameMsg] = useState('');

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setTab(initialMode);
    setRegStep('email');
    setLoginOtpSent(false);
    setError('');
    setInfo('');
  }, [initialMode, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (regStep !== 'details') return;
    const trimmed = username.trim();
    if (!trimmed) {
      setUsernameStatus('idle');
      setUsernameMsg('');
      return;
    }
    if (trimmed.length < 3) {
      setUsernameStatus('taken');
      setUsernameMsg('Minimum 3 characters required');
      return;
    }

    setUsernameStatus('checking');
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `${API}/api/users/check-username?username=${encodeURIComponent(trimmed)}`
        );
        const data = await res.json();
        setUsernameStatus(data.available ? 'available' : 'taken');
        setUsernameMsg(data.message || '');
      } catch {
        setUsernameStatus('idle');
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [username, regStep]);

  if (!isOpen) return null;

  const passwordsMismatch = confirmPassword.length > 0 && password !== confirmPassword;
  const showGoogleSection = tab === 'login' || (tab === 'register' && regStep === 'email');

  const finishAuth = (token: string, user: AuthUser) => {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
    onSuccess(token, user);
    onClose();
  };

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch(`${API}/api/users/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) return setError(data.message || 'Login failed');
      finishAuth(data.token, data.user);
    } catch {
      setError('Cannot reach server.');
    } finally {
      setLoading(false);
    }
  };

  const handleSendLoginOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const res = await fetch(`${API}/api/users/otp/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) return setError(data.message || 'Failed to send OTP');
      setLoginOtpSent(true);
      setOtp('');
      setInfo(`6-digit login code sent to ${email}.`);
    } catch {
      setError('Cannot reach server.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyLoginOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch(`${API}/api/users/otp/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, otp }),
      });
      const data = await res.json();
      if (!res.ok) return setError(data.message || 'Invalid OTP');

      if (data.needsSetup) {
        setTab('register');
        setAuthSource('email');
        setSetupToken(data.verificationToken || data.setupToken);
        setRegStep('details');
        setPassword('');
        setConfirmPassword('');
        setInfo(`Verified ${data.email}! Choose a unique username and password:`);
      } else {
        finishAuth(data.token, data.user);
      }
    } catch {
      setError('Cannot reach server.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSuccess = async (cred: { credential?: string }) => {
    if (!cred.credential) return;
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const res = await fetch(`${API}/api/users/google`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: cred.credential }),
      });
      const data = await res.json();
      if (!res.ok) return setError(data.message || 'Google authentication failed');

      if (data.needsSetup) {
        setTab('register');
        setAuthSource('google');
        setEmail(data.email);
        setSetupToken(cred.credential);
        setUsername(data.suggestedUsername || '');
        setPassword('');
        setConfirmPassword('');
        setRegStep('details');
        setInfo(`Google verified ${data.email}! Pick a unique username and password:`);
      } else {
        finishAuth(data.token, data.user);
      }
    } catch {
      setError('Cannot reach server.');
    } finally {
      setLoading(false);
    }
  };

  const handleSendRegOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const res = await fetch(`${API}/api/users/otp/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) return setError(data.message || 'Failed to send verification OTP');
      setAuthSource('email');
      setOtp('');
      setRegStep('otp');
      setInfo(`6-digit verification code sent to ${email}.`);
    } catch {
      setError('Cannot reach server.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyRegOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch(`${API}/api/users/otp/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, otp }),
      });
      const data = await res.json();
      if (!res.ok) return setError(data.message || 'Invalid OTP');
      setSetupToken(data.verificationToken || data.setupToken);
      setRegStep('details');
      setInfo('Email verified! Choose a unique username and password.');
    } catch {
      setError('Cannot reach server.');
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (usernameStatus === 'taken') return setError('Username is already taken.');
    if (password !== confirmPassword) return setError('Passwords do not match.');

    setLoading(true);
    const endpoint =
      authSource === 'google' ? '/api/users/google/complete' : '/api/users/otp/complete';
    const payload =
      authSource === 'google'
        ? { idToken: setupToken, username, password }
        : { verificationToken: setupToken, username, password };

    try {
      const res = await fetch(`${API}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) return setError(data.message || 'Registration failed');
      finishAuth(data.token, data.user);
    } catch {
      setError('Cannot reach server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-md p-4 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md flex flex-col items-center gap-3.5 my-auto"
      >
        {/* External Bigger Callout Header Outside the Bordered Modal Container */}
        <div className="text-center px-2 space-y-1">
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.65)]">
            Sign in to save your watchlist
          </h2>
          {promptMessage && (
            <p className="text-xs sm:text-sm font-medium text-white/80 drop-shadow">
              {promptMessage}
            </p>
          )}
        </div>

        {/* Bordered Auth Modal Container */}
        <div className="nb-modal relative w-full bg-white border border-gray-200 shadow-2xl rounded-2xl p-6 sm:p-7 space-y-5">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="absolute top-4 right-4 w-8 h-8 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition cursor-pointer"
          >
            ✕
          </button>

          {regStep !== 'details' && (
            <div className="grid grid-cols-2 bg-gray-100 p-1 rounded-xl text-sm mr-8">
              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  setError('');
                  setInfo('');
                }}
                className={`py-2 rounded-lg font-semibold transition cursor-pointer ${
                  tab === 'login' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('register');
                  setRegStep('email');
                  setError('');
                  setInfo('');
                }}
                className={`py-2 rounded-lg font-semibold transition cursor-pointer ${
                  tab === 'register' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500'
                }`}
              >
                Create Account
              </button>
            </div>
          )}

          {tab === 'register' && (
            <div className="flex items-center justify-between text-xs font-medium text-gray-400 pt-1">
              <span className={regStep === 'email' ? 'text-blue-600 font-semibold' : 'text-green-600'}>
                {authSource === 'google' ? '1. Google Verified' : '1. Email'}
              </span>
              {authSource === 'email' && (
                <>
                  <span>→</span>
                  <span
                    className={
                      regStep === 'otp'
                        ? 'text-blue-600 font-semibold'
                        : regStep === 'details'
                          ? 'text-green-600'
                          : ''
                    }
                  >
                    2. Verify OTP
                  </span>
                </>
              )}
              <span>→</span>
              <span className={regStep === 'details' ? 'text-blue-600 font-semibold' : ''}>
                {authSource === 'google' ? '2. Username & Password' : '3. Username & Password'}
              </span>
            </div>
          )}

          <div>
            <h3 className="text-lg font-bold text-gray-900">
              {tab === 'login'
                ? 'Welcome Back'
                : regStep === 'details'
                  ? 'Set Username & Password'
                  : 'Join NextBomma'}
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              {tab === 'login'
                ? 'Rate movies, anime & series, and publish your taste lists.'
                : 'Create a free account to curate your personal watchlist.'}
            </p>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-600 text-xs p-3 rounded-lg">
              {error}
            </div>
          )}
          {info && (
            <div className="bg-blue-50 border border-blue-200 text-blue-700 text-xs p-3 rounded-lg">
              {info}
            </div>
          )}

          {/* Single shared GoogleLogin instance prevents duplicate GSI initialization */}
          {showGoogleSection && (
            <>
              <div className="flex justify-center">
                <GoogleLogin
                  theme="outline"
                  onSuccess={handleGoogleSuccess}
                  onError={() => setError('Google authentication popup failed')}
                />
              </div>

              <div className="relative flex items-center justify-center">
                <div className="border-t border-gray-200 w-full" />
                <span className="bg-white px-3 text-[11px] text-gray-400 uppercase">or</span>
                <div className="border-t border-gray-200 w-full" />
              </div>
            </>
          )}

          {tab === 'login' && (
            <>
              <div className="flex gap-4 text-xs border-b border-gray-200 pb-2">
                <button
                  type="button"
                  onClick={() => {
                    setLoginMethod('password');
                    setError('');
                  }}
                  className={`font-semibold pb-1 cursor-pointer ${
                    loginMethod === 'password'
                      ? 'text-blue-600 border-b-2 border-blue-600'
                      : 'text-gray-500'
                  }`}
                >
                  With Password
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLoginMethod('otp');
                    setLoginOtpSent(false);
                    setError('');
                  }}
                  className={`font-semibold pb-1 cursor-pointer ${
                    loginMethod === 'otp'
                      ? 'text-blue-600 border-b-2 border-blue-600'
                      : 'text-gray-500'
                  }`}
                >
                  With Email OTP
                </button>
              </div>

              {loginMethod === 'password' ? (
                <form onSubmit={handlePasswordLogin} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Email</label>
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full bg-white border border-gray-300 text-gray-900 rounded-lg px-3.5 py-2 text-sm focus:outline-none focus:border-blue-600"
                    />
                  </div>
                  <PasswordField
                    label="Password"
                    autoComplete="current-password"
                    value={password}
                    onChange={setPassword}
                    show={showPassword}
                    onToggleShow={() => setShowPassword((prev) => !prev)}
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50 font-semibold py-2.5 rounded-lg text-sm transition cursor-pointer"
                  >
                    {loading ? 'Signing in...' : 'Sign In'}
                  </button>
                </form>
              ) : !loginOtpSent ? (
                <form onSubmit={handleSendLoginOtp} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Email</label>
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full bg-white border border-gray-300 text-gray-900 rounded-lg px-3.5 py-2 text-sm focus:outline-none focus:border-blue-600"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50 font-semibold py-2.5 rounded-lg text-sm transition cursor-pointer"
                  >
                    {loading ? 'Sending OTP...' : 'Send Login OTP'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifyLoginOtp} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      6-Digit OTP sent to {email}
                    </label>
                    <input
                      type="text"
                      required
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                      placeholder="123456"
                      className="w-full bg-white border border-gray-300 text-gray-900 rounded-lg px-3.5 py-2 text-center tracking-widest text-lg font-mono focus:outline-none focus:border-blue-600"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading || otp.length !== 6}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50 font-semibold py-2.5 rounded-lg text-sm transition cursor-pointer"
                  >
                    {loading ? 'Verifying...' : 'Verify & Sign In'}
                  </button>
                </form>
              )}
            </>
          )}

          {tab === 'register' && regStep === 'email' && (
            <form onSubmit={handleSendRegOtp} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full bg-white border border-gray-300 text-gray-900 rounded-lg px-3.5 py-2 text-sm focus:outline-none focus:border-blue-600"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50 font-semibold py-2.5 rounded-lg text-sm transition cursor-pointer"
              >
                {loading ? 'Sending OTP...' : 'Send Verification OTP'}
              </button>
            </form>
          )}

          {tab === 'register' && regStep === 'otp' && (
            <form onSubmit={handleVerifyRegOtp} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Enter 6-Digit Code
                </label>
                <input
                  type="text"
                  required
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                  placeholder="123456"
                  className="w-full bg-white border border-gray-300 text-gray-900 rounded-lg px-3.5 py-2 text-center tracking-widest text-lg font-mono focus:outline-none focus:border-blue-600"
                />
              </div>
              <button
                type="submit"
                disabled={loading || otp.length !== 6}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50 font-semibold py-2.5 rounded-lg text-sm transition cursor-pointer"
              >
                {loading ? 'Verifying...' : 'Verify Email'}
              </button>
              <div className="flex justify-between text-xs text-gray-500">
                <button type="button" onClick={() => setRegStep('email')} className="hover:text-gray-800">
                  ← Change email
                </button>
                <button type="button" onClick={handleSendRegOtp} className="text-blue-600 hover:underline">
                  Resend OTP
                </button>
              </div>
            </form>
          )}

          {tab === 'register' && regStep === 'details' && (
            <form onSubmit={handleCompleteRegistration} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Choose Unique Username
                </label>
                <input
                  type="text"
                  required
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="anand01"
                  className={`w-full bg-white border rounded-lg px-3.5 py-2 text-sm text-gray-900 focus:outline-none ${
                    usernameStatus === 'taken'
                      ? 'border-red-400'
                      : usernameStatus === 'available'
                        ? 'border-green-500'
                        : 'border-gray-300 focus:border-blue-600'
                  }`}
                />
                {usernameStatus === 'checking' && (
                  <p className="text-[11px] text-gray-500 mt-1">Checking availability...</p>
                )}
                {usernameStatus === 'available' && (
                  <p className="text-[11px] text-green-600 mt-1">✓ {usernameMsg}</p>
                )}
                {usernameStatus === 'taken' && (
                  <p className="text-[11px] text-red-600 mt-1">✗ {usernameMsg}</p>
                )}
              </div>

              <div>
                <PasswordField
                  label="Create Password"
                  autoComplete="new-password"
                  value={password}
                  onChange={setPassword}
                  placeholder="Watch$123"
                  show={showPassword}
                  onToggleShow={() => setShowPassword((prev) => !prev)}
                />
                <p className="text-[11px] text-gray-500 mt-1">
                  Min 8 chars: uppercase, lowercase, number, and one of{' '}
                  <span className="font-medium text-gray-700"># @ $ *</span>
                </p>
              </div>

              <div>
                <PasswordField
                  label="Confirm Password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={setConfirmPassword}
                  placeholder="Re-enter password"
                  show={showConfirmPassword}
                  onToggleShow={() => setShowConfirmPassword((prev) => !prev)}
                />
                {passwordsMismatch && (
                  <p className="text-[11px] text-red-600 mt-1">Passwords do not match</p>
                )}
              </div>

              <button
                type="submit"
                disabled={
                  loading ||
                  passwordsMismatch ||
                  usernameStatus === 'taken' ||
                  usernameStatus === 'checking'
                }
                className="w-full bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50 font-semibold py-2.5 rounded-lg text-sm transition cursor-pointer"
              >
                {loading ? 'Creating account...' : 'Complete Registration'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}