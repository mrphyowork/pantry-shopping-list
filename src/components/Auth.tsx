import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import { ShoppingBasket, Loader2, ArrowRight, UserPlus, LogIn } from 'lucide-react';

interface AuthProps {
  onSuccess: () => void;
}

export function Auth({ onSuccess }: AuthProps) {
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      if (isSignUp) {
        const { error: signUpError } = await supabase.auth.signUp({
          email,
          password,
        });
        if (signUpError) throw signUpError;
        alert('Verification email sent! Please check your inbox.');
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (signInError) throw signInError;
        onSuccess();
      }
    } catch (err: any) {
      setError(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] flex items-center justify-center p-6 font-sans transition-colors duration-300">
      <div className="w-full max-w-[400px] bg-[var(--card)] border border-[var(--border)] rounded-[32px] shadow-[0_20px_40px_rgba(0,0,0,0.05)] overflow-hidden transition-all duration-300">
        <div className="px-8 pt-10 pb-4 text-center">
          <div className="inline-flex items-center justify-center w-14 h-14 bg-[var(--accent)] text-[var(--bg)] rounded-[20px] mb-6 shadow-lg">
            <ShoppingBasket size={28} />
          </div>
          <h1 className="text-2xl font-bold text-[var(--text-main)] tracking-tight mb-2">
            {isSignUp ? 'Create Family Account' : 'Welcome to Pantry'}
          </h1>
          <p className="text-[14px] text-[var(--text-muted)] font-medium">
            {isSignUp ? 'Join your family shopping list' : 'Sign in to access your grocery list'}
          </p>
        </div>

        <form onSubmit={handleAuth} className="px-8 pb-8 pt-4">
          {error && (
            <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-900/30 text-[var(--error)] text-[13px] font-medium rounded-2xl animate-shake">
              {error}
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label className="block text-[12px] font-bold text-[var(--text-main)] uppercase tracking-wider mb-2 ml-1">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="family@example.com"
                className="w-full px-5 py-4 bg-[var(--input-bg)] border border-[var(--border)] rounded-2xl text-[15px] outline-none focus:border-[var(--accent)] transition-all text-[var(--text-main)] placeholder:text-[var(--text-placeholder)]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-bold text-[var(--text-main)] uppercase tracking-wider mb-2 ml-1">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-5 py-4 bg-[var(--input-bg)] border border-[var(--border)] rounded-2xl text-[15px] outline-none focus:border-[var(--accent)] transition-all text-[var(--text-main)] placeholder:text-[var(--text-placeholder)]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full mt-8 bg-[var(--accent)] text-[var(--bg)] py-4 rounded-2xl font-bold text-[15px] hover:opacity-95 active:scale-[0.98] transition-all flex items-center justify-center gap-2 group disabled:opacity-50"
          >
            {loading ? (
              <Loader2 size={20} className="animate-spin" />
            ) : (
              <>
                {isSignUp ? 'Sign Up' : 'Sign In'}
                <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
              </>
            )}
          </button>

          <div className="mt-8 text-center">
            <p className="text-[13px] text-[var(--text-muted)] font-medium">
              {isSignUp ? 'Already have an account?' : 'Need a family account?'}
              <button
                type="button"
                onClick={() => setIsSignUp(!isSignUp)}
                className="ml-2 text-[var(--accent)] font-bold hover:underline underline-offset-4"
              >
                {isSignUp ? 'Sign In' : 'Create Account'}
              </button>
            </p>
          </div>
        </form>
      </div>
    </div>
  );
}
