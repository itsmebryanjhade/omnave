// The study profile set during onboarding: name, what you study, your subjects and a daily goal.
// Saved to the account (user metadata) and to this device, so local-first Home can use it without a cloud session.

export type StudyLevel = 'high-school' | 'college' | 'graduate' | 'exam' | 'self';

export interface StudyProfile {
  name: string;
  level: StudyLevel | null;
  course: string;
  subjects: string[];
  /** Study actions per day (a card review or a quiz attempt counts as one); null means no goal. */
  dailyGoal: number | null;
}

export const LEVELS: readonly { value: StudyLevel; label: string; hint: string }[] = [
  { value: 'high-school', label: 'High school', hint: 'Senior high or secondary' },
  { value: 'college', label: 'College or university', hint: 'Bachelor or associate' },
  { value: 'graduate', label: 'Graduate school', hint: 'Masters, PhD, law or med' },
  { value: 'exam', label: 'Exam or license prep', hint: 'Boards, certifications' },
  { value: 'self', label: 'Learning on my own', hint: 'Skills, hobbies, languages' },
];

export const GOAL_OPTIONS = [5, 10, 20, 30] as const;
export const MAX_SUBJECTS = 6;
const MAX_NAME = 60;
const MAX_COURSE = 80;
const MAX_SUBJECT = 40;

const SUGGESTIONS: Record<StudyLevel, string[]> = {
  'high-school': ['Biology', 'Chemistry', 'Physics', 'Math', 'History', 'English'],
  college: ['Anatomy', 'Calculus', 'Psychology', 'Economics', 'Programming', 'Statistics'],
  graduate: ['Research methods', 'Statistics', 'Pharmacology', 'Law', 'Literature review', 'Thesis'],
  exam: ['Practice questions', 'Key terms', 'Formulas', 'Case studies', 'Regulations', 'Review notes'],
  self: ['Spanish', 'Japanese', 'Coding', 'Music theory', 'Design', 'Finance'],
};

export function suggestedSubjects(level: StudyLevel | null): string[] {
  return level ? SUGGESTIONS[level] : SUGGESTIONS.college;
}

const clean = (value: unknown, max: number) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '');

/** Untrusted input (form state or stored JSON) to a valid profile. Unknown values are dropped, never saved. */
export function normalizeProfile(input: Partial<Record<keyof StudyProfile, unknown>>): StudyProfile {
  const level = LEVELS.some((l) => l.value === input.level) ? (input.level as StudyLevel) : null;
  const seen = new Set<string>();
  const subjects = (Array.isArray(input.subjects) ? input.subjects : [])
    .map((s) => clean(s, MAX_SUBJECT))
    .filter((s) => s && !seen.has(s.toLowerCase()) && seen.add(s.toLowerCase()))
    .slice(0, MAX_SUBJECTS);
  const dailyGoal = (GOAL_OPTIONS as readonly number[]).includes(input.dailyGoal as number) ? (input.dailyGoal as number) : null;
  return { name: clean(input.name, MAX_NAME), level, course: clean(input.course, MAX_COURSE), subjects, dailyGoal };
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? '';
}

/** What goes to the account (Supabase user metadata). `full_name` is the field sign-up already uses. */
export function toAccountMetadata(profile: StudyProfile) {
  return {
    full_name: profile.name,
    study_level: profile.level,
    course: profile.course,
    subjects: profile.subjects,
    daily_goal: profile.dailyGoal,
    onboarding_complete: true,
  };
}

const KEY = 'omnave_study_profile';

/** The profile saved on this device, or null when there is none or it cannot be read. */
export function readLocalStudyProfile(): StudyProfile | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? normalizeProfile(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function saveLocalStudyProfile(profile: StudyProfile): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(profile));
  } catch {
    // Storage blocked or full: the account copy still holds the profile.
  }
}
