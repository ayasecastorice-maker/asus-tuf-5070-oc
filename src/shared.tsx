import { create } from 'zustand'
import { useEffect, useRef } from 'react'
import Lenis from 'lenis'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { frameCounts } from './viewer/types'

export const official =
  'https://www.asus.com/motherboards-components/graphics-cards/tuf-gaming/tuf-rtx5070-o12g-gaming/'
export const review =
  'https://www.thefpsreview.com/2025/04/01/asus-tuf-gaming-geforce-rtx-5070-oc-edition-video-card-review/'
export const media = (name: string) => import.meta.env.BASE_URL + 'media/' + name + '.webp'
export type Quality = 'auto' | 'real' | 'lite'
interface Settings {
  quality: Quality
  setQuality: (q: Quality) => void
}
function initialQuality(): Quality {
  try {
    const value = localStorage.getItem('tuf.quality')
    if (value === 'lite' || value === 'real') return value
  } catch {
    /* Storage is optional. */
  }
  return 'auto'
}
export const useSettings = create<Settings>((set) => ({
  quality: initialQuality(),
  setQuality: (quality) => {
    try {
      localStorage.setItem('tuf.quality', quality)
    } catch {
      /* Keep the in-memory preference. */
    }
    set({ quality })
  },
}))

gsap.registerPlugin(ScrollTrigger)
export const headerHeight = () => document.querySelector('header')?.getBoundingClientRect().height ?? 64
export function goToPhase(progress: number) {
  const el = document.getElementById('explode')
  if (!el) return
  const top = el.getBoundingClientRect().top + scrollY - headerHeight()
  window.scrollTo({
    top: top + (el.offsetHeight - innerHeight + headerHeight()) * progress,
    behavior: 'instant',
  })
}
export function useTimeline(id: string, update: (p: number) => void) {
  const latest = useRef(update)
  latest.current = update
  useEffect(() => {
    const el = document.getElementById(id)
    if (!el) return
    const frames = id === 'overview' ? frameCounts.hero : id === 'explode' ? frameCounts.explode : 0
    let sent = -1
    function publish({ progress }: { progress: number }) {
      const p = frames && document.documentElement.dataset.lite === 'true'
        ? Math.round(progress * (frames - 1)) / (frames - 1)
        : progress
      if (p === sent) return
      sent = p
      latest.current(p)
    }
    const trigger = ScrollTrigger.create({
      trigger: el,
      start: () => 'top top+=' + headerHeight(),
      end: () =>
        '+=' +
        Math.max(1, id === 'explode' ? el.offsetHeight - innerHeight + headerHeight() : el.offsetHeight),
      onUpdate: publish,
      onRefresh: publish,
    })
    return () => trigger.kill()
  }, [id])
}
export function useScrolling() {
  useEffect(() => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let engine: Lenis | undefined
    const tick = (time: number) => engine?.raf(time * 1000)
    function configure() {
      engine?.destroy()
      engine = undefined
      if (!reduced.matches) {
        engine = new Lenis({
          duration: 0.78,
          anchors: false,
          prevent: (el) => el.hasAttribute('data-view-control'),
        })
        engine.on('scroll', ScrollTrigger.update)
      }
    }
    configure()
    reduced.addEventListener('change', configure)
    gsap.ticker.add(tick)
    const frame = requestAnimationFrame(() => {
      ScrollTrigger.refresh()
      const section = document.getElementById(location.hash.slice(1))
      if (section) section.scrollIntoView({ behavior: 'instant' })
    })
    return () => {
      cancelAnimationFrame(frame)
      gsap.ticker.remove(tick)
      reduced.removeEventListener('change', configure)
      engine?.destroy()
    }
  }, [])
}

export function Mark() {
  return (
    <svg viewBox="0 10 100 82" fill="currentColor" aria-hidden="true">
      <path d="m4 18 20 13v34L4 52zm24 15 19 12v38L28 71zm23 12 19-12v38L51 83zm23-14 21-14v14L74 45zm0 18 21-14v16L74 65z" />
    </svg>
  )
}
const paths = {
  cube: 'M12 2 21 7v10l-9 5-9-5V7z M3 7l9 5 9-5 M12 12v10',
  layers: 'M2 8l10-5 10 5-10 5z M3 12l9 5 9-5 M3 16l9 5 9-5',
  rotate: 'M3 11a9 9 0 1 1 2 7 M3 4v7h7',
  expand: 'M4 10V4h6 M14 4h6v6 M20 14v6h-6 M10 20H4v-6',
  sliders: 'M3 7h6m4 0h8M3 17h11m4 0h3 M10 4v6m5 4v6',
  chevron: 'M6 9l6 6 6-6',
  menu: 'M3 6h18M3 12h18M3 18h18',
  close: 'M5 5l14 14M19 5 5 19',
  external: 'M13 4h7v7m0-7L10 14m1-9H5v14h14v-6',
  sun: 'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2 M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  search: 'M15 15l5 5 M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0',
  check: 'M4 12l5 5L20 6',
  motion: 'M3 16l6-8 5 5 7-10',
  ruler: 'M3 18 18 3l4 4L7 22z M8 13l3 3m0-7 3 3m0-6 3 3',
} as const
export function Icon({ name, size = 18 }: { name: keyof typeof paths; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.55"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  )
}
export function Heading({ code, title, desc }: { code: string; title: string; desc?: string }) {
  return (
    <div className="section-heading">
      <div>
        <div className="eyebrow">
          <i />
          {code}
        </div>
        <h2>{title}</h2>
      </div>
      {desc && <p>{desc}</p>}
    </div>
  )
}
