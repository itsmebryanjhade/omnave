"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import { useUserContext, Notification } from "@/context/UserContext";
import { useUploadContext } from "@/context/UploadContext";
import { Bell, Settings, SlidersHorizontal, ChevronLeft, Search } from "lucide-react";
import { NotificationPanel } from "@/components/navigation/NotificationPanel";
import { motion, AnimatePresence } from "framer-motion";
import { useRouter, usePathname, useParams, useSearchParams } from "next/navigation";
import { OmnaveMark } from "@/components/brand/OmnaveLogo";
import TopBarTools, { HomeTools, LibrarySearch } from "@/components/TopBarTools";
import { PAGE_CONTAINER } from "@/components/layout/pageContainer";
import { calculateKitProgress } from "@/hooks/useProgressStats";
import { deskStorageHref } from "@/features/desk/storage/noteStorage";
import { resolveDeskStorageMode } from "@/features/desk/storage/mode";

export default function Header() {
  const router = useRouter();
  const pathname = usePathname() || "";
  const params = useParams();
  const searchParams = useSearchParams();
  
  const { 
    account, 
    notifications, 
    clearAllNotifications, 
    markNotificationAsRead, 
    markAllNotificationsAsRead,
    removeNotification,
    loading, 
    lessons, 
    quizScores,
  } = useUserContext();
  
  const { uploadStatus, uploadProgress, cancelUpload } = useUploadContext();

  const [mounted, setMounted] = useState(false);
  const [greeting, setGreeting] = useState("Good evening");
  const [firstName, setFirstName] = useState("Jhade");
  const [formattedDate, setFormattedDate] = useState("");
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [isPulsing, setIsPulsing] = useState(false);
  const [isSortMenuOpen, setIsSortMenuOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  // ─── Motion Master Timing Contract ───────────────────────────────────────────
  // Single source of truth for ALL header icon entry/exit/layout animations.
  // Crisp custom cubic-bezier gives a premium, snappy feel on a shared clock.
  const motionMasterTiming = { type: "tween" as const, duration: 0.22, ease: [0.32, 0.72, 0, 1] as const };

  // Kept for non-icon elements (left column cross-fade) — same clock, explicit type
  const sharedTransition = useMemo(() => ({
    type: "tween" as const,
    duration: 0.22,
    ease: [0.32, 0.72, 0, 1] as const,
  }), []);

  // Sync Search state with URL query parameters for /library
  const qParam = searchParams.get('q') || '';
  const [localSearch, setLocalSearch] = useState(qParam);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLocalSearch(qParam);
  }, [qParam]);

  useEffect(() => {
    if (pathname === '/library') {
      const handler = setTimeout(() => {
        const paramsObj = new URLSearchParams(window.location.search);
        if (localSearch) {
          paramsObj.set('q', localSearch);
        } else {
          paramsObj.delete('q');
        }
        router.replace(`/library?${paramsObj.toString()}`);
      }, 250);
      return () => clearTimeout(handler);
    }
  }, [localSearch, pathname, router]);

  // Listen for the spatial flying toast completion event to pulse the bell
  useEffect(() => {
    const handlePulse = () => {
      setIsPulsing(true);
      setTimeout(() => setIsPulsing(false), 1000);
    };
    window.addEventListener("pulse-bell-icon", handlePulse);
    return () => window.removeEventListener("pulse-bell-icon", handlePulse);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);

    const localHour = new Date().getHours();
    let currentGreeting = "Good Morning";
    if (localHour >= 12 && localHour < 18) {
      currentGreeting = "Good Afternoon";
    } else if (localHour >= 18) {
      currentGreeting = "Good Evening";
    }
    setGreeting(currentGreeting);

    const fullName = account?.name || "Learner";
    const nameFirst = fullName.split(' ')[0] || "Learner";
    const capitalizedName = nameFirst.charAt(0).toUpperCase() + nameFirst.slice(1);
    setFirstName(capitalizedName);

    const dateOptions: Intl.DateTimeFormatOptions = { weekday: 'long', month: 'long', day: 'numeric' };
    setFormattedDate(new Date().toLocaleDateString("en-US", dateOptions).toUpperCase());
  }, [account]);

  // Click outside to close notification popover
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Element;
      if (popoverRef.current && !popoverRef.current.contains(target) && !target.closest?.('#notification-bell-btn')) {
        setIsNotificationOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const unreadNotifications = useMemo(() => {
    return notifications ? notifications.filter((n) => !n.isRead) : [];
  }, [notifications]);

  const unreadTotal = unreadNotifications.length;
  const hasUnread = unreadTotal > 0 || uploadStatus === "uploading";
  const closeNotifications = () => {
    setIsNotificationOpen(false);
    document.getElementById('notification-bell-btn')?.focus();
  };

  const handleNotificationClick = (n: Notification) => {
    markNotificationAsRead(n.id);
    setIsNotificationOpen(false);
    if (n.id.startsWith("processed-")) {
      const lessonId = n.id.replace("processed-", "");
      router.push(`/lesson/${lessonId}`);
    }
  };

  const activeSort = searchParams.get('sort') || 'newest';
  const handleSortChange = (sortType: string) => {
    const paramsObj = new URLSearchParams(window.location.search);
    paramsObj.set('sort', sortType);
    router.replace(`/library?${paramsObj.toString()}`);
    setIsSortMenuOpen(false);
  };

  // Find dynamic lesson progress and title on lesson/[id]
  const currentLessonData = useMemo(() => {
    if (pathname.startsWith('/lesson/')) {
      const id = params?.id as string;
      const lesson = lessons?.find((l) => l.id === id);
      if (lesson) {
        const progress = calculateKitProgress(lesson, quizScores);
        const getCleanTitle = (path?: string | null) => {
          if (!path) return "Study Material";
          const base = path.split("/").pop() || "";
          const name = base.replace(/^\d+_/, "");
          return name.replace(".pdf", "") || "Study Material";
        };
        const title = lesson.title || getCleanTitle(lesson.file_path);
        return { title, progress };
      }
    }
    return null;
  }, [pathname, params, lessons, quizScores]);

  // Pages built on the dashboard kit share one top bar (search on the left, status on the right); their own
  // PageHeader carries the title, so the bar does not repeat it.
  const onHomeBar = pathname === '/desk' || pathname === '/desk/library' || pathname === '/progress' || pathname === '/profile' || pathname === '/settings';

  // Determine which page content should show in the Left column of Header
  const renderLeftSection = () => {
    if (pathname === '/library') {
      return (
        <div className="w-full relative flex items-center pr-2">
          <motion.div 
            layoutId="search-icon-layout" 
            transition={sharedTransition} 
            className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--ux-muted)]"
          >
            <Search size={18} />
          </motion.div>
          <input
            type="text"
            placeholder="Search study kits..."
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            className="w-full bg-[var(--ux-surface)] text-black pl-11 pr-4 py-3 rounded-full text-sm outline-none border-none shadow-[0px_4px_10px_rgba(0,0,0,0.05)] font-poppins"
          />
        </div>
      );
    }

    if (pathname.startsWith('/lesson/')) {
      return (
        <div className="flex items-center gap-3 min-w-0">
          <motion.button
            layoutId="back-button-layout"
            transition={sharedTransition}
            onClick={() => router.push('/library')}
            className={backBtnClass}
            aria-label="Go back to Library"
          >
            <ChevronLeft size={20} />
          </motion.button>
          <h1 className={`text-[15px] leading-[22px] font-poppins font-semibold truncate text-[var(--ux-ink)]`}>
            {currentLessonData?.title || "Study Material"}
          </h1>
        </div>
      );
    }

    if (onHomeBar) {
      return (
        <>
          <div className="flex items-center gap-2.5 md:hidden">
            <OmnaveMark size={36} />
            <span className="text-lg font-semibold text-[var(--ux-ink)]">omnave</span>
          </div>
          <LibrarySearch />
        </>
      );
    }

    if (pathname.startsWith('/desk/')) {
      return (
        <div className="flex items-center gap-3 min-w-0">
          <motion.button
            layoutId="back-button-layout"
            transition={sharedTransition}
            onClick={() => router.push(deskStorageHref('/desk', resolveDeskStorageMode(pathname, searchParams.toString()) ?? 'local'))}
            className={backBtnClass}
            aria-label="Back to Study Desk"
          >
            <ChevronLeft size={20} />
          </motion.button>
          <h1 className={`text-[18px] leading-[27px] font-poppins font-semibold truncate text-[var(--ux-ink)]`}>
            Study Desk
          </h1>
        </div>
      );
    }

    if (pathname === '/upload') {
      return (
        <h1 className="text-[18px] leading-[27px] font-poppins font-semibold text-[var(--ux-ink)]">
          Upload Study Kit
        </h1>
      );
    }

    // Default: Home Page Greeting
    return (
      <div className="flex-1 min-w-0">
        <h1 className={`text-[18px] leading-[27px] font-poppins font-semibold truncate text-[var(--ux-ink)]`}>
          {greeting}, {firstName}
        </h1>
        <p className={`font-poppins text-[12px] uppercase tracking-wider mt-1 text-[var(--ux-muted)]`}>
          {formattedDate}
        </p>
      </div>
    );
  };

  const showBell =
    pathname === '/home' ||
    pathname === '/progress' ||
    pathname === '/profile' ||
    pathname === '/settings' ||
    pathname === '/upload' ||
    pathname === '/desk' ||
    pathname.startsWith('/desk/');
  const showSettings =
    pathname === '/home' ||
    pathname === '/progress' ||
    pathname === '/profile' ||
    pathname === '/upload' ||
    pathname === '/desk' ||
    pathname.startsWith('/desk/');

  if (!mounted) {
    return (
      <header
        className="w-full relative z-10 flex-none pb-[88px] animate-pulse"
        style={{ paddingTop: 'calc(env(safe-area-inset-top) + 48px)' }}
      >
        <div className="max-w-5xl mx-auto px-[25px] flex justify-between items-start gap-4 select-none">
          <div className="h-6 w-48 bg-[var(--ux-border)] rounded mb-2" />
          <div className="flex gap-3 mt-1">
            <div className="w-10 h-10 rounded-full bg-[var(--ux-border)]" />
            <div className="w-10 h-10 rounded-full bg-[var(--ux-border)]" />
          </div>
        </div>
      </header>
    );
  }

  // Adaptive button classes for dark/light headers — locked to exact px dimensions to prevent Flexbox compression
  // No `transition-all` or `active:scale-95` here — CSS transitions fight Framer Motion's
  // layout projection and cause the border-radius / transform snap on shared-layout handoff.
  const ringClass = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)]';
  const backBtnClass = `p-2 rounded-full h-11 w-11 flex items-center justify-center cursor-pointer active:scale-95 transition-all bg-[var(--ux-surface)] border border-[var(--ux-border)] text-[var(--ux-ink)] hover:bg-[var(--ux-canvas)] motion-reduce:transform-none ${ringClass}`;
  const iconBtnClass = `p-2 rounded-full w-[44px] h-[44px] min-w-[44px] min-h-[44px] max-w-[44px] max-h-[44px] flex items-center justify-center cursor-pointer shadow-premium-glass border z-40 shrink-0 block overflow-hidden bg-[var(--ux-surface)] text-[var(--ux-ink)] border-[var(--ux-border)] hover:bg-[var(--ux-canvas)] ${ringClass}`;

  return (
    <header
      className="w-full relative z-50 flex-none pb-4"
      style={{
        paddingTop: 'calc(env(safe-area-inset-top) + 28px)',
      }}
    >
      <div className={`${PAGE_CONTAINER} flex justify-between items-start gap-4 select-none relative z-30`}>
        
        {/* Left Column: Title, search or navigation with dynamic cross-fade */}
        <div className="flex-1 min-w-0">
          <AnimatePresence mode="popLayout">
            <motion.div
              key={pathname.startsWith('/lesson/') ? '/lesson' : pathname}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={sharedTransition}
              className="w-full flex items-center"
            >
              {renderLeftSection()}
            </motion.div>
          </AnimatePresence>
        </div>

        {showBell && (onHomeBar ? <HomeTools /> : <TopBarTools />)}

        {/* Right Column: Dynamic Action Buttons — layout tweens parent width, locked children prevent icon distortion */}
        <motion.div layout="position" transition={motionMasterTiming} className="flex items-center gap-3 relative shrink-0 mt-1">
          <AnimatePresence mode="popLayout">
            
            {/* Bell Button (Shared layout) */}
            {/* NOTE: scale-pulse keyframe removed — the 40px overflow-hidden container clips any
                scale > 1, producing a visible snap-back on handoff. The isPulsing state is kept
                to drive the green-dot indicator only; no secondary animation clock is injected. */}
            {showBell && (
              <motion.button 
                id="notification-bell-btn"
                key="bell-btn"
                layoutId="bell-button-layout"
                layout="position"
                initial={{ x: 20, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: 20, opacity: 0 }}
                transition={motionMasterTiming}
                onClick={() => setIsNotificationOpen((open) => !open)}
                whileTap={{ scale: 0.90 }}
                // The unread badge sits on the edge, so this button must not clip.
                className={iconBtnClass.replace('block overflow-hidden', 'relative')}
                style={{ borderRadius: '50%' }}
                aria-label={unreadTotal > 0 ? `Notifications, ${unreadTotal} unread` : 'Notifications'}
                aria-expanded={isNotificationOpen}
                aria-haspopup="dialog"
              >
                <Bell size={20} className={isPulsing ? "animate-pulse text-[var(--ux-brand)]" : ""} />
                {!loading && hasUnread && (
                  <span aria-hidden="true" className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-[var(--ux-surface)] bg-[var(--ux-brand)] px-1 text-[10px] font-bold leading-none text-[var(--ux-surface)]">
                    {unreadTotal > 9 ? '9+' : unreadTotal || ''}
                  </span>
                )}
              </motion.button>
            )}

            {/* Settings Button (Shared layout) */}
            {showSettings && (
              <motion.button 
                key="settings-btn"
                layoutId="settings-button-layout"
                layout="position"
                initial={{ x: 20, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: 20, opacity: 0 }}
                transition={motionMasterTiming}
                onClick={() => router.push('/settings')}
                whileTap={{ scale: 0.90 }}
                className={iconBtnClass}
                style={{ borderRadius: '50%' }}
                aria-label="Open settings menu"
              >
                <Settings size={20}/>
              </motion.button>
            )}


            {/* Filter/Sort Button (Library Page only - Exiting right) */}
            {pathname === '/library' && (
              <motion.div
                key="sort-btn-wrapper"
                layout="position"
                initial={{ x: 20, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: 20, opacity: 0 }}
                transition={motionMasterTiming}
                className="relative shrink-0"
              >
                <button
                  onClick={() => setIsSortMenuOpen(!isSortMenuOpen)}
                  className="w-[44px] h-[44px] min-w-[44px] min-h-[44px] max-w-[44px] max-h-[44px] bg-[var(--ux-surface)] rounded-full flex items-center justify-center border-none cursor-pointer shadow-[0px_4px_10px_rgba(0,0,0,0.05)] hover:bg-[var(--ux-canvas)] shrink-0 block overflow-hidden"
                  style={{ borderRadius: '50%' }}
                  title="Sort Library"
                >
                  <SlidersHorizontal size={18} className="text-[var(--ux-brand)]" />
                </button>
                {isSortMenuOpen && (
                  <div className="absolute top-14 right-0 w-40 bg-[var(--ux-surface)] rounded-2xl shadow-[0px_8px_20px_rgba(0,0,0,0.1)] border border-[var(--ux-border)] overflow-hidden z-50 py-1 flex flex-col font-poppins">
                    {(['newest', 'oldest', 'a-z', 'progress'] as const).map((sortType) => (
                      <button
                        key={sortType}
                        onClick={() => handleSortChange(sortType)}
                        className={`px-4 py-2.5 text-left text-xs font-semibold hover:bg-[var(--ux-canvas)] transition-colors border-none cursor-pointer ${activeSort === sortType ? 'text-[var(--ux-brand)] bg-[var(--ux-brand)]/5' : 'text-[var(--ux-muted)]'}`}
                      >
                        {sortType === 'newest' ? 'Newest First' : sortType === 'oldest' ? 'Oldest First' : sortType === 'a-z' ? 'A-Z' : 'Highest Progress'}
                      </button>
                    ))}
                  </div>
                )}
              </motion.div>
            )}

            {/* Progress Circle percentage (Lesson Page only - Exiting right) */}
            {pathname.startsWith('/lesson/') && currentLessonData && (
              <motion.div 
                key="lesson-progress-circle"
                layout="position"
                initial={{ x: 20, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: 20, opacity: 0 }}
                transition={motionMasterTiming}
                className={`w-[44px] h-[44px] min-w-[44px] min-h-[44px] max-w-[44px] max-h-[44px] rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 z-40 block overflow-hidden border-2 border-[var(--ux-border)] bg-[var(--ux-surface)] text-[var(--ux-ink)]`}
                style={{ borderRadius: '50%' }}
              >
                {currentLessonData.progress}%
              </motion.div>
            )}

          </AnimatePresence>

          {/* macOS Notification Popover dropdown (positioned absolutely outside normal flow) */}
          <AnimatePresence>
            {isNotificationOpen && (
              <motion.div
                ref={popoverRef}
                initial={{ opacity: 0, y: -10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.95 }}
                transition={{ type: "spring", damping: 20, stiffness: 300 }}
                className="absolute right-0 top-14 z-[9999]"
              >
                <NotificationPanel
                  notifications={notifications ?? []}
                  upload={uploadStatus === 'uploading' ? {
                    progress: uploadProgress,
                    onCancel: () => { if (window.confirm('Cancel the active PDF processing job? Reserved quota will be refunded.')) void cancelUpload(); },
                  } : null}
                  onOpen={handleNotificationClick}
                  onDismiss={removeNotification}
                  onMarkAllRead={markAllNotificationsAsRead}
                  onClearAll={clearAllNotifications}
                  onClose={closeNotifications}
                />
              </motion.div>
            )}
          </AnimatePresence>

        </motion.div>
      </div>
    </header>
  );
}
