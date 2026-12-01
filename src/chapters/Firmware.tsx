import { useId, useState } from 'react'
import { Heading, media, official, review } from '../shared'
import '../styles/firmware.css'

const biosModes = {
  p: { name: 'Performance', text: '出厂拨杆位于 P 档。负载升高时，风扇曲线优先考虑散热。' },
  q: { name: 'Quiet', text: 'Q 档采用更温和的风扇曲线，侧重安静运行。' },
} as const

const clockPresets = {
  default: { name: 'Default', mhz: 2610 },
  oc: { name: 'OC Mode', mhz: 2640 },
} as const

export function Firmware() {
  const group = useId()
  const [bios, setBios] = useState<keyof typeof biosModes>('p')
  const [preset, setPreset] = useState<keyof typeof clockPresets>('default')
  const selectedBios = biosModes[bios]
  const selectedClock = clockPresets[preset]
  return <section className="section dark firmware" id="bios">
    <div className="wrap">
      <Heading code="DUAL BIOS / GPU TWEAK III" title="双 BIOS 与频率"
        desc="机身拨杆选择风扇曲线，GPU Tweak III 选择频率预设。在这里分别切换两项，查看对应组合。"/>
      <div className="firmware-layout">
        <figure className="firmware-figure">
          <div className="firmware-plate">
            <div className="firmware-viewport">
              <img src={media('bios-detail')} width="1100" height="620" loading="lazy"
                alt="显卡供电侧局部模型，P/Q 拨杆位于 16 针电源座旁"/>
              <span className="firmware-pin"><span>P / Q</span></span>
            </div>
          </div>
          <figcaption><span>供电侧 · 模型近摄</span><span>16 针电源座左侧，图示为出厂 P 档</span></figcaption>
        </figure>
        <div className="firmware-console">
          <fieldset className="firmware-hardware">
            <legend>硬件拨杆 <small>DUAL BIOS</small></legend>
            <div className="firmware-selector" data-position={bios}>
              <span className="firmware-track" aria-hidden="true"><i/></span>
              {(Object.keys(biosModes) as (keyof typeof biosModes)[]).map(key =>
                <label key={key}>
                  <input type="radio" name={group+'-bios'} checked={bios===key} onChange={()=>setBios(key)}/>
                  <span>{key.toUpperCase()} <b>{biosModes[key].name}</b></span>
                </label>)}
            </div>
            <p>{selectedBios.text}</p>
          </fieldset>
          <fieldset className="firmware-software">
            <legend>软件预设 <small>GPU TWEAK III</small></legend>
            <div className="firmware-presets">
              {(Object.keys(clockPresets) as (keyof typeof clockPresets)[]).map(key =>
                <label key={key}>
                  <input type="radio" name={group+'-clock'} checked={preset===key} onChange={()=>setPreset(key)}/>
                  <span>{clockPresets[key].name}</span>
                </label>)}
            </div>
          </fieldset>
          <output className="firmware-result" aria-live="polite" aria-atomic="true">
            <span><b>{selectedBios.name} / {selectedClock.name}</b>标称 Boost 频率</span>
            <strong>{selectedClock.mhz} <small>MHz</small></strong>
          </output>
        </div>
      </div>
      <div className="firmware-notes">
        <p>此处交互仅作演示。实际工作频率随负载、功耗与温度变化。</p>
        <div><a href={official+'techspec/'}>华硕官方规格 ↗</a><a href={review}>The FPS Review 实物评测 ↗</a></div>
      </div>
    </div>
  </section>
}
