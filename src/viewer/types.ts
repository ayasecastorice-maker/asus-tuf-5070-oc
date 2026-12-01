import { version } from '../../package.json'

export type Mode = 'hero' | 'explode' | 'studio' | 'thermal'
export type ViewAngle = 'perspective' | 'front' | 'back' | 'io' | 'side' | 'tail' | 'pcie'
export type InspectionAngle = ViewAngle
export type Finish = 'dark' | 'daylight' | 'wire'
export interface ProductViewProps {
  mode: Mode
  progress?: number
  angle?: ViewAngle
  preset?: Finish
  quality?: 'auto' | 'real' | 'lite'
  load?: number
  infrared?: boolean
  onReady?: () => void
}
export interface FrameAnchor {
  x: number
  y: number
  layer: number
}
export const layerLabels = ['压铸护罩', '轴流风扇', '鳍片与热管', 'GB205 核心', '整卡重组']
export const frameCounts = {hero: 30, explode: 51, turntable: 24}
export const filmAspect = 1.8
export const asset = (name: string) => import.meta.env.BASE_URL + 'media/' + name + '?v=' + version
export const digits = (i: number) => String(i).padStart(2, '0')
