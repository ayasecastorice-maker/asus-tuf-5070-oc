import { useState } from 'react'
import { ProductView } from '../viewer/ProductView'
import { Heading, Icon, media, official, useSettings } from '../shared'

export function Cooling() {
  const [temp, setTemp] = useState(64),
    [spinning, setSpin] = useState(true),
    [infrared, setIR] = useState(false)
  const quality = useSettings((s) => s.quality)
  function change(t: number) {
    setTemp(t)
    if (t < 50) setSpin(false)
    if (t > 55) setSpin(true)
  }
  return (
    <section className="section cooling dark" id="thermal">
      <div className="wrap">
        <Heading
          code="THERMAL LAB"
          title="散热实验室"
          desc="改变模拟温度，观察三枚风扇的启停。两个外扇同向，中央扇反向。"
        />
        <div className="lab-grid">
          <div className="lab-view">
            <div className="stage-caption">{infrared ? '红外示意' : '金属视图'}</div>
            <ProductView
              mode="thermal"
              quality={quality}
              load={spinning ? Math.max(18, Math.min(100, (temp - 42) * 2.2)) : 0}
              infrared={infrared}
            />
          </div>
          <div className="lab-controls">
            <div className="eyebrow">
              <i />
              0dB CONTROL
            </div>
            <h3>风扇启停温区</h3>
            <div className="temp-display">
              <strong>
                {temp}
                <small>°C</small>
              </strong>
              <span>{spinning ? '风扇运转' : '风扇停转'}</span>
            </div>
            <label htmlFor="temperature">模拟 GPU 温度</label>
            <input
              id="temperature"
              type="range"
              min="35"
              max="85"
              value={temp}
              onChange={(e) => change(+e.target.value)}
            />
            <div className="range-ends">
              <span>35 °C</span>
              <span>85 °C</span>
            </div>
            <p>低于 50 °C 时停转，高于 55 °C 时重启。在两个阈值之间保留此前状态，避免频繁启停。</p>
            <div className="inline-options lab-mode">
              <button aria-pressed={!infrared} onClick={() => setIR(false)}>
                真实金属
              </button>
              <button aria-pressed={infrared} onClick={() => setIR(true)}>
                红外示意
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

const ports = ['DP 1', 'DP 2', 'DP 3', 'HDMI 1', 'HDMI 2']
export function Connections() {
  const [used, setUsed] = useState<string[]>(['DP 1']),
    [message, setMessage] = useState('')
  function toggle(name: string) {
    if (used.includes(name)) {
      setUsed(used.filter((x) => x !== name))
      setMessage('')
      return
    }
    if (used.length === 4) {
      setMessage('已选满四台显示器。先断开一个输出，再选择这个接口。')
      return
    }
    setUsed([...used, name])
    setMessage('')
  }
  return (
    <section id="io" className="section light">
      <div className="wrap">
        <Heading
          code="DISPLAY INTERFACE"
          title="接口与多屏"
          desc="挡板上有五个物理输出，最多同时驱动四台显示器。选择端口，试配你的显示器组合。"
        />
        <div className="io-layout">
          <div className="io-photo">
            <img src={media('io')} alt="TUF 5070 OC 挡板的 DisplayPort 与 HDMI 开口" loading="lazy" />
          </div>
          <div className="io-config">
            <div className="io-counter">
              <span>已连接显示器</span>
              <strong>
                {used.length}
                <small> / 4</small>
              </strong>
            </div>
            <div className="port-buttons">
              {ports.map((s, i) => (
                <button key={s} aria-pressed={used.includes(s)} onClick={() => toggle(s)}>
                  <i className={i < 3 ? 'port dp' : 'port hdmi'} />
                  <span>{s}</span>
                </button>
              ))}
            </div>
            <p aria-live="polite">{message || '3 × DisplayPort 2.1b　·　2 × HDMI 2.1b'}</p>
          </div>
        </div>
      </div>
    </section>
  )
}

const units = [
  {
    short: 'CUDA',
    title: '并行着色',
    value: '6,144',
    unit: 'CUDA 核心',
    body: '着色器执行光栅化渲染中的计算任务。材质、光照和后处理都可以利用并行计算。',
  },
  {
    short: 'Tensor',
    title: 'AI 运算',
    value: '5',
    unit: '代 Tensor Core',
    body: '第五代 Tensor Core 加速矩阵运算，为 DLSS 等神经渲染技术提供计算单元。',
  },
  {
    short: 'RT',
    title: '光线追踪',
    value: '4',
    unit: '代 RT Core',
    body: '第四代 RT Core 加速光线与场景几何的相交测试，用于反射、阴影与间接照明。',
  },
  {
    short: 'GDDR7',
    title: '显存通路',
    value: '672',
    unit: 'GB/s 理论带宽',
    body: '28 Gbps 的显存速率乘以 192-bit 位宽，再除以 8，可得 672 GB/s 理论带宽。',
  },
] as const
export function Architecture() {
  const [selected, select] = useState(0),
    u = units[selected]
  return (
    <section id="architecture" className="section chip-section dark">
      <div className="wrap">
        <Heading code="BLACKWELL ARCHITECTURE" title="芯片与显存" />
        <div className="chip-layout">
          <div className="chip-board" role="group" aria-label="选择芯片功能模块">
            <div className="chip-die">
              <div className="die-title">BLACKWELL</div>
              <div className="die-blocks">
                {units.map((m, i) => (
                  <button key={m.short} onClick={() => select(i)} aria-pressed={selected === i}>
                    <span className={'die-cells cells-' + i} />
                    {m.short}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="chip-info" aria-live="polite">
            <div className="eyebrow">
              <i />
              {u.short}
            </div>
            <h3>{u.title}</h3>
            <div className="big-reading">
              {u.value}
              <small>{u.unit}</small>
            </div>
            <p>{u.body}</p>
            <small className="muted">功能分区示意</small>
          </div>
        </div>
      </div>
    </section>
  )
}

const dims = [
  { name: '长度净空', size: 329 },
  { name: '高度净空', size: 140 },
  { name: '厚度净空', size: 62.5 },
]
export function Fit() {
  const [space, setSpace] = useState(['350', '155', '70'])
  const values = space.map(Number)
  const valid = space.every((x, i) => x.trim() !== '' && Number.isFinite(values[i]) && values[i] > 0)
  const gaps = values.map((n, i) => +(n - dims[i].size).toFixed(1))
  const limiting = gaps.indexOf(Math.min(...gaps))
  const fit = valid && gaps[limiting] >= 0
  return (
    <section id="fit" className="section paper fit">
      <div className="wrap">
        <Heading
          code="CHASSIS CLEARANCE"
          title="装机尺寸校核"
          desc="输入机箱可用净空，与整卡外形尺寸逐项比较。供电线弯折和支架位置需另留空间。"
        />
        <div className="fit-layout">
          <figure className="fit-plate">
            <img src={media('side')} loading="lazy" alt="供电侧轮廓，用于对照整卡长度" />
            <figcaption>
              <i />
              329 mm
              <i />
            </figcaption>
          </figure>
          <div className="fit-form">
            <div className="dimension-inputs">
              {dims.map((d, i) => (
                <label key={d.name}>
                  {d.name}
                  <span>
                    <input
                      aria-label={d.name + '（毫米）'}
                      type="number"
                      min=".1"
                      step=".1"
                      value={space[i]}
                      onChange={(e) => setSpace(space.map((x, j) => (j === i ? e.target.value : x)))}
                    />
                    <small>mm</small>
                  </span>
                </label>
              ))}
            </div>
            <div className={'fit-result ' + (valid && !fit ? 'short' : '')} aria-live="polite">
              <Icon name={fit ? 'check' : 'ruler'} />
              <div>
                <strong>
                  {!valid
                    ? '填写三项有效净空'
                    : fit
                      ? '三项外形净空均满足'
                      : dims[limiting].name + '不足'}
                </strong>
                <p>
                  {valid
                    ? dims
                        .map(
                          (d, i) =>
                            d.name.slice(0, 2) + ' ' + (gaps[i] > 0 ? '+' : '') + gaps[i] + ' mm',
                        )
                        .join('　')
                    : '以毫米为单位，可输入小数。'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

const specs = [
  ['核心与显存', '图形处理器', 'NVIDIA GeForce RTX 5070'],
  ['核心与显存', '默认 Boost 频率', '2610 MHz'],
  ['核心与显存', 'OC 模式频率', '2640 MHz'],
  ['核心与显存', 'CUDA 核心', '6144'],
  ['核心与显存', '显存容量 / 类型', '12 GB GDDR7'],
  ['核心与显存', '显存速率 / 位宽', '28 Gbps / 192-bit'],
  ['显示输出', 'DisplayPort', '3 × DisplayPort 2.1b'],
  ['显示输出', 'HDMI', '2 × HDMI 2.1b'],
  ['显示输出', '最多同时显示', '4 台显示器'],
  ['显示输出', '最高数字分辨率', '7680 × 4320'],
  ['装机规格', '产品型号', 'TUF-RTX5070-O12G-GAMING'],
  ['装机规格', '长 × 高 × 厚', '329 × 140 × 62.5 mm'],
  ['装机规格', '占用槽位', '3.125 槽'],
  ['装机规格', '总线接口', 'PCI Express 5.0'],
  ['装机规格', '电源接口', '1 × 16-pin'],
  ['装机规格', '建议系统电源', '750 W'],
  ['装机规格', '灯效', 'Aura Sync ARGB'],
]
export function Specs() {
  const [tab, setTab] = useState('全部'),
    [q, setQ] = useState('')
  const rows = specs.filter(
    (row) =>
      (tab === '全部' || row[0] === tab) && row.join(' ').toLowerCase().includes(q.trim().toLowerCase()),
  )
  return (
    <section id="specs" className="section specs dark">
      <div className="wrap">
        <Heading
          code="TECHNICAL SPECIFICATIONS"
          title="技术规格"
          desc="参数对应 TUF-RTX5070-O12G-GAMING，默认 Boost 与 OC 模式分别列示。"
        />
        <div className="spec-controls">
          <div className="inline-options">
            {['全部', '核心与显存', '显示输出', '装机规格'].map((t) => (
              <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>
                {t}
              </button>
            ))}
          </div>
          <label className="search">
            <Icon name="search" />
            <input
              aria-label="搜索规格"
              placeholder="搜索规格"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </label>
        </div>
        <dl className="spec-table">
          {rows.map(([, label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        {rows.length === 0 && (
          <p role="status">
            没有匹配的规格。
            <button
              className="textbtn"
              onClick={() => {
                setQ('')
                setTab('全部')
              }}
            >
              清除筛选
            </button>
          </p>
        )}
        <a className="source-link" href={official + 'techspec/'} target="_blank" rel="noreferrer">
          华硕官方完整规格 <Icon name="external" size={15} />
        </a>
      </div>
    </section>
  )
}
