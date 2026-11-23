'use client';

import { Suspense } from 'react';
import { ProfileView } from '@/features/desk/components/ProfileView';

// Your account page: identity, plan, cloud usage, and what is saved on this device.
export default function ProfilePage() {
  return (
    <Suspense fallback={null}>
      <ProfileView />
    </Suspense>
  );
}
