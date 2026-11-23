import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const page = read('app/page.tsx')
const landing = () => ['components/landing/LandingSections.tsx', 'components/landing/LiveDemo.tsx', 'components/landing/HowItWorks.tsx', 'components/landing/FeatureMarquee.tsx', 'components/landing/Features.tsx', 'components/landing/Control.tsx', 'components/landing/Install.tsx', 'components/landing/Faq.tsx', 'components/landing/Closing.tsx', 'components/landing/Nav.tsx'].filter((p) => existsSync(new URL(`../${p}`, import.meta.url))).map(read).join('\n') + page

test('the landing uses the workspace logo, tokens and type, not the old look', () => {
  assert.match(page, /OmnaveLogo|OmnaveMark/)
  assert.doesNotMatch(landing(), /\/omnave\.png|bg-gray-50|text-gray-900|bg-purple-400/)
  assert.match(landing(), /var\(--ux-canvas\)/)
})

test('signed-in visitors go to Home, which is /desk now', () => {
  assert.match(page, /router\.replace\('\/desk'\)/)
  assert.doesNotMatch(page, /router\.replace\('\/home'\)/)
})

test('the page is account first: every call to action leads to sign-up or sign-in', () => {
  const all = landing()
  assert.match(all, /Create free account/)
  assert.match(all, /Sign in/)
  assert.doesNotMatch(all, /without an account|href="\/desk"/)
  assert.match(read('components/landing/Faq.tsx'), /Do I need an account\?', a: 'Yes/)
  assert.match(read('components/landing/Closing.tsx'), /export function FinalCta\(\{ onSignUp, onSignIn \}/)
  for (const id of ['features', 'how-it-works', 'faq']) assert.match(all, new RegExp(`id="${id}"`), id)
})

test('claims stay honest: nothing automatic, no invented numbers, no AI tutor promise', () => {
  const all = landing()
  assert.doesNotMatch(all, /document-aware AI tutor|automated stages|instantly generate|Forget nothing/i)
  assert.doesNotMatch(all, /\b\d{1,3}(,\d{3})+\+?\s*(students|learners|users)|testimonial|★★★/i)
  assert.match(all, /Nothing is generated automatically|nothing is generated/i)
})

test('a live demo lets visitors try real cards and a quiz question', () => {
  assert.ok(existsSync(new URL('../components/landing/LiveDemo.tsx', import.meta.url)))
  const demo = read('components/landing/LiveDemo.tsx')
  assert.match(demo, /role="tablist"/)
  assert.match(demo, /Reveal answer|Show answer/)
  assert.match(demo, /Again[\s\S]*Hard[\s\S]*Good[\s\S]*Easy/)
  assert.match(demo, /useReducedMotion|motion-reduce/)
  assert.match(demo, /Sample/)
})

test('app icon, favicon and descriptions follow the new brand', () => {
  assert.doesNotMatch(read('app/manifest.ts'), /AI-Powered/)
  assert.doesNotMatch(read('app/layout.tsx'), /AI-Powered/)
  assert.ok(existsSync(new URL('../scripts/render-brand-icons.mjs', import.meta.url)))
})

test('hero: rotating tool word in the headline, still for reduced motion', () => {
  const sections = read('components/landing/LandingSections.tsx')
  assert.match(sections, /ROTATING_WORDS = \[/)
  assert.match(sections, /flashcards[\s\S]{0,80}practice quizzes[\s\S]{0,80}summaries/)
  assert.match(sections, /aria-live="off"|sr-only/)
})

test('demo note tab shows the note turning into cards and hands off to the Flashcards tab', () => {
  const demo = read('components/landing/LiveDemo.tsx')
  assert.match(demo, /Review these 3 cards/)
  assert.match(demo, /onReview/)
})

test('a sliding wall of real feature previews sits under the hero, pausable and still for reduced motion', () => {
  const path = new URL('../components/landing/FeatureMarquee.tsx', import.meta.url)
  assert.ok(existsSync(path))
  const marquee = readFileSync(path, 'utf8')
  assert.match(marquee, /aria-hidden/)
  assert.match(marquee, /hover:\[animation-play-state:paused\]|animation-play-state/)
  const css = read('app/globals.css')
  assert.match(css, /@keyframes landing-marquee/)
  assert.match(css, /prefers-reduced-motion: reduce[\s\S]{0,200}landing-marquee|\.landing-marquee[\s\S]{0,300}prefers-reduced-motion/)
  assert.match(read('components/landing/LandingSections.tsx'), /<FeatureMarquee/)
})

test('How it works is an interactive walkthrough: clickable steps, one visual per step, still for reduced motion', () => {
  const path = new URL('../components/landing/HowItWorks.tsx', import.meta.url)
  assert.ok(existsSync(path))
  const how = readFileSync(path, 'utf8')
  assert.match(how, /id="how-it-works"/)
  assert.match(how, /aria-current=\{active === index \? 'step' : undefined\}/)
  assert.match(how, /useReducedMotion/)
  for (const visual of ['ImportVisual', 'CardsVisual', 'ReviewVisual']) assert.match(how, new RegExp(`function ${visual}`), visual)
  assert.match(read('components/landing/LandingSections.tsx'), /export \{ HowItWorks \} from '\.\/HowItWorks'|from '\.\/HowItWorks'/)
})

test('Features shows a live preview in every card, still for reduced motion', () => {
  const path = new URL('../components/landing/Features.tsx', import.meta.url)
  assert.ok(existsSync(path))
  const features = readFileSync(path, 'utf8')
  assert.match(features, /id="features"/)
  for (const preview of ['NotesPreview', 'FlipPreview', 'QuizPreview', 'SummaryPreview', 'MovePreview', 'ProgressPreview', 'ImportPreview']) {
    assert.match(features, new RegExp(`function ${preview}`), preview)
  }
  assert.match(features, /useReducedMotion|motion-reduce/)
  assert.match(features, /whileInView|useInView/)
  assert.match(read('components/landing/LandingSections.tsx'), /from '\.\/Features'/)
})

test('the control section shows each promise working, still for reduced motion', () => {
  const path = new URL('../components/landing/Control.tsx', import.meta.url)
  assert.ok(existsSync(path))
  const control = readFileSync(path, 'utf8')
  for (const visual of ['ConsentVisual', 'OfflineVisual', 'ExportVisual']) assert.match(control, new RegExp(`function ${visual}`), visual)
  assert.match(control, /Nothing is generated automatically/)
  assert.match(control, /useReducedMotion/)
  assert.match(read('components/landing/LandingSections.tsx'), /from '\.\/Control'/)
})

test('install section explains each platform and keeps the install button', () => {
  const path = new URL('../components/landing/Install.tsx', import.meta.url)
  assert.ok(existsSync(path))
  const install = readFileSync(path, 'utf8')
  assert.match(install, /role="tablist"/)
  for (const platform of ['Android', 'iPhone & iPad', 'Windows & Mac']) assert.match(install, new RegExp(platform), platform)
  assert.match(install, /Add to Home Screen/)
  assert.match(install, /Install the app/)
  assert.match(install, /OmnaveMark/)
  assert.match(read('components/landing/LandingSections.tsx'), /from '\.\/Install'/)
})

test('FAQ: accessible accordion with a support link, first answer open', () => {
  const path = new URL('../components/landing/Faq.tsx', import.meta.url)
  assert.ok(existsSync(path))
  const faq = readFileSync(path, 'utf8')
  assert.match(faq, /id="faq"/)
  assert.match(faq, /aria-expanded=\{/)
  assert.match(faq, /aria-controls=\{/)
  assert.match(faq, /role="region"/)
  assert.match(faq, /useState<number \| null>\(0\)/)
  assert.match(faq, /href="\/support"/)
  assert.match(faq, /Is my data private\?/)
  assert.match(read('components/landing/LandingSections.tsx'), /from '\.\/Faq'/)
})

test('closing band and footer: sign-up first, real link columns', () => {
  const path = new URL('../components/landing/Closing.tsx', import.meta.url)
  assert.ok(existsSync(path))
  const closing = readFileSync(path, 'utf8')
  assert.match(closing, /export function FinalCta/)
  assert.match(closing, /export function LandingFooter\(\{ onSignIn, onSignUp \}/)
  for (const link of ['#features', '#how-it-works', '#faq', '/support', '/privacy', '/terms']) assert.match(closing, new RegExp(link.replace(/[/#]/g, '\$&')), link)
  assert.match(closing, /aria-label="Footer"/)
  assert.match(read('app/page.tsx'), /<LandingFooter onSignIn=/)
})

test('landing nav: floating bar, section highlight, scroll progress and an accessible phone menu', () => {
  const path = new URL('../components/landing/Nav.tsx', import.meta.url)
  assert.ok(existsSync(path))
  const nav = readFileSync(path, 'utf8')
  assert.match(nav, /export function LandingNav/)
  assert.match(nav, /IntersectionObserver/)
  assert.match(nav, /aria-current=\{active === href \? 'location' : undefined\}/)
  assert.match(nav, /aria-expanded=\{menuOpen\}/)
  assert.match(nav, /Escape/)
  assert.match(nav, /#install-title|#install/)
  assert.match(nav, /role="progressbar"|scaleX/)
  assert.match(read('components/landing/LandingSections.tsx'), /from '\.\/Nav'/)
})
