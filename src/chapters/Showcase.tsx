import { useEffect, useRef, useState } from 'react'
import { ProductView } from '../viewer/ProductView'
import { goToPhase, Heading, Icon, media, useSettings, useTimeline } from '../shared'

export function Hero() {
  const [p, setP] = useState(0)
  useTimeline('overview', setP)
  const quality = useSettings((s) => s.quality)
  return (
    <section id="overview" className="hero">
      <div className="hero-floor" aria-hidden="true" />
      <div className="hero-rules" aria-hidden="true" />
      <div className="wrap hero-main">
        <div className="hero-copy">
          <div className="eyebrow">
            <i />
            ASUS TUF GAMING
          </div>
          <h1>
            <span>GEFORCE RTX</span>
            <strong>
              5070<em>OC</em>
            </strong>
          </h1>
          <p>
            三枚轴流风扇，一体压铸金属护罩。
            <br />
            在三维影棚中，逐层探索这张 Blackwell 显卡。
          </p>
          <div className="hero-actions">
            <a className="btn accent" href="#studio">
              <Icon name="cube" />
              进入 3D 影棚
            </a>
            <a className="btn ghost" href="#explode">
              <Icon name="layers" />
              逐层拆解
            </a>
          </div>
        </div>
        <figure className="hero-figure">
          <div className="hero-halo" />
          <div className="figure-cross tl" />
          <div className="figure-cross br" />
          <div className="hero-model">
            <ProductView mode="hero" progress={p} quality={quality} />
          </div>
          <figcaption>
            <span className="tagline-rule" />
            TUF-RTX5070-O12G-GAMING
          </figcaption>
        </figure>
      </div>
      <div className="wrap hero-stats">
        {[
          ['12', 'GB', 'GDDR7 显存'],
          ['2640', 'MHz', 'OC 模式频率'],
          ['3.125', '槽', '散热器厚度'],
          ['329', 'mm', '整卡长度'],
        ].map(([n, u, t]) => (
          <div key={t}>
            <span>{t}</span>
            <strong>
              {n}
              <small>{u}</small>
            </strong>
          </div>
        ))}
      </div>
    </section>
  )
}

const views = [
  ['perspective', '斜视'],
  ['front', '风扇面'],
  ['back', '背板'],
  ['side', '供电侧'],
  ['pcie', '金手指侧'],
  ['io', '接口端'],
  ['tail', '尾端'],
] as const
const finishes = [
  ['dark', '石墨影棚'],
  ['daylight', '日光'],
  ['wire', '线框'],
] as const
export function Studio() {
  const [angle, setAngle] = useState<(typeof views)[number][0]>('perspective')
  const [preset, setPreset] = useState<(typeof finishes)[number][0]>('dark')
  const [epoch, setEpoch] = useState(0),
    [wide, setWide] = useState(false)
  const quality = useSettings((s) => s.quality)
  const frame = useRef<HTMLDivElement>(null),
    trigger = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!wide) return
    const original = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const controls = frame.current?.querySelectorAll<HTMLButtonElement>('button')
    controls?.[0]?.focus()
    function key(event: KeyboardEvent) {
      if (event.key === 'Escape') setWide(false)
      if (event.key === 'Tab' && controls?.length) {
        const first = controls[0],
          last = controls[controls.length - 1]
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first.focus()
        }
      }
    }
    window.addEventListener('keydown', key)
    return () => {
      document.body.style.overflow = original
      window.removeEventListener('keydown', key)
      trigger.current?.focus({ preventScroll: true })
    }
  }, [wide])
  return (
    <section id="studio" className="studio section dark">
      <div className="wrap">
        <Heading
          code="PRODUCT STUDIO"
          title="自由影棚"
          desc="转到背面看贯穿开孔，或沿顶边靠近鳍片。拖动旋转，滚轮或双指缩放。"
        />
        <div
          ref={frame}
          className={'studio-frame ' + (wide ? 'wide' : '')}
          role={wide ? 'dialog' : undefined}
          aria-modal={wide || undefined}
          aria-label="自由影棚"
        >
          <div className="stage-bar">
            <span className="view-tag">
              <i />
              TUF GAMING <b>/</b> RTX 5070 OC
            </span>
            <button
              ref={trigger}
              className="iconbtn"
              aria-label={wide ? '退出沉浸视图' : '展开影棚'}
              onClick={() => setWide(!wide)}
            >
              <Icon name={wide ? 'close' : 'expand'} />
            </button>
          </div>
          <div className={'studio-view tone-' + preset} data-view-control>
            <div className="studio-grid" />
            <ProductView key={epoch} mode="studio" angle={angle} preset={preset} quality={quality} />
          </div>
          <div className="studio-controls">
            <div className="inline-options" aria-label="标准视角">
              {views.map(([k, n]) => (
                <button
                  key={k}
                  aria-pressed={angle === k}
                  onClick={() => {
                    if (angle === k) setEpoch(epoch + 1)
                    setAngle(k)
                  }}
                >
                  {n}
                </button>
              ))}
            </div>
            <div className="finishes" aria-label="影棚材质预设">
              {finishes.map(([k, n]) => (
                <button key={k} aria-pressed={preset === k} onClick={() => setPreset(k)}>
                  <i className={'swatch ' + k} />
                  {n}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

const steps = [
  [
    'DIECAST SHROUD',
    '压铸金属护罩',
    '三处圆形进风口嵌入棱角分明的护罩。外沿的折面、螺钉沉孔与金属饰片在这一层分开。',
  ],
  [
    'AXIAL-TECH',
    '三轴流风扇',
    '外侧两枚风扇同向旋转，中央扇反向。观察叶根的扭转，以及把叶尖连成一圈的环形边框。',
  ],
  [
    'HEATSINK',
    '鳍片与热管',
    '热量从 GPU 接触面传到冷板和热管，再进入两段散热鳍片。尾段与背板开孔相对，给气流留出出口。',
  ],
  [
    'BLACKWELL',
    'PCB 与核心',
    '护罩与散热器移开后，GPU 封装、周围的 GDDR7 和 PCIe 金手指可以在同一视角观察。',
  ],
  ['REASSEMBLY', '整卡重组', '背板、PCB、散热器、风扇与护罩归位，再次组成厚度为 62.5 mm 的整卡。'],
] as const
export function Explode() {
  const [p, setP] = useState(0)
  useTimeline('explode', setP)
  const index = Math.min(4, Math.floor(p * 5)),
    current = steps[index],
    quality = useSettings((s) => s.quality)
  return (
    <section id="explode" className="explode-track">
      <div className="explode-stick">
        <div className="wrap explode-layout">
          <div className="exp-head">
            <div className="eyebrow">
              <i />
              EXPLODED VIEW
            </div>
            <h2>逐层拆解</h2>
          </div>
          <div className="exp-copy">
            <span className="mono">
              0{index + 1} / 05 <b>—</b> {current[0]}
            </span>
            <h3>{current[1]}</h3>
            <p>{current[2]}</p>
          </div>
          <div className="exp-view">
            <ProductView mode="explode" progress={p} quality={quality} />
          </div>
          <div className="exp-steps" aria-label="拆解阶段">
            {['护罩', '风扇', '散热器', 'PCB 与核心', '重组'].map((s, i) => (
              <button
                key={s}
                onClick={() => goToPhase([0.09, 0.29, 0.5, 0.71, 0.995][i])}
                aria-pressed={index === i}
              >
                <small>0{i + 1}</small>
                {s}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

const plates = [
  {
    image: 'fan-detail',
    name: '扇叶与护罩',
    code: 'AXIAL-TECH',
    head: '叶尖的那一圈',
    text: '扇叶末端与环形边框相连。观察轮毂附近较厚的叶根，再沿曲面向外看，可以看到叶片截面逐渐变化。',
  },
  {
    image: 'back-detail',
    name: '背板开孔',
    code: 'VENTED BACKPLATE',
    head: '从背面看穿散热器',
    text: '金属背板在卡尾留出大面积开口。透过孔洞能看到鳍片的间距与走向，也能分辨背板与散热器之间的距离。',
  },
  {
    image: 'side',
    name: '供电侧',
    code: 'POWER EDGE',
    head: '沿着 329 mm 的长边',
    text: '从侧面可以看到护罩、鳍片和背板夹在一起的层次，16 针供电口位于卡的上边缘。',
  },
  {
    image: 'io-detail',
    name: '接口挡板',
    code: 'DISPLAY I/O',
    head: '沿插座边缘看进去',
    text: '斜看挡板下部，可以比较 DisplayPort 的单侧斜角与两个 HDMI 的对称开口。金属壳、绝缘舌片和触点分处不同深度。',
  },
  {
    image: 'core-detail',
    name: '核心背面',
    code: 'GPU RETENTION',
    head: '穿过压框看电路板',
    text: '四臂压框围着 GPU 背面。中间窗口露出分区排列的陶瓷电容，电容两端的镀层在日光下呈窄条反光。',
  },
] as const
export function Atlas() {
  const [i, choose] = useState(0),
    item = plates[i]
  return (
    <section id="atlas" className="section paper">
      <div className="wrap">
        <Heading
          code="DETAIL ATLAS"
          title="细节图鉴"
          desc="从同一个三维模型取景，近看扇叶、背板、供电和显示接口。"
        />
        <div className="atlas-layout">
          <figure className="plate">
            <img src={media(item.image)} alt={item.name + '的模型观察图'} loading="lazy" />
            <figcaption>{item.code}</figcaption>
          </figure>
          <div className="atlas-copy">
            <div className="list-choices" aria-label="选择细节">
              {plates.map((s, n) => (
                <button key={s.code} aria-pressed={i === n} onClick={() => choose(n)}>
                  {s.name}
                  <span>{i === n ? '●' : '○'}</span>
                </button>
              ))}
            </div>
            <h3>{item.head}</h3>
            <p>{item.text}</p>
          </div>
        </div>
      </div>
    </section>
  )
}
