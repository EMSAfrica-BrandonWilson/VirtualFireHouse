import { createContext, useContext, useEffect, useState, useRef, ReactNode , useCallback} from 'react';
import { User, Session } from '@supabase/supabase-js';
import { getSupabaseClient, isSupabaseFallback, resetSupabaseClient } from '../lib/supabase';
import { formatDateTimeReadable } from '../lib/utils';
import { pdfOwner, synchronizePdfOwner } from '../lib/pdfAccess';

// Define UserProfile interface
interface UserProfile {
  id: string;
  user_id: string;
  email: string;
  full_name?: string;
  display_name?: string;
  phone?: string;
  staff_id?: string;
  is_admin?: boolean;
  created_at: string;
  updated_at: string;
}

// Profile service functions
const profileService = {
  async getUserProfile(): Promise<UserProfile | null> {
    try {
      const sb = getSupabaseClient();
      const { data: { user } } = await sb.auth.getUser();
      if (!user) return null;

      const { data, error } = await sb
        .from('profiles')
        .select('*')
        .eq('user_id', user.id)
        .order('updated_at', { ascending: false })
        .limit(1);

      if (error) {
        console.error('Error fetching profile:', error);
        return null;
      }

      const first = Array.isArray(data) ? (data[0] || null) : (data as any);
      return first || null;
    } catch (error) {
      console.error('Error in getUserProfile:', error);
      return null;
    }
  },

  async createProfile(user: User): Promise<UserProfile | null> {
    try {
      const profileData = {
        user_id: user.id,
        email: user.email || '',
        full_name: user.user_metadata?.full_name || '',
        display_name: user.user_metadata?.display_name || user.user_metadata?.full_name || '',
        staff_id: user.user_metadata?.staff_id || '',
        created_at: formatDateTimeReadable(new Date()),
        updated_at: formatDateTimeReadable(new Date())
      };

      const sb = getSupabaseClient();
      const { data, error } = await sb
        .from('profiles')
        .insert(profileData)
        .select()
        .single();

      if (error) {
        console.error('Error creating profile:', error);
        return null;
      }

      return data;
    } catch (error) {
      console.error('Error in createProfile:', error);
      return null;
    }
  },

  async updateProfile(updates: Partial<UserProfile>): Promise<UserProfile | null> {
    try {
      const sb = getSupabaseClient();
      const { data: { user } } = await sb.auth.getUser();
      if (!user) return null;

      const { is_admin: _is_admin, ...safeUpdates } = (updates as any) || {};
      const { data, error } = await sb
        .from('profiles')
        .update({ ...safeUpdates, updated_at: formatDateTimeReadable(new Date()) })
        .eq('user_id', user.id)
        .select()
        .single();

      if (error) {
        console.error('Error updating profile:', error);
        return null;
      }

      return data;
    } catch (error) {
      console.error('Error in updateProfile:', error);
      return null;
    }
  }
};

// Authentication helper functions
const signInWithPassword = async (email: string, password: string) => {
  const sb = ensureRealClient();
  return await sb.auth.signInWithPassword({ email, password });
};

const signUp = async (email: string, password: string, fullName?: string, displayName?: string) => {
  const sb = ensureRealClient();
  const { data, error } = await sb.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName,
        display_name: displayName
      }
    }
  });
  return { data, error };
};

const signOut = async () => {
  const sb = ensureRealClient();
  return await sb.auth.signOut();
};

// Ensure we use a real client when env vars are present
const ensureRealClient = () => {
  const rawUrl = (import.meta?.env?.VITE_SUPABASE_URL || '').trim();
  const rawKey = (import.meta?.env?.VITE_SUPABASE_ANON_KEY || '').trim();
  if (isSupabaseFallback && rawUrl && rawKey) {
    resetSupabaseClient();
  }
  return getSupabaseClient();
};

export type AccountRole = 'pending' | 'guest' | 'user' | 'administrator' | 'system_admin';

type AccountRoleState = {
  userId: string;
  token: string;
  role: AccountRole | null;
  error: string | null;
  checking: boolean;
};

const isAccountRole = (role: unknown): role is AccountRole =>
  role === 'pending' || role === 'guest' || role === 'user' || role === 'administrator' || role === 'system_admin';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  userProfile: UserProfile | null;
  loading: boolean;
  accountRole: AccountRole | null;
  accountRoleLoading: boolean;
  accountRoleRefreshing: boolean;
  accountRoleError: string | null;
  refreshAccountRole: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<any>;
  signUpUser: (email: string, password: string, fullName?: string, displayName?: string) => Promise<any>;
  signOut: () => Promise<void>;
  updateUserProfile: (updates: Partial<UserProfile>) => Promise<UserProfile | null>;
  refreshProfile: () => Promise<void>;
  getDisplayName: () => string;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthProviderProps {
  children: ReactNode;
}

// Utility function to process URL authentication parameters
const processAuthUrl = async () => {
  try {
    // Get current URL
    const url = new URL(window.location.href);
    
    // Check for hash fragment parameters (common in Supabase auth redirects)
    const hash = window.location.hash;
    if (hash) {
      // Parse hash parameters
      const hashParams = new URLSearchParams(hash.substring(1));
      const accessToken = hashParams.get('access_token');
      const refreshToken = hashParams.get('refresh_token');
      const type = hashParams.get('type');
      
      if (accessToken && refreshToken && (type === 'signup' || type === 'recovery' || type === 'email_change')) {
        // Set the session from URL parameters
        const sb = ensureRealClient();
        const { error } = await sb.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken
        });
        
        if (error) {
          console.error('Error setting session from URL:', error);
        } else {
          // Clean up URL by removing hash parameters
          window.history.replaceState({}, document.title, window.location.pathname + window.location.search);
          
          return true; // Indicates successful auth from URL
        }
      }
    }
    
    // Check for query parameters as fallback
    const accessToken = url.searchParams.get('access_token');
    const refreshToken = url.searchParams.get('refresh_token');
    const type = url.searchParams.get('type');
    
    if (accessToken && refreshToken && (type === 'signup' || type === 'recovery' || type === 'email_change')) {
      const sb = ensureRealClient();
      const { error } = await sb.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken
      });
      
      if (error) {
        console.error('Error setting session from URL params:', error);
      } else {
        // Clean up URL by removing auth parameters
        url.searchParams.delete('access_token');
        url.searchParams.delete('refresh_token');
        url.searchParams.delete('type');
        url.searchParams.delete('expires_in');
        url.searchParams.delete('expires_at');
        url.searchParams.delete('token_type');
        
        window.history.replaceState({}, document.title, url.toString());
        
        return true; // Indicates successful auth from URL
      }
    }
  } catch (error) {
    console.error('Error processing auth URL:', error);
  }
  
  return false;
};

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [accountRoleState, setAccountRoleState] = useState<AccountRoleState | null>(null);
  const roleRequestId = useRef(0);
  const roleIdentity = useRef<string | null>(null);
  const profileLoadingRef = useRef(false);

  // Function to load user profile
  const loadUserProfile = useCallback(async (currentUser: User, forceReload = false) => {
    if (profileLoadingRef.current && !forceReload) {
      return;
    }

    try {
      profileLoadingRef.current = true;
      const profile = await profileService.getUserProfile();
      if (profile) {
        setUserProfile(profile);
      } else {
        try {
          // Try to create a real profile in the database
          const createdProfile = await profileService.createProfile(currentUser);
          setUserProfile(createdProfile);
        } catch (createError) {
          console.error('Failed to create profile in database:', createError);
          
          // If creation fails, use fallback
      const fallbackProfile = {
        id: '',
        user_id: currentUser.id,
        email: currentUser.email || '',
        full_name: currentUser.user_metadata?.full_name || '',
        display_name: currentUser.user_metadata?.display_name || 
                     currentUser.user_metadata?.full_name || 
                     currentUser.email || '',
        staff_id: currentUser.user_metadata?.staff_id || '',
        is_admin: false,
        created_at: formatDateTimeReadable(new Date()),
        updated_at: formatDateTimeReadable(new Date())
      };
          setUserProfile(fallbackProfile);
        }
      }
    } catch (error) {
      console.error('Error loading user profile:', error);
      
      // Always create a fallback profile so user info shows
      const fallbackProfile = {
        id: '',
        user_id: currentUser.id,
        email: currentUser.email || '',
        full_name: currentUser.user_metadata?.full_name || '',
        display_name: currentUser.user_metadata?.display_name || 
                     currentUser.user_metadata?.full_name || 
                     currentUser.email || 'User',
        staff_id: currentUser.user_metadata?.staff_id || '',
        is_admin: false,
        created_at: formatDateTimeReadable(new Date()),
        updated_at: formatDateTimeReadable(new Date())
      };
      setUserProfile(fallbackProfile);
    } finally {
      profileLoadingRef.current = false;
    }
  }, []);

  const verifyAccountRole = useCallback(async (userId: string, token: string, identity: string) => {
    const requestId = ++roleRequestId.current;
    setAccountRoleState(previous => ({
      userId,
      token,
      role: previous?.userId === userId ? previous.role : null,
      error: null,
      checking: true,
    }));
    try {
      if (isSupabaseFallback) throw new Error('Database connection is not configured.');
      const { data, error } = await getSupabaseClient().from('user_roles')
        .select('role_name').eq('user_id', userId);
      if (error) throw new Error(error.message);
      if (!data || data.length > 1) throw new Error('Your account role could not be verified.');
      const role: unknown = data.length ? data[0].role_name : 'user';
      if (!isAccountRole(role)) throw new Error('Your account has an unrecognized role.');
      if (roleRequestId.current === requestId && roleIdentity.current === identity) {
        synchronizePdfOwner(pdfOwner(userId, role));
        setAccountRoleState({ userId, token, role, error: null, checking: false });
      }
    } catch (error) {
      if (roleRequestId.current === requestId && roleIdentity.current === identity) {
        synchronizePdfOwner(pdfOwner(userId, null));
        setAccountRoleState({
          userId,
          token,
          role: null,
          error: error instanceof Error ? error.message : 'Unable to verify your role.',
          checking: false,
        });
      }
    }
  }, []);

  const accountUserId = user?.id;
  const accountToken = session?.access_token;
  const accountIdentity = accountUserId && accountToken ? `${accountUserId}:${accountToken}` : null;

  useEffect(() => {
    roleIdentity.current = accountIdentity;
    if (!accountUserId || !accountToken || !accountIdentity) {
      roleRequestId.current++;
      setAccountRoleState(null);
      return;
    }

    void verifyAccountRole(accountUserId, accountToken, accountIdentity);
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') {
        void verifyAccountRole(accountUserId, accountToken, accountIdentity);
      }
    };
    const refreshOnFocus = () => void verifyAccountRole(accountUserId, accountToken, accountIdentity);
    const interval = window.setInterval(refreshWhenVisible, 30_000);
    document.addEventListener('visibilitychange', refreshWhenVisible);
    window.addEventListener('focus', refreshOnFocus);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
      window.removeEventListener('focus', refreshOnFocus);
    };
  }, [accountUserId, accountToken, accountIdentity, verifyAccountRole]);

  const refreshAccountRole = useCallback(async () => {
    if (accountUserId && accountToken && accountIdentity) {
      await verifyAccountRole(accountUserId, accountToken, accountIdentity);
    }
  }, [accountUserId, accountToken, accountIdentity, verifyAccountRole]);

  const currentRoleState = accountRoleState?.userId === accountUserId ? accountRoleState : null;
  const roleTokenMatches = currentRoleState?.token === accountToken;

  // Load user and profile on mount (one-time check)
  useEffect(() => {
    async function loadUser() {
      setLoading(true);
      try {
        // First, check if we have auth parameters in the URL (email confirmation)
        const urlAuthProcessed = await processAuthUrl();
        // Add a small delay if URL auth was processed to allow session to be set
        if (urlAuthProcessed) {
          await new Promise(resolve => setTimeout(resolve, 500));
        }
        
        // Get current session
        const sb = ensureRealClient();
        const { data: { session: currentSession }, error } = await sb.auth.getSession();
        if (error) {
          console.error('Error getting session:', error);
          if (typeof error.message === 'string' && error.message.includes('Invalid Refresh Token')) {
            try {
              await sb.auth.signOut();
            } catch { /* Best-effort operation; errors are intentionally ignored. */ }
          }
        } else {
          setSession(currentSession);
          const currentUser = currentSession?.user || null;
          setUser(currentUser);
          
          // Load user profile if authenticated
          if (currentUser) {
            await loadUserProfile(currentUser, true); // Force reload for initial load
          }
        }
      } catch (error) {
        console.error('Error loading user:', error);
      } finally {
        setLoading(false);
      }
    }
    loadUser();
    
    // Set up auth listener for ongoing auth state changes
    const sbForSubscribe = ensureRealClient();
    const { data: { subscription } } = sbForSubscribe.auth.onAuthStateChange(
      async (event, session) => {
        setSession(session);
        const currentUser = session?.user || null;
        setUser(currentUser);
        
        // Handle different auth events
        if (currentUser && (
          event === 'SIGNED_IN' || 
          event === 'TOKEN_REFRESHED' || 
          event === 'USER_UPDATED'
        )) {
          // Add a small delay to ensure the session is fully established
          setTimeout(() => loadUserProfile(currentUser, event === 'SIGNED_IN'), 200);
        } else if (!currentUser && event === 'SIGNED_OUT') {
          // Clear profile when user logs out
          setUserProfile(null);
        }
        
        // Always set loading to false after handling auth state change
        setLoading(false);
      }
    );
    
    return () => {
      subscription.unsubscribe();
    };
  }, [loadUserProfile]);

  // Remove the secondary useEffect that was causing race conditions
  // Profile loading is now handled directly in the auth state change listener

  // Auth methods
  async function signIn(email: string, password: string) {
    setLoading(true);
    try {
      return await signInWithPassword(email, password);
    } finally {
      setLoading(false);
    }
  }

  async function signUpUser(email: string, password: string, fullName?: string, displayName?: string) {
    setLoading(true);
    try {
      return await signUp(email, password, fullName, displayName);
    } finally {
      setLoading(false);
    }
  }

  async function handleSignOut() {
    setLoading(true);
    try {
      await signOut();
      setUserProfile(null); // Clear profile on logout
    } catch (error) {
      console.error('Error signing out:', error);
      throw error;
    } finally {
      setLoading(false);
    }
  }

  // Profile management methods
  async function updateUserProfile(updates: Partial<UserProfile>) {
    try {
      const updatedProfile = await profileService.updateProfile(updates);
      setUserProfile(updatedProfile);
      return updatedProfile;
    } catch (error) {
      console.error('Error updating profile:', error);
      throw error;
    }
  }

  async function refreshProfile() {
    if (user) {
      await loadUserProfile(user, true); // Force reload when manually refreshing
    }
  }

  // Get display name with fallback logic
  function getDisplayName(): string {
    if (userProfile?.display_name) {
      return userProfile.display_name;
    }
    if (userProfile?.full_name) {
      return userProfile.full_name;
    }
    if (user?.email) {
      return user.email;
    }
    return 'User';
  }

  const value = {
    user,
    session,
    userProfile,
    loading,
    accountRole: currentRoleState?.role ?? null,
    accountRoleLoading: !!accountUserId && !!accountToken && (!currentRoleState || (!roleTokenMatches && !currentRoleState.role) || (!currentRoleState.role && !currentRoleState.error && currentRoleState.checking)),
    accountRoleRefreshing: !!currentRoleState?.role && (!!currentRoleState.checking || !roleTokenMatches),
    accountRoleError: roleTokenMatches ? currentRoleState?.error ?? null : null,
    refreshAccountRole,
    signIn,
    signUpUser,
    signOut: handleSignOut,
    updateUserProfile,
    refreshProfile,
    getDisplayName
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
