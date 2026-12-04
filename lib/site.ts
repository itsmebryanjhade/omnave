/** Public address of the live site, used for canonical links, the sitemap and share images. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://omnave.sanx.dev").replace(/\/$/, "");

/** Pages anyone can read without signing in: the only ones listed for search engines. */
export const PUBLIC_PAGES = ["/", "/support", "/privacy", "/terms"];

/** Share image for link previews. A page that sets its own openGraph must list it again. */
export const OG_IMAGE = { url: "/og-image.png", width: 1200, height: 630, alt: "Omnave: turn your notes into flashcards that stick" };
