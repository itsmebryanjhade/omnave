import type { Metadata } from 'next';
import { StaticInfoPage } from '@/components/StaticInfoPage';

export const metadata: Metadata = {
  title: 'Privacy policy - Omnave',
  description: 'How Omnave handles your account, study materials, Google sign-in and AI processing, and how to delete your data.',
  alternates: { canonical: '/privacy' },
};

export default function PrivacyPage() {
  return <StaticInfoPage title="Privacy policy" updated="November 28, 2026">
    <section><h2>Information Omnave processes</h2><p>Omnave processes account details, uploaded study materials, generated study content, quiz results, progress, usage limits, and technical events needed to operate and secure the service.</p></section>
    <section><h2>Signing in with Google</h2><p>If you choose Continue with Google, Google shares your name, email address and profile picture with Omnave. We use them only to create your account, sign you in, and show your name and picture in the app. We do not ask for access to your Gmail, Google Drive, contacts or any other Google data.</p><ul><li>We do not use your Google data for advertising.</li><li>We do not sell your Google data or share it with anyone except the services that run Omnave’s sign-in (Supabase) as needed to operate your account.</li><li>You can remove Omnave’s access at any time in your Google Account under Security, then Third-party apps and services. Deleting your Omnave account in Settings also deletes this information from Omnave.</li></ul></section>
    <section><h2>How information is used</h2><ul><li>Generate summaries, flashcards, quizzes, and tutor responses.</li><li>Save learning progress and enforce plan limits.</li><li>Diagnose failed jobs, prevent abuse, and improve reliability.</li></ul></section>
    <section><h2>Storage and AI processing</h2><p>Uploaded files and generated study data are stored with the account. Relevant material may be sent to configured AI providers to generate requested learning content. Offline copies may also be stored on the learner’s device.</p></section>
    <section><h2>Deletion</h2><p>Learners can permanently delete their account from Settings. This removes the account, stored study material, generated content, progress records, and associated files. Offline copies on the current device are also cleared during the deletion flow.</p></section>
  </StaticInfoPage>;
}
