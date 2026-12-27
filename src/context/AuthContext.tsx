import React, { createContext, useContext, useEffect, useState } from 'react';
import { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';

interface AuthContextType {
  session: Session | null;
  loading: boolean;
  isRecovering: boolean; // arrived from a password reset email
  finishRecovery: () => void;
  hasWeakPassword: boolean;
  setHasWeakPassword: (weak: boolean) => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [isRecovering, setIsRecovering] = useState(false);

  const [hasWeakPassword, setHasWeakPassword] = useState(false);

  useEffect(() => {
    // Also fires once on startup with the stored session (or null).
    const { data } = supabase.auth.onAuthStateChange((event, newSession) => {
      if (event === 'PASSWORD_RECOVERY') setIsRecovering(true);
      if (event === 'SIGNED_OUT') {
        setIsRecovering(false);
        setHasWeakPassword(false);
      }
      setSession(newSession);
      setLoading(false);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const finishRecovery = () => setIsRecovering(false);

  const signOut = async () => {
    // 'local' signs out this device only, not the user's other devices.
    const { error } = await supabase.auth.signOut({ scope: 'local' });
    if (error) alert(`Could not sign out: ${error.message}`);
  };

  return (
    <AuthContext.Provider value={{ session, loading, isRecovering, finishRecovery, hasWeakPassword, setHasWeakPassword, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
