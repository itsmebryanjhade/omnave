'use client';

import { cleanNotifications } from '@/lib/notifications';
import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from 'react';
import { createCloudGate, exposedAuthLoading, knownAccount, type KnownAccount } from '../features/desk/storage/authBoundary';
import { useDeskStorageMode } from '../features/desk/storage/useDeskStorageMode';
import {
  compileCentralStats,
  type CentralStats,
  compileAchievements,
  type Achievement,
  compileTasks,
  type Task,
  compileXpHistory,
  type XpHistoryItem,
  compileLearningInsights,
} from '../lib/gamification';
import { createClient } from '@/lib/supabase/client';
import { LessonService } from '@/services/lesson.service';
import { ProgressService } from '@/services/progress.service';

// ─── Public types ─────────────────────────────────────────────────────────────

export interface QuizScore {
  id: string;
  lesson_id: string;
  percentage: number;
  created_at: string;
}

export interface Lesson {
  id: string;
  file_path: string;
  title?: string;
  summary?: string;
  flashcards?: any;
  quizzes?: any;
  created_at?: string;
  is_processed?: boolean;
}

export interface Notification {
  id: string;
  type: string;
  title: string;
  desc: string;
  /** Label kept for older saved items; new ones show the age from createdAt. */
  time: string;
  createdAt?: string;
  isRead: boolean;
  progress?: number;
  progressStatus?: string;
}

import { User as SupabaseUser } from '@supabase/supabase-js';

export interface User extends SupabaseUser {
  plan_type: 'free' | 'pro' | string;
  generation_count: number;
  agent_message_count: number;
  last_message_date: string | null;
}

interface UserContextType {
  user: User | null;
  /** Who is signed in, for display. On local Desk pages it comes from the device cache, since they never call the cloud. */
  account: KnownAccount | null;
  xp: number;
  streak: number;
  docCount: number;
  quizzesCount: number;
  avgScore: number;
  bestScore: number;
  quizScores: QuizScore[];
  lessons: Lesson[];
  loading: boolean;
  refreshUser: () => Promise<void>;
  updateStatsAfterQuiz: (percentage: number, xpGained: number) => Promise<void>;
  deleteLesson: (id: string) => Promise<void>;
  gamificationStats: CentralStats;
  achievements: Achievement[];
  tasks: { dailyGoals: Task[]; dailyMissions: Task[]; weeklyChallenges: Task[] };
  xpHistory: XpHistoryItem[];
  insights: string[];
  hasCompletedOnboarding: boolean;
  completeOnboarding: () => Promise<void>;
  notifications: Notification[];
  markNotificationAsRead: (id: string) => void;
  markAllNotificationsAsRead: () => void;
  clearAllNotifications: () => void;
  addNotification: (notification: Omit<Notification, 'isRead'>) => void;
  removeNotification: (id: string) => void;
  updateNotification: (id: string, updates: Partial<Notification>) => void;
  addLessonToState: (newLesson: any) => void;
  removeLessonFromState: (id: string) => void;
}

// ─── Context ──────────────────────────────────────────────────────────────────

const UserContext = createContext<UserContextType | undefined>(undefined);

export function UserProvider({ children }: { children: React.ReactNode }) {
  // Auth state
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  // False until a real cloud session check completes; reset whenever local/unresolved mode is entered.
  const [settled, setSettled] = useState(false);
  // The account this browser last signed in as, read from the device cache on local pages (display only).
  const [deviceAccount, setDeviceAccount] = useState<KnownAccount | null>(null);

  // Local Desk mode never touches cloud auth, stats, realtime or sync. The gate also makes responses
  // that were started before a local/unresolved transition stale.
  const mode = useDeskStorageMode();
  const cloudEnabled = mode !== undefined && mode !== 'local';
  const gateRef = useRef(createCloudGate());
  // Updated in an effect declared before the auth effect (not during render) so discarded renders cannot flip it.
  useEffect(() => {
    gateRef.current.setMode(mode);
  }, [mode]);

  // Onboarding state
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState<boolean>(true);

  // Gamification state
  const [xp, setXp] = useState(0);
  const [streak, setStreak] = useState(0);
  const [highestStreak, setHighestStreak] = useState(0);
  const [lastStudyDate, setLastStudyDate] = useState<string | null>(null);

  // Content state
  const [docCount, setDocCount] = useState(0);
  const [quizzesCount, setQuizzesCount] = useState(0);
  const [avgScore, setAvgScore] = useState(0);
  const [bestScore, setBestScore] = useState(0);
  const [quizScores, setQuizScores] = useState<QuizScore[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);

  // ── Data fetching ────────────────────────────────────────────────────────────

  const loadUserData = useCallback(async (activeUser: any) => {
    const gate = gateRef.current;
    const token = gate.begin();
    if (!activeUser || token === null) return;
    try {
      const [userStats, userLessons, scores] = await Promise.all([
        ProgressService.getUserStats(activeUser.id).catch(() => null),
        LessonService.getLessons(activeUser.id).catch(() => []),
        ProgressService.getQuizScores(activeUser.id).catch(() => []),
      ]);
      if (!gate.isCurrent(token)) return; // entered local mode while loading: drop stale response

      if (userStats) {
        setXp(userStats.xp);
        setStreak(userStats.current_streak);
        setHighestStreak(userStats.highest_streak ?? userStats.current_streak);
        setLastStudyDate(userStats.last_study_date ?? null);
        setUser((prevUser) => {
          if (!prevUser) return null;
          return {
            ...prevUser,
            plan_type: userStats.plan_type ?? 'free',
            generation_count: userStats.generation_count ?? 0,
            agent_message_count: userStats.agent_message_count ?? 0,
            last_message_date: userStats.last_message_date ?? null,
          };
        });
      }

      if (userLessons) {
        setLessons(userLessons);
        setDocCount(userLessons.length);
      }

      if (scores) {
        const transformed: QuizScore[] = scores.map((s) => ({
          id: s.id ?? `q-${Date.now()}`,
          lesson_id: s.lesson_id,
          percentage: s.percentage,
          created_at: s.created_at ?? new Date().toISOString(),
        }));
        setQuizScores(transformed);
        setQuizzesCount(transformed.length);
        const pcts = transformed.map((s) => s.percentage);
        if (pcts.length > 0) {
          setAvgScore(Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length));
          setBestScore(Math.max(...pcts));
        } else {
          setAvgScore(0);
          setBestScore(0);
        }
      }
    } catch (err) {
      console.error('[UserContext] loadUserData error:', err);
    }
  }, []);

  /**
   * Public refreshUser — re-fetches all data for the current session user.
   * Called after quiz completions, lesson uploads, etc.
   */
  const refreshUser = useCallback(async () => {
    const gate = gateRef.current;
    const token = gate.begin();
    if (token === null) return;
    try {
      const supabase = createClient();
      const { data: { user: authUser } } = await supabase.auth.getUser();
      if (!gate.isCurrent(token)) return;
      if (!authUser) {
        if (typeof window !== 'undefined') {
          const cachedSession = localStorage.getItem('omnave_cached_user');
          if (cachedSession) {
            const cachedUser = JSON.parse(cachedSession);
            setUser(cachedUser);
            await loadUserData(cachedUser);
            return;
          }
        }
        setUser(null);
        return;
      }
      const baseUser: User = {
        ...authUser,
        plan_type: 'free',
        generation_count: 0,
        agent_message_count: 0,
        last_message_date: null,
      };
      setUser(baseUser);
      if (typeof window !== 'undefined') {
        localStorage.setItem('omnave_cached_user', JSON.stringify(baseUser));
      }
      await loadUserData(baseUser);
    } catch (err) {
      console.error('[UserContext] refreshUser error:', err);
      if (typeof window !== 'undefined' && gate.isCurrent(token)) {
        const cachedSession = localStorage.getItem('omnave_cached_user');
        if (cachedSession) {
          const cachedUser = JSON.parse(cachedSession);
          setUser(cachedUser);
          await loadUserData(cachedUser);
        }
      }
    } finally {
      if (gate.isCurrent(token)) setLoading(false);
    }
  }, [loadUserData]);

  // ── Reactive auth subscription & initialization ──────────────────────────────

  useEffect(() => {
    if (!cloudEnabled) {
      // Local/unresolved mode: no auth, stats or realtime. Reset cloud state without touching the
      // legacy cache or the local library, and require a real session check on return to cloud mode.
      setSettled(false);
      setUser(null);
      try { setDeviceAccount(knownAccount(localStorage.getItem('omnave_cached_user'))); } catch { setDeviceAccount(null); }
      setXp(0);
      setStreak(0);
      setHighestStreak(0);
      setLastStudyDate(null);
      setLessons([]);
      setDocCount(0);
      setQuizScores([]);
      setQuizzesCount(0);
      setAvgScore(0);
      setBestScore(0);
      return;
    }

    const gate = gateRef.current;
    const token = gate.begin();
    let mounted = true;
    const live = () => mounted && gate.isCurrent(token);
    const supabase = createClient();

    const initializeAuth = async () => {
      try {
        setLoading(true);

        // Immediate offline check: resolve user state from local storage cache when offline
        if (typeof window !== 'undefined' && !navigator.onLine) {
          const cachedSession = localStorage.getItem('omnave_cached_user');
          if (cachedSession) {
            const cachedUser = JSON.parse(cachedSession);
            if (live()) {
              setUser(cachedUser);
              await loadUserData(cachedUser);
            }
          }
          if (live()) {
            setLoading(false);
            setSettled(true);
          }
          return;
        }

        const { data: { session } } = await supabase.auth.getSession();
        const authUser = session?.user ?? null;
        if (authUser && live()) {
          const baseUser: User = {
            ...authUser,
            plan_type: 'free',
            generation_count: 0,
            agent_message_count: 0,
            last_message_date: null,
          };
          setUser(baseUser);
          localStorage.setItem('omnave_cached_user', JSON.stringify(baseUser));
          await loadUserData(baseUser);
        } else if (live()) {
          const cachedSession = localStorage.getItem('omnave_cached_user');
          if (cachedSession) {
            const cachedUser = JSON.parse(cachedSession);
            setUser(cachedUser);
            await loadUserData(cachedUser);
          }
        }
      } catch (err) {
        console.error('[UserContext] initializeAuth error:', err);
        try {
          if (typeof window !== 'undefined') {
            const cachedSession = localStorage.getItem('omnave_cached_user');
            if (cachedSession && live()) {
              const cachedUser = JSON.parse(cachedSession);
              setUser(cachedUser);
              await loadUserData(cachedUser);
            }
          }
        } catch (cacheErr) {
          console.error('[UserContext] Failed to load cached user:', cacheErr);
        }
      } finally {
        if (live()) {
          setLoading(false);
          setSettled(true);
        }
      }
    };

    initializeAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        if (!live()) return;
        try {
          const authUser = session?.user ?? null;
          if (authUser) {
            const baseUser: User = {
              ...authUser,
              plan_type: 'free',
              generation_count: 0,
              agent_message_count: 0,
              last_message_date: null,
            };
            setUser(baseUser);
            localStorage.setItem('omnave_cached_user', JSON.stringify(baseUser));
            await loadUserData(baseUser);
          } else {
            setUser(null);
            localStorage.removeItem('omnave_cached_user');
            setXp(0);
            setStreak(0);
            setHighestStreak(0);
            setLastStudyDate(null);
            setLessons([]);
            setDocCount(0);
            setQuizScores([]);
            setQuizzesCount(0);
            setAvgScore(0);
            setBestScore(0);
          }
        } catch (err) {
          console.error('[UserContext] onAuthStateChange handler error:', err);
        } finally {
          if (live()) {
            setLoading(false);
            setSettled(true);
          }
        }
      }
    );

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [cloudEnabled, loadUserData]);

  // Keep the device cache in step with the loaded account (plan included), so local pages show it correctly.
  useEffect(() => {
    if (!cloudEnabled || !user) return;
    try { localStorage.setItem('omnave_cached_user', JSON.stringify(user)); } catch { /* storage blocked: the cache is display only */ }
  }, [user, cloudEnabled]);

  const account = useMemo(() => (user ? knownAccount(JSON.stringify(user)) : cloudEnabled ? null : deviceAccount), [user, cloudEnabled, deviceAccount]);

  // Log User State on Boot / Update for verification
  useEffect(() => {
    if (user) {
      console.log("Current User State:", user);
    }
  }, [user]);
 
  // Real-time listener for the materials table to sync across devices/tabs
  useEffect(() => {
    if (!user || !cloudEnabled) return;

    const supabase = createClient();
    
    const channel = supabase
      .channel(`materials-sync:${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "materials",
          filter: `user_id=eq.${user.id}`,
        },
        async (payload) => {
          console.log("[UserContext] Real-time materials table change:", payload);
          await refreshUser();
        }
      )
      .subscribe();
 
    return () => {
      console.log("[UserContext] Unsubscribing from real-time materials channel");
      supabase.removeChannel(channel);
    };
  }, [user, cloudEnabled, refreshUser]);

  // ── Mutations ────────────────────────────────────────────────────────────────

  const updateStatsAfterQuiz = useCallback(
    async (percentage: number, xpGained: number) => {
      if (!user || !cloudEnabled) return;
      try {
        void percentage;
        void xpGained;
        await loadUserData(user);
      } catch (err) {
        console.error('[UserContext] updateStatsAfterQuiz error:', err);
      }
    },
    [user, cloudEnabled, loadUserData]
  );

  const removeLessonFromState = useCallback((id: string) => {
    setLessons((prev) => prev.filter((l) => l.id !== id));
    setDocCount((prev) => Math.max(0, prev - 1));
  }, []);

  const addLessonToState = useCallback((newLesson: any) => {
    setLessons((prev) => {
      if (prev.some((l) => l.id === newLesson.id)) return prev;
      return [newLesson, ...prev];
    });
    setDocCount((prev) => prev + 1);
  }, []);

  const deleteLesson = useCallback(
    async (id: string) => {
      if (!user || !cloudEnabled) return;
      setLoading(true);
      try {
        await LessonService.deleteLesson(user.id, id);
        removeLessonFromState(id);
      } catch (err) {
        console.error('[UserContext] deleteLesson error:', err);
      } finally {
        setLoading(false);
      }
    },
    [user, cloudEnabled, removeLessonFromState]
  );

  // ── Derived gamification state ───────────────────────────────────────────────

  const gamificationStats = useMemo(
    () =>
      compileCentralStats({
        xp,
        currentStreak: streak,
        highestStreak,
        lastStudyDate,
        lessons,
        quizScores,
      }),
    [xp, streak, highestStreak, lastStudyDate, lessons, quizScores]
  );

  const achievements = useMemo(
    () => compileAchievements(gamificationStats),
    [gamificationStats]
  );

  const tasks = useMemo(
    () => compileTasks(lessons, quizScores, gamificationStats),
    [lessons, quizScores, gamificationStats]
  );

  const xpHistory = useMemo(
    () => compileXpHistory(lessons, quizScores),
    [lessons, quizScores]
  );

  const insights = useMemo(
    () => compileLearningInsights(gamificationStats, quizScores),
    [gamificationStats, quizScores]
  );

  // Sync onboarding state on load / auth change
  useEffect(() => {
    if (loading || !cloudEnabled) return;

    if (user) {
      setHasCompletedOnboarding(!!user.user_metadata?.onboarding_complete);
    } else {
      setHasCompletedOnboarding(false);
    }
  }, [user, loading, cloudEnabled]);

  const completeOnboarding = useCallback(async () => {
    setHasCompletedOnboarding(true);
    if (user && cloudEnabled) {
      try {
        const supabase = createClient();
        await supabase.auth.updateUser({
          data: { onboarding_complete: true }
        });
        await refreshUser();
      } catch (err) {
        console.error('[UserContext] Failed to sync onboarding completion:', err);
      }
    }
  }, [user, cloudEnabled, refreshUser]);

  // ── Notifications persistence ────────────────────────────────────────────────
  // Only things that actually happened (for example an import finishing). Nothing is written in up front.
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const notificationsLoading = exposedAuthLoading({ mode, loading, settled });
  const notificationKey = user ? `omnave_notifications_${user.id}` : "omnave_notifications_guest";

  useEffect(() => {
    // Local mode never runs the cloud auth check, so wait on the same flag the app exposes (false in local mode).
    if (notificationsLoading) return;
    try {
      const saved = localStorage.getItem(notificationKey);
      const list = cleanNotifications<Notification>(saved ? JSON.parse(saved) : []);
      setNotifications(list);
      // Rewrite once so starter items an older build saved, with made-up times, are gone for good.
      if (saved) localStorage.setItem(notificationKey, JSON.stringify(list));
    } catch (e) {
      console.error("Failed to read notifications", e);
      setNotifications([]);
    }
  }, [notificationsLoading, notificationKey]);

  const saveNotifications = useCallback((update: (prev: Notification[]) => Notification[]) => {
    setNotifications((prev) => {
      const updated = update(prev);
      if (updated === prev) return prev;
      try { localStorage.setItem(notificationKey, JSON.stringify(updated)); } catch { /* storage full or blocked: keep in memory */ }
      return updated;
    });
  }, [notificationKey]);

  const markNotificationAsRead = useCallback((id: string) => {
    saveNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
  }, [saveNotifications]);

  const markAllNotificationsAsRead = useCallback(() => {
    saveNotifications((prev) => prev.some((n) => !n.isRead) ? prev.map((n) => ({ ...n, isRead: true })) : prev);
  }, [saveNotifications]);

  const clearAllNotifications = useCallback(() => {
    saveNotifications(() => []);
  }, [saveNotifications]);

  const addNotification = useCallback((newNotif: Omit<Notification, 'isRead'>) => {
    // Avoid duplicates; stamp when it happened so the panel can say "5 minutes ago" truthfully.
    saveNotifications((prev) => prev.some((n) => n.id === newNotif.id)
      ? prev
      : [{ createdAt: new Date().toISOString(), ...newNotif, isRead: false }, ...prev]);
  }, [saveNotifications]);

  const removeNotification = useCallback((id: string) => {
    saveNotifications((prev) => prev.some((n) => n.id === id) ? prev.filter((n) => n.id !== id) : prev);
  }, [saveNotifications]);

  const updateNotification = useCallback((id: string, updates: Partial<Notification>) => {
    saveNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, ...updates } : n)));
  }, [saveNotifications]);

  // ── Context value ────────────────────────────────────────────────────────────

  const value: UserContextType = {
    user,
    account,
    xp,
    streak,
    docCount,
    quizzesCount,
    avgScore,
    bestScore,
    quizScores,
    lessons,
    loading: exposedAuthLoading({ mode, loading, settled }),
    refreshUser,
    updateStatsAfterQuiz,
    deleteLesson,
    gamificationStats,
    achievements,
    tasks,
    xpHistory,
    insights,
    hasCompletedOnboarding,
    completeOnboarding,
    notifications,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    clearAllNotifications,
    addNotification,
    removeNotification,
    updateNotification,
    addLessonToState,
    removeLessonFromState,
  };

  return <UserContext.Provider value={value}>{children}</UserContext.Provider>;
}

export function useUserContext() {
  const context = useContext(UserContext);
  if (context === undefined) {
    throw new Error('useUserContext must be used within a UserProvider');
  }
  return context;
}
