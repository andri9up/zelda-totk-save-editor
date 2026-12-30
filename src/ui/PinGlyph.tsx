import type { PinIcon } from '../lib/save/pins'

/** Own drawings of the ten map pins, filled so they stay readable at small sizes. */
const SHAPES: Record<PinIcon, string> = {
  Sword: 'M19 3l2 2-9.500 9.500 1.500 1.500-1.500 1.500-2-2L6 19l1 1-1.500 1.500-3-3L4 17l1 1 3.500-3.500-2-2L8 11l1.500 1.500z',
  Pot: 'M7 9h10l1.500 4c0 4-2.500 7-6.500 7s-6.500-3-6.500-7zM8 5h8v2.500H8z',
  Human: 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.500 21c0-5 3-8 7.500-8s7.500 3 7.500 8z',
  Rhombus: 'M12 2.500 20 12l-8 9.500L4 12z',
  Heart: 'M12 20.500S3.500 15 3.500 9A4.700 4.700 0 0 1 12 6.300 4.700 4.700 0 0 1 20.500 9c0 6-8.500 11.500-8.500 11.500z',
  Star: 'M12 2.500l2.900 6.100 6.600.900-4.800 4.600 1.200 6.600L12 17.500l-5.900 3.200 1.200-6.600L2.500 9.500l6.600-.900z',
  TreasureBox: 'M3.500 10.500a8.500 5.500 0 0 1 17 0zM3.500 12h6v2.500h5V12h6v7h-17z',
  Skull: 'M12 3a8 8 0 0 0-8 8c0 2.500 1 4.500 3 5.500V20h10v-3.500c2-1 3-3 3-5.500a8 8 0 0 0-8-8zM8.800 13.200a1.700 1.700 0 1 1 0-3.400 1.700 1.700 0 0 1 0 3.400zm6.400 0a1.700 1.700 0 1 1 0-3.400 1.700 1.700 0 0 1 0 3.400z',
  Leaf: 'M4 20.500C3.500 10 9 3.500 20.500 3.500c0 11-5.500 16-13 15l3.500-5.500-5 5.300z',
  Ore: 'M8 4h8l5 6-9 11L3 10zM12 18l3.500-8h-7z',
}

export function PinGlyph({ icon, size = 22 }: { icon: PinIcon; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" fillRule="evenodd" aria-hidden="true">
      <path d={SHAPES[icon]} />
    </svg>
  )
}
export const pinShape = (icon: PinIcon) => SHAPES[icon]
