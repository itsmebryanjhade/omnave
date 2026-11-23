"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, FileText, MoreVertical, Plus, Upload } from "lucide-react";
import { DeleteLessonDialog } from "@/components/library/DeleteLessonDialog";
import { useToast } from "@/components/ToastProvider";
import { useUserContext } from "@/context/UserContext";
import { useNetworkStatus } from "@/hooks/useNetworkStatus";
import { calculateKitProgress } from "@/hooks/useProgressStats";
import { getCachedLessonIds } from "@/lib/offlineStorage";
import StaggerContainer from "@/components/ui/animation/StaggerContainer";
import StaggerItem from "@/components/ui/animation/StaggerItem";
import { filterLibraryItems, formatLibraryRelationships } from "@/features/library/model";
import type { LibraryFilter, LibraryItem } from "@/features/library/types";
import { deskStorageHref } from "@/features/desk/storage/noteStorage";

const FILTERS: { value: LibraryFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "notes", label: "Notes" },
  { value: "documents", label: "Documents" },
  { value: "flashcards", label: "Flashcards" },
  { value: "quizzes", label: "Quizzes" },
];

function workspaceHref(item: LibraryItem, filter: LibraryFilter): string {
  if (item.kind === "material") return "/lesson/" + item.id;
  if (filter === "all") return deskStorageHref("/desk/" + item.id, 'hosted');
  const tab = filter === "flashcards" ? "flashcards" : filter === "quizzes" ? "quiz" : "note";
  return deskStorageHref("/desk/" + item.id + "?tab=" + tab, 'hosted');
}

function dateLabel(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString();
}

export default function LibraryPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const isOnline = useNetworkStatus();
  const { lessons, quizScores, loading: authLoading, refreshUser } = useUserContext();
  const searchTerm = searchParams.get("q")?.trim() ?? "";
  const activeSort = searchParams.get("sort") ?? "newest";

  const [activeFilter, setActiveFilter] = useState<LibraryFilter>("all");
  const [items, setItems] = useState<LibraryItem[]>([]);
  const [requestState, setRequestState] = useState<"loading" | "ready" | "error">("loading");
  const [requestError, setRequestError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [cachedLessonIds, setCachedLessonIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    let active = true;
    getCachedLessonIds().then((ids) => {
      if (active) setCachedLessonIds(ids);
    });
    return () => { active = false; };
  }, [lessons]);

  useEffect(() => {
    if (authLoading) return;
    const controller = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRequestState("loading");
    setRequestError("");
    const query = searchTerm ? "?q=" + encodeURIComponent(searchTerm) : "";

    fetch("/api/library" + query, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const body = await response.json() as { items?: unknown; error?: { message?: string } };
        if (!response.ok) throw new Error(body.error?.message || "Unable to load your Library.");
        if (!Array.isArray(body.items)) throw new Error("The Library response was invalid.");
        return body.items as LibraryItem[];
      })
      .then((nextItems) => {
        setItems(nextItems);
        setRequestState("ready");
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === "AbortError") return;
        setRequestError(error instanceof Error ? error.message : "Unable to load your Library.");
        setRequestState("error");
      });

    return () => controller.abort();
  }, [authLoading, searchTerm, reloadKey]);

  const visibleItems = useMemo(() => {
    const filtered = filterLibraryItems(items, activeFilter);
    const progress = (item: LibraryItem) => {
      if (item.kind !== "material") return 0;
      const lesson = lessons.find((candidate) => candidate.id === item.id);
      return lesson ? calculateKitProgress(lesson, quizScores) : 0;
    };
    return [...filtered].sort((a, b) => {
      if (activeSort === "oldest") return Date.parse(a.createdAt) - Date.parse(b.createdAt);
      if (activeSort === "a-z") return a.title.localeCompare(b.title);
      if (activeSort === "progress") return progress(b) - progress(a);
      return Date.parse(b.updatedAt) - Date.parse(a.updatedAt);
    });
  }, [items, activeFilter, activeSort, lessons, quizScores]);

  const handleDeleteConfirm = useCallback(async () => {
    if (!deleteTargetId) return;
    setIsDeleting(true);
    try {
      const response = await fetch("/api/process-material/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ materialId: deleteTargetId }),
      });
      if (!response.ok) throw new Error("Delete failed");
      toast("Study Kit deleted successfully", "success");
      await refreshUser();
      setReloadKey((value) => value + 1);
    } catch (error) {
      console.error(error);
      toast("Error deleting Study Kit", "error");
    } finally {
      setIsDeleting(false);
      setDeleteTargetId(null);
    }
  }, [deleteTargetId, refreshUser, toast]);

  const clearSearchAndFilter = () => {
    const params = new URLSearchParams(window.location.search);
    params.delete("q");
    router.replace("/library" + (params.toString() ? "?" + params.toString() : ""));
    setActiveFilter("all");
  };

  return (
    <div className="w-full flex-1 flex flex-col gap-5 font-poppins">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="m-0 text-2xl font-bold text-[var(--ux-ink)]">Library</h1>
          <p className="mt-1 text-sm text-[var(--ux-muted)]">Your notes, documents, flashcards, and quizzes in one place.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/desk?storage=hosted" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[var(--ux-brand)] px-4 text-sm font-semibold text-white hover:bg-[var(--ux-brand-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)]">
            <Plus size={17} aria-hidden="true" /> New note
          </Link>
          <Link href="/upload" className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--ux-border)] bg-[var(--ux-surface)] px-4 text-sm font-semibold text-[var(--ux-ink)] hover:bg-[var(--ux-canvas)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)]">
            <Upload size={17} aria-hidden="true" /> Upload
          </Link>
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter Library by type">
        {FILTERS.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            aria-pressed={activeFilter === value}
            onClick={() => setActiveFilter(value)}
            className={"min-h-11 shrink-0 rounded-full px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)] " +
              (activeFilter === value ? "bg-[var(--ux-brand)] text-white" : "bg-[var(--ux-canvas)] text-[var(--ux-ink)] hover:bg-[var(--ux-border)]")}
          >
            {label}
          </button>
        ))}
      </div>

      {requestState === "loading" ? (
        <div role="status" aria-live="polite" aria-busy="true" className="space-y-3">
          <span className="sr-only">Loading your Library…</span>
          {[1, 2, 3].map((index) => <div key={index} className="h-20 animate-pulse rounded-3xl border border-[var(--ux-border)] bg-[var(--ux-canvas)] motion-reduce:animate-none" />)}
        </div>
      ) : requestState === "error" ? (
        <div role="alert" className="flex flex-col items-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-10 text-center">
          <AlertCircle className="h-6 w-6 text-red-600" aria-hidden="true" />
          <p className="m-0 text-sm text-red-700">{!isOnline ? "You’re offline. Reconnect to refresh your Library." : requestError}</p>
          <button type="button" onClick={() => setReloadKey((value) => value + 1)} className="min-h-11 rounded-lg bg-[var(--ux-surface)] px-4 text-sm font-semibold text-[var(--ux-ink)] ring-1 ring-[var(--ux-border)] hover:bg-[var(--ux-canvas)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)]">
            Retry
          </button>
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-[var(--ux-border)] bg-[var(--ux-surface)] px-5 py-14 text-center">
          <FileText className="h-8 w-8 text-[var(--ux-brand)]" aria-hidden="true" />
          <div>
            <h2 className="m-0 text-lg font-semibold text-[var(--ux-ink)]">
              {searchTerm ? "No results found" : activeFilter === "all" ? "Your Library is empty" : "No " + activeFilter + " yet"}
            </h2>
            <p className="mt-1 text-sm text-[var(--ux-muted)]">
              {searchTerm ? "Try another search or clear your filters." : "Create a note or upload study material to get started."}
            </p>
          </div>
          {(searchTerm || activeFilter !== "all") ? (
            <button type="button" onClick={clearSearchAndFilter} className="min-h-11 rounded-lg px-4 text-sm font-semibold text-[var(--ux-brand)] hover:bg-[var(--ux-surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)]">
              Clear search and filters
            </button>
          ) : (
            <div className="flex flex-wrap justify-center gap-2">
              <Link href="/desk?storage=hosted" className="inline-flex min-h-11 items-center rounded-lg bg-[var(--ux-brand)] px-4 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)]">Create a note</Link>
              <Link href="/upload" className="inline-flex min-h-11 items-center rounded-lg border border-[var(--ux-border)] bg-[var(--ux-surface)] px-4 text-sm font-semibold text-[var(--ux-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)]">Upload material</Link>
            </div>
          )}
        </div>
      ) : (
        <StaggerContainer staggerChildren={0.04} className="flex w-full flex-col gap-3">
          {visibleItems.map((item) => {
            const relationships = formatLibraryRelationships(item);
            return (
              <StaggerItem key={item.kind + ":" + item.id} className="flex items-center gap-3 rounded-3xl border border-[var(--ux-border)] bg-[var(--ux-surface)] p-4  transition-colors hover:border-[var(--ux-border)]">
                <Link href={workspaceHref(item, activeFilter)} className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)]">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-icon bg-[var(--ux-notes-bg)] text-[var(--ux-brand)]">
                    <FileText size={20} aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-[var(--ux-ink)]">{item.title || "Untitled item"}</span>
                    <span className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-[var(--ux-muted)]">
                      <span>{item.kind === "material" ? (item.materialType || "Document").toUpperCase() + " document" : "Study workspace"}</span>
                      {item.kind === "material" && <span className={"rounded px-1.5 py-0.5 " + (item.isProcessed ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700")}>{item.isProcessed ? "Ready" : "Processing"}</span>}
                      {relationships.map((label) => <span key={label} className="rounded bg-[var(--ux-canvas)] px-1.5 py-0.5">{label}</span>)}
                      {item.kind === "material" && cachedLessonIds.has(item.id) && <span className="rounded bg-[var(--ux-notes-bg)] px-1.5 py-0.5 text-[var(--ux-brand)]">Available offline</span>}
                    </span>
                  </span>
                  <span className="hidden shrink-0 text-xs text-[var(--ux-muted)] sm:block">{dateLabel(item.updatedAt)}</span>
                </Link>
                {item.kind === "material" && (
                  <button type="button" onClick={() => setDeleteTargetId(item.id)} aria-label={"Delete " + item.title} title="Delete document" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--ux-muted)] hover:bg-[var(--ux-canvas)] hover:text-[var(--ux-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)]">
                    <MoreVertical size={18} aria-hidden="true" />
                  </button>
                )}
              </StaggerItem>
            );
          })}
        </StaggerContainer>
      )}

      <DeleteLessonDialog
        isOpen={deleteTargetId !== null}
        onClose={() => setDeleteTargetId(null)}
        onConfirm={handleDeleteConfirm}
        isDeleting={isDeleting}
      />
    </div>
  );
}
