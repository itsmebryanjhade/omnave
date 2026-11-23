import { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Omnave',
    short_name: 'Omnave',
    description: 'Your study workspace: notes, flashcards and practice quizzes, saved on your device.',
    id: '/',
    start_url: '/desk',
    scope: '/',
    display: 'standalone',
    orientation: 'any',
    background_color: '#F7F3EE',
    theme_color: '#F7F3EE',
    icons: [
      {
        src: '/icon.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'maskable'
      },
      {
        src: '/icon.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable'
      }
    ],
  }
}
