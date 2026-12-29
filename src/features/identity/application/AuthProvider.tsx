import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "../../../core/lib/supabase";
import { getIdentity, signIn, signOut, signUp, type SignInInput, type SignUpInput } from "../data/auth-service";
import { updateProfile, uploadProfileAvatar, uploadProfileCover } from "../data/profile-service";
import type { ProfileFormValues, StrimmerProfile } from "../domain/profile";

interface AuthContextValue {
  user: User | null;
  profile: StrimmerProfile | null;
  loading: boolean;
  signInWithEmail(input: SignInInput): Promise<void>;
  createAccount(input: SignUpInput): Promise<{ needsEmailConfirmation: boolean }>;
  signOutCurrentUser(): Promise<void>;
  updateCurrentProfile(values: ProfileFormValues): Promise<void>;
  uploadCurrentAvatar(file: File): Promise<void>;
  updateCurrentCover(file: File): Promise<string>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<StrimmerProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const revision = useRef(0);

  const applySession = useCallback(async (session: Session | null) => {
    const currentRevision = ++revision.current;
    if (!session?.user) {
      setUser(null);
      setProfile(null);
      setLoading(false);
      return;
    }

    setUser(session.user);
    setLoading(true);
    try {
      const identity = await getIdentity(session);
      if (revision.current !== currentRevision) return;
      setUser(identity.user);
      setProfile(identity.profile);
    } catch (error) {
      if (revision.current === currentRevision) {
        console.error("Could not load Strimmer profile:", error);
        setProfile(null);
      }
    } finally {
      if (revision.current === currentRevision) setLoading(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      // Defer profile queries until Supabase has released its internal auth lock.
      queueMicrotask(() => {
        if (mounted) void applySession(session);
      });
    });

    void supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return;
      if (error) console.error("Could not restore Strimmer session:", error);
      void applySession(data.session);
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
      revision.current += 1;
    };
  }, [applySession]);

  const signInWithEmail = useCallback(async (input: SignInInput) => {
    const result = await signIn(input);
    await applySession(result.session);
  }, [applySession]);

  const createAccount = useCallback(async (input: SignUpInput) => {
    const result = await signUp(input);
    if (result.session) await applySession(result.session);
    return { needsEmailConfirmation: !result.session };
  }, [applySession]);

  const updateCurrentProfile = useCallback(async (values: ProfileFormValues) => {
    if (!user) throw new Error("You must be signed in to update your profile.");
    const updated = await updateProfile(user.id, values);
    setProfile(updated);
  }, [user]);

  const uploadCurrentAvatar = useCallback(async (file: File) => {
    if (!user) throw new Error("You must be signed in to upload a profile image.");
    const updated = await uploadProfileAvatar(user.id, file);
    setProfile(updated);
  }, [user]);

  const updateCurrentCover = useCallback(async (file: File) => {
    if (!user) throw new Error("You must be signed in to upload a cover photo.");
    const coverUrl = await uploadProfileCover(user.id, file);
    setProfile((current) => current ? ({ ...current, cover_url: coverUrl } as StrimmerProfile) : current);
    return coverUrl;
  }, [user]);

  const signOutCurrentUser = useCallback(async () => {
    await signOut();
    setUser(null);
    setProfile(null);
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    profile,
    loading,
    signInWithEmail,
    createAccount,
    signOutCurrentUser,
    updateCurrentProfile,
    uploadCurrentAvatar,
    updateCurrentCover,
  }), [user, profile, loading, signInWithEmail, createAccount, signOutCurrentUser, updateCurrentProfile, uploadCurrentAvatar, updateCurrentCover]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider.");
  return context;
}
