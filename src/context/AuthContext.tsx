import React, { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import { AuthUser, Language } from '../types';

interface AuthContextType {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string; user?: AuthUser }>;
  register: (data: {
    email: string;
    password: string;
    fullName: string;
    phone?: string;
    role?: 'patient' | 'doctor' | 'admin';
    preferredLanguage?: Language;
  }) => Promise<{ success: boolean; error?: string; user?: AuthUser }>;
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ success: boolean; error?: string }>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  // Helper to fetch user profile from public.profiles
  const fetchUserProfile = async (userId: string, email?: string): Promise<AuthUser | null> => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (error && error.code !== 'PGRST116') {
        console.warn('Error fetching Supabase profile:', error.message);
      }

      if (data) {
        return {
          id: data.id,
          email: data.email || email || '',
          role: data.role || 'patient',
          full_name: data.full_name || 'User',
          phone: data.phone || '',
          preferred_language: (data.preferred_language as Language) || 'en',
          avatar_url: data.avatar_url,
        };
      }

      // If user profile row does not exist yet (e.g. before trigger finishes), fallback to metadata
      return {
        id: userId,
        email: email || '',
        role: 'patient',
        full_name: email?.split('@')[0] || 'User',
        preferred_language: 'en',
      };
    } catch (err) {
      console.error('Fetch user profile failure:', err);
      return null;
    }
  };

  useEffect(() => {
    // 1. Initial Session Check
    const initSession = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user) {
          const profile = await fetchUserProfile(session.user.id, session.user.email);
          setUser(profile);
        } else {
          setUser(null);
        }
      } catch (err) {
        console.error('Session retrieval error:', err);
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    void initSession();

    // 2. Realtime Auth State Change Listener
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (session?.user) {
        const profile = await fetchUserProfile(session.user.id, session.user.email);
        setUser(profile);
      } else {
        setUser(null);
      }
      setLoading(false);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const login = async (email: string, password: string) => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        return { success: false, error: error.message };
      }

      if (data.user) {
        const profile = await fetchUserProfile(data.user.id, data.user.email);
        setUser(profile);
        return { success: true, user: profile || undefined };
      }

      return { success: false, error: 'User session not found.' };
    } catch (err: any) {
      return { success: false, error: err.message || 'Login failed.' };
    }
  };

  const register = async (params: {
    email: string;
    password: string;
    fullName: string;
    phone?: string;
    role?: 'patient' | 'doctor' | 'admin';
    preferredLanguage?: Language;
  }) => {
    try {
      // Security: Public registration can only register as patient by default unless doctor requested (which stays unverified)
      const requestedRole = params.role === 'doctor' ? 'doctor' : 'patient';

      const { data, error } = await supabase.auth.signUp({
        email: params.email,
        password: params.password,
        options: {
          data: {
            full_name: params.fullName,
            phone: params.phone,
            role: requestedRole,
            preferred_language: params.preferredLanguage || 'en',
          },
        },
      });

      if (error) {
        return { success: false, error: error.message };
      }

      if (data.user) {
        // Ensure profile row created/updated
        const { error: profileError } = await supabase
          .from('profiles')
          .upsert({
            id: data.user.id,
            email: params.email,
            full_name: params.fullName,
            phone: params.phone || null,
            role: requestedRole,
            preferred_language: params.preferredLanguage || 'en',
          });

        if (profileError) {
          console.warn('Profile upsert warning:', profileError.message);
        }

        const profile = await fetchUserProfile(data.user.id, data.user.email);
        setUser(profile);
        return { success: true, user: profile || undefined };
      }

      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'Registration failed.' };
    }
  };

  const logout = async () => {
    try {
      await supabase.auth.signOut();
    } catch (err) {
      console.warn('Supabase signout notice:', err);
    }
    setUser(null);
  };

  const resetPassword = async (email: string) => {
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin,
      });
      if (error) return { success: false, error: error.message };
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'Reset password request failed.' };
    }
  };

  const refreshProfile = async () => {
    if (!user?.id) return;
    const profile = await fetchUserProfile(String(user.id), user.email);
    if (profile) setUser(profile);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        logout,
        resetPassword,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
