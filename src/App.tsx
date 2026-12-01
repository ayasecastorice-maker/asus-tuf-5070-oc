import { useEffect, useState } from 'react'
import { Hero, Studio, Explode, Atlas } from './chapters/Showcase'
import { Architecture, Connections, Cooling, Fit, Specs } from './chapters/Labs'
import { Firmware } from './chapters/Firmware'
import { Icon, Mark, official, review, useScrolling, useSettings, type Quality } from './shared'

const sections = [
  ['overview', '产品概览'],
  ['studio', '自由影棚'],
  ['explode', '逐层拆解'],
  ['atlas', '细节图鉴'],
  ['thermal', '散热实验室'],
  ['bios', '双 BIOS 与频率'],
  ['architecture', '芯片与显存'],
  ['io', '显示接口'],
  ['fit', '装机校核'],
  ['specs', '技术规格'],
]
const primary = ['overview', 'studio', 'explode', 'thermal', 'specs']
function Navigation() {
  const [open, setOpen] = useState(false),
    [active, setActive] = useState('overview')
  const quality = useSettings((s) => s.quality),
    setQuality = useSettings((s) => s.setQuality)
  useEffect(() => {
    const nodes = sections
      .map(([id]) => document.getElementById(id))
      .filter((x): x is HTMLElement => Boolean(x))
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id)
      },
      { rootMargin: '-15% 0px -55% 0px' },
    )
    nodes.forEach((n) => observer.observe(n))
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', esc)
    return () => {
      observer.disconnect()
      window.removeEventListener('keydown', esc)
    }
  }, [])
  const link = ([id, name]: string[]) => (
    <a
      key={id}
      href={'#' + id}
      aria-current={active === id ? 'location' : undefined}
      onClick={() => setOpen(false)}
    >
      {name}
    </a>
  )
  return (
    <header>
      <div className="wrap navbar">
        <a className="brand" href="#overview" aria-label="TUF Gaming 产品概览">
          <Mark />
          <span>TUF GAMING</span>
        </a>
        <nav className="nav-main" aria-label="章节导航">
          {sections.filter(([id]) => primary.includes(id)).map(link)}
        </nav>
        <div className="nav-right">
          <label className="quality">
            <Icon name="sliders" size={15} />
            <select
              aria-label="渲染画质"
              value={quality}
              onChange={(e) => setQuality(e.target.value as Quality)}
            >
              <option value="auto">自动画质</option>
              <option value="real">实时 3D</option>
              <option value="lite">Lite 画质</option>
            </select>
            <Icon name="chevron" size={12} />
          </label>
          <button
            className="iconbtn nav-toggle"
            aria-label={open ? '关闭章节目录' : '打开章节目录'}
            aria-expanded={open}
            aria-controls="nav-all"
            onClick={() => setOpen(!open)}
          >
            <Icon name={open ? 'close' : 'menu'} />
          </button>
        </div>
      </div>
      {open && (
        <nav id="nav-all" className="nav-all" aria-label="完整章节目录">
          {sections.map(link)}
        </nav>
      )}
    </header>
  )
}
export default function App() {
  useScrolling()
  return (
    <>
      <a className="skip" href="#main">
        跳到正文
      </a>
      <Navigation />
      <main id="main">
        <Hero />
        <Studio />
        <Explode />
        <Atlas />
        <Cooling />
        <Firmware />
        <Architecture />
        <Connections />
        <Fit />
        <Specs />
      </main>
      <footer>
        <div className="wrap footer">
          <a className="brand" href="#overview">
            <Mark />
            <span>TUF GAMING</span>
          </a>
          <div>
            <strong>GeForce RTX 5070 OC</strong>
            <p>独立交互展示 · 外观依据公开图片重建，内部结构用于原理演示。</p>
          </div>
          <nav aria-label="实物参考">
            <a href={official} target="_blank" rel="noreferrer">
              华硕产品资料 <Icon name="external" size={13} />
            </a>
            <a href={review} target="_blank" rel="noreferrer">
              样卡多角度实拍 <Icon name="external" size={13} />
            </a>
            <a href="https://ayasecastorice-maker.github.io/rtx5070-showcase/#studio">
              Founders Edition 影棚
            </a>
          </nav>
        </div>
      </footer>
    </>
  )
}
