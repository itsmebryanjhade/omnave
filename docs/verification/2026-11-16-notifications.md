# Notifications: verification (2026-11-16)

## Problems found
- **Made-up content:** `UserContext` wrote starter notifications into storage on first load: "Welcome to Omnave", "AI Study Tip", "Material Processed" and "Streak Active!". They had fake times ("1h ago", "2h ago", "10m ago"), and two promised AI generation. This broke the honest-data rule and the product rules.
- **Never loaded in local mode:** the load effect waited on the internal auth `loading` flag, which never clears in local mode. So on local pages the list never loaded, even when entries were stored.
- **Hard to read and use:**
  - Text was 9–11px and "CLEAR ALL" was a tiny all-caps label.
  - There was no visible unread state, no "mark all as read" and no way to dismiss one item.
  - Escape did not close the panel and it had no dialog semantics.
  - The bell's green dot was clipped by the button's `overflow-hidden`.
  - Clicking the bell while open closed the panel on mouse-down and reopened it on click.

## Changes
- **`lib/notifications.ts`** (pure functions, tested):
  - `cleanNotifications` drops the old made-up IDs and malformed entries.
  - `notificationTime` gives the age from `createdAt`, using the existing `relativeAge`.
  - `unreadCount`.
  - `#home-model` is added to the `package.json` imports.
- **`context/UserContext.tsx`:**
  - Nothing is seeded any more.
  - Storage is cleaned and rewritten once on load.
  - `addNotification` stamps `createdAt`.
  - New `markAllNotificationsAsRead`.
  - One `saveNotifications` helper guards against storage errors.
  - The load effect waits on the exposed loading flag, which is false in local mode.
- **`components/navigation/NotificationPanel.tsx`:**
  - A design-system popover: `role="dialog"` labelled "Notifications", with a "N new" chip and a 44px close button.
  - Items have a tinted icon by type, a bold title plus a dot when unread, a 14px description and a real relative time.
  - Each item has a Dismiss button, always visible on touch screens and shown on hover/focus on desktop.
  - Footer: "Mark all as read" (disabled when nothing is unread) and "Clear all".
  - Empty state: "You're all caught up", saying when items will appear.
  - Escape closes the panel and returns focus to the bell.
  - The upload-in-progress block is kept for hosted mode, restyled with a labelled progress bar and Cancel.
- **`components/Header.tsx`:**
  - The bell's label reads "Notifications, N unread".
  - The bell has `aria-expanded` and an unread-count badge (9+ cap) that is no longer clipped.
  - Clicking the bell no longer reopens a panel that is closing.

## Checks
- `tests/notifications.test.mjs` was written first and failed (module missing). It now passes 5/5.
- `workspace-shell` passes after the badge uses the surface token instead of `text-white`.
- Full suite: 685 pass, 0 fail. `tsc` is clean, and eslint shows no new errors.
- Fresh-profile CDP run on `/desk/library`. Its storage was seeded with 2 old made-up items and 2 real-shaped import notices.
  - The old items were removed from storage, so the stored IDs are now `processed-a1,processed-b2`.
  - The bell reads "Notifications, 1 unread" with a "1" badge.
  - Items show "5 minutes ago" and "yesterday".
  - Mark all as read clears the unread state. Dismiss removes one item.
  - The bell toggle closes the panel. Escape closes it and focus returns to the bell. Clear all shows the empty state.
  - 390px: the panel fits the width.
  - No console problems.
- **Not exercised:** a real import finishing (hosted upload). That path still calls `addNotification` with the same shape, which now gets a timestamp.
