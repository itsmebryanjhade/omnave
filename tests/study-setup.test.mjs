import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { GOAL_OPTIONS, LEVELS, firstName, normalizeProfile, suggestedSubjects, toAccountMetadata } from '../lib/studyProfile.ts'
import { todayActivity } from '../features/desk/homeModel.ts'

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

test('a study profile is cleaned before it is saved: trimmed, bounded, no duplicate subjects', () => {
  const profile = normalizeProfile({
    name: '  Alex   Rivera ',
    level: 'college',
    course: '  BS Nursing  ',
    subjects: [' Biology', 'biology', 'Anatomy', '', 'Chemistry', 'Math', 'History', 'English', 'Art'],
    dailyGoal: 20,
  })
  assert.equal(profile.name, 'Alex Rivera')
  assert.equal(profile.course, 'BS Nursing')
  assert.deepEqual(profile.subjects, ['Biology', 'Anatomy', 'Chemistry', 'Math', 'History', 'English'])
  assert.equal(profile.dailyGoal, 20)
})

test('unknown levels and goals are dropped rather than saved', () => {
  const profile = normalizeProfile({ name: 'A', level: 'wizard', course: 'x'.repeat(200), subjects: 'nope', dailyGoal: 7 })
  assert.equal(profile.level, null)
  assert.equal(profile.course.length, 80)
  assert.deepEqual(profile.subjects, [])
  assert.equal(profile.dailyGoal, null)
})

test('levels, goals and suggestions are defined, and suggestions follow the level', () => {
  assert.ok(LEVELS.length >= 4)
  assert.ok(GOAL_OPTIONS.includes(10) && GOAL_OPTIONS.includes(20))
  assert.notDeepEqual(suggestedSubjects('high-school'), suggestedSubjects('college'))
  assert.equal(firstName('  Alex Rivera '), 'Alex')
  assert.equal(firstName(''), '')
})

test('the account copy keeps the existing fields and marks onboarding complete', () => {
  const data = toAccountMetadata(normalizeProfile({ name: 'Alex Rivera', level: 'college', course: 'BS Nursing', subjects: ['Biology'], dailyGoal: 10 }))
  assert.equal(data.full_name, 'Alex Rivera')
  assert.equal(data.study_level, 'college')
  assert.equal(data.course, 'BS Nursing')
  assert.deepEqual(data.subjects, ['Biology'])
  assert.equal(data.daily_goal, 10)
  assert.equal(data.onboarding_complete, true)
})

test("today's study actions count reviews and quiz attempts from today only", () => {
  const now = new Date('2026-11-16T15:00:00')
  const records = [
    { kind: 'flashcard-review', id: 'a', at: '2026-11-16T09:00:00', key: 'a', setId: 's', sessionId: 'x', cardId: '1', rating: 'good' },
    { kind: 'quiz-attempt', id: 'b', at: '2026-11-16T10:00:00', key: 'b', quizId: 'q', quizVersion: 1, correct: 1, total: 1 },
    { kind: 'flashcard-review', id: 'c', at: '2026-11-15T22:00:00', key: 'c', setId: 's', sessionId: 'x', cardId: '2', rating: 'easy' },
  ]
  assert.equal(todayActivity(records, now), 2)
  assert.equal(todayActivity([], now), 0)
})

test('the setup flow asks name, studies, subjects and goal, saves to the account and this device, then opens Home', () => {
  const flow = read('components/onboarding/SetupFlow.tsx')
  for (const step of ['What should we call you?', 'What are you studying?', 'Which subjects', 'daily goal']) assert.match(flow, new RegExp(step, 'i'), step)
  assert.match(flow, /updateUser\(\{ data: toAccountMetadata\(/)
  assert.match(flow, /saveLocalStudyProfile\(/)
  assert.match(flow, /role="progressbar"/)
  assert.match(flow, /role="alert"/)
  assert.match(flow, /'\/desk'/)
  assert.doesNotMatch(flow, /'\/home'|text-gray-\d|#6949a8|\/icon\.png/)
  assert.match(read('app/welcome/page.tsx'), /<SetupFlow/)
})

test('Home uses the setup: greeting by name, subject shortcuts, and the daily goal', () => {
  const landing = read('features/desk/components/DeskLanding.tsx')
  assert.match(landing, /firstName\(/)
  assert.match(landing, /New note: \$\{subject\}|`New note: \$\{/)
  assert.match(read('features/desk/components/DeskLandingController.tsx'), /readLocalStudyProfile\(/)
  assert.match(read('features/desk/components/HomeStats.tsx'), /todayActivity\(/)
})

test('signing in before verifying offers a fresh code instead of a dead end', () => {
  const form = read('components/auth/AuthForm.tsx')
  assert.match(form, /email_not_confirmed|email not confirmed/i)
  assert.match(form, /Send me a code/)
})
