import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { cleanNotifications, notificationTime, unreadCount } from '../lib/notifications.ts'

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const NOW = new Date('2026-11-16T12:00:00')

test('made-up starter notifications with fake times are dropped; real ones stay', () => {
  const saved = [
    { id: 'welcome', type: 'welcome', title: 'Welcome to Omnave', desc: '', time: '1h ago', isRead: false },
    { id: 'ai', type: 'ai', title: 'AI Study Tip', desc: '', time: '2h ago', isRead: false },
    { id: 'streak', type: 'streak', title: 'Streak Active!', desc: '', time: 'Just now', isRead: false },
    { id: 'lesson', type: 'lesson', title: 'Material Processed', desc: '', time: '10m ago', isRead: false },
    { id: 'processed-42', type: 'lesson', title: 'Material Processed', desc: '"Bio" is ready.', time: 'Just now', isRead: false },
  ]
  assert.deepEqual(cleanNotifications(saved).map((n) => n.id), ['processed-42'])
  assert.deepEqual(cleanNotifications('nonsense'), [])
})

test('times come from when it happened, falling back to the stored label', () => {
  assert.equal(notificationTime({ createdAt: '2026-11-16T11:55:00', time: 'Just now' }, NOW), '5 minutes ago')
  assert.equal(notificationTime({ time: 'Just now' }, NOW), 'Just now')
})

test('unread count', () => {
  assert.equal(unreadCount([{ isRead: false }, { isRead: true }, { isRead: false }]), 2)
})

test('the context no longer invents notifications and can mark all as read', () => {
  const context = read('context/UserContext.tsx')
  assert.doesNotMatch(context, /AI Study Tip|Welcome to Omnave|generateDefaultNotifications/)
  assert.match(context, /markAllNotificationsAsRead/)
  assert.match(context, /createdAt: new Date\(\)\.toISOString\(\)/)
})

test('the panel is an accessible, design-system popover with clear actions', () => {
  const panel = read('components/navigation/NotificationPanel.tsx')
  assert.match(panel, /role="dialog"/)
  assert.match(panel, /aria-labelledby=/)
  assert.match(panel, /Mark all as read/)
  assert.match(panel, /Clear all/)
  assert.match(panel, /aria-label=\{`Dismiss/)
  assert.match(panel, /Escape/)
  assert.match(panel, /all caught up/i)
  assert.match(panel, /var\(--ux-/)
  assert.doesNotMatch(panel, /text-\[(?:9|10|11)px\]|text-black|uppercase/)
  const header = read('components/Header.tsx')
  assert.match(header, /<NotificationPanel/)
  assert.match(header, /unread/)
})
