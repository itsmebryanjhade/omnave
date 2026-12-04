import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import "./globals.css";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-poppins",
});
import BottomNav from "@/components/BottomNav";
import TabScrollRestorer from "@/components/TabScrollRestorer";
import { UserProvider } from "@/context/UserContext";
import { AssessmentProvider } from "@/context/AssessmentContext";
import { UploadProvider } from "@/context/UploadContext";
import OnboardingGuard from "@/components/OnboardingGuard";
import { PWAProvider } from "@/components/PWAProvider";
import { ToastProvider } from "@/components/ToastProvider";
import { ThemeProvider } from "@/components/ThemeProvider";
import { NavigationProvider } from "@/context/NavigationContext";
import WorkspaceShell from "@/components/layout/WorkspaceShell";
import { BootSplash } from "@/components/BootSplash";
import { OG_IMAGE, SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Omnave",
  description: "Your study workspace: notes, flashcards and practice quizzes, saved on your device.",
  openGraph: { type: "website", siteName: "Omnave", images: [OG_IMAGE] },
  twitter: { card: "summary_large_image", images: [OG_IMAGE.url] },
  // The tab gets the transparent, enlarged favicon; the phone app icon (dark tile) is only for home screens.
  icons: {
    icon: [{ url: '/favicon.ico', sizes: 'any' }, { url: '/favicon.svg', type: 'image/svg+xml' }],
    apple: '/apple-touch-icon.png',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Omnave',
    startupImage: [
      '/omnave.png',
    ],
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport = {
  themeColor: '#6949a8',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // suppressHydrationWarning: next-themes sets data-theme on <html> before
    // React hydrates, which would cause a mismatch. This tells React to accept
    // the DOM as-is for this element (per Next.js preventing-flash docs).
    <html lang="en" suppressHydrationWarning className={`${poppins.variable} bg-white`}>
      <body className={`${poppins.className} bg-white text-omnave-primary-text antialiased min-h-screen relative [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]`}>
        <BootSplash />
        <ThemeProvider>
          <PWAProvider>
            <ToastProvider>
              <UserProvider>
                <OnboardingGuard>
                  <UploadProvider>
                    <AssessmentProvider>
                      <NavigationProvider>
                        <WorkspaceShell>
                          {children}
                        </WorkspaceShell>
                        <TabScrollRestorer />
                      </NavigationProvider>
                    </AssessmentProvider>
                  </UploadProvider>
                </OnboardingGuard>
              </UserProvider>
            </ToastProvider>
          </PWAProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}