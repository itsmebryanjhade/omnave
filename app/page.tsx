import type { Metadata } from "next";
import LandingPage from "@/components/landing/LandingPage";
import { OG_IMAGE, SITE_URL } from "@/lib/site";

const title = "Omnave — Turn your notes into flashcards and practice quizzes";
const description =
  "Omnave is a free study workspace for students. Write or import your notes, turn them into flashcards, practice quizzes and summaries, and review offline.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/" },
  openGraph: { type: "website", siteName: "Omnave", title, description, url: "/", images: [OG_IMAGE] },
  twitter: { card: "summary_large_image", title, description, images: [OG_IMAGE.url] },
};

const author = {
  "@type": "Person",
  name: "Bryan Jhade Ebuan",
  url: "https://bryanjhadeebuan.sanx.dev",
};

/** Names the site and the app for search engines, and credits who built it. */
const jsonLd = [
  { "@context": "https://schema.org", "@type": "WebSite", name: "Omnave", url: `${SITE_URL}/` },
  {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "Omnave",
    url: `${SITE_URL}/`,
    description,
    applicationCategory: "EducationalApplication",
    operatingSystem: "Any (web browser, installable app)",
    image: `${SITE_URL}/og-image.png`,
    author,
  },
];

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <LandingPage />
    </>
  );
}
