'use client';

import { useState } from 'react';
import { GoogleOAuthProvider, GoogleLogin } from '@react-oauth/google';

export default function GoogleAuthTest() {
  const [idToken, setIdToken] = useState('');
  const [needsSetup, setNeedsSetup] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');

  const handleGoogleSuccess = async (credentialResponse: { credential?: string }) => {
    const token = credentialResponse.credential;
    if (!token) return;
    setIdToken(token);

    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/users/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken: token }),
    });
    const data = await res.json();

    if (data.needsSetup) {
      setNeedsSetup(true);
      setUsername(data.suggestedUsername || '');
      setMessage(`First-time Google user (${data.email}). Choose a username and password:`);
    } else {
      setNeedsSetup(false);
      setMessage(`Logged in! Welcome back, ${data.user?.username}`);
    }
  };

  const handleCompleteSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/users/google/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken, username, password }),
    });
    const data = await res.json();
    setMessage(res.ok ? `Account created for ${data.user.username}!` : data.message);
  };

  return (
    <GoogleOAuthProvider clientId={process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID!}>
      <div className="p-6 max-w-md mx-auto space-y-4">
        <GoogleLogin
          onSuccess={handleGoogleSuccess}
          onError={() => setMessage('Google Sign-In failed')}
        />

        {message && <p className="text-sm font-medium">{message}</p>}

        {needsSetup && (
          <form onSubmit={handleCompleteSetup} className="space-y-3">
            <input
              className="border p-2 w-full rounded"
              placeholder="Username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
            <input
              type="password"
              className="border p-2 w-full rounded"
              placeholder="Password (A-Z, a-z, 0-9, #@$*)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button className="bg-blue-600 text-white px-4 py-2 rounded w-full">
              Complete Registration
            </button>
          </form>
        )}
      </div>
    </GoogleOAuthProvider>
  );
}