/**
 * Small hand-drawn UI icon set (own artwork). 24px grid, 1.75 stroke, currentColor.
 * Item pictures are separate: see ItemIcon.tsx (Nintendo artwork in public/items).
 */
const PATHS = {
  folder: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  upload: 'M12 16V4m0 0-4 4m4-4 4 4M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2',
  download: 'M12 4v12m0 0-4-4m4 4 4-4M4 18v0a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2',
  copy: 'M9 9h10v10H9zM5 15V5h10',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  close: 'M6 6l12 12M18 6 6 18',
  back: 'M15 18l-6-6 6-6',
  undo: 'M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
  redo: 'M15 14l5-5-5-5M20 9H10a6 6 0 0 0 0 12h3',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  search: 'M11 18a7 7 0 1 1 0-14 7 7 0 0 1 0 14zm5-2 4 4',
  clock: 'M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18zm0-13v4l3 2',
  map: 'M9 4 3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14',
  pin: 'M12 21s-6-5.6-6-11a6 6 0 1 1 12 0c0 5.4-6 11-6 11zm0-8.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
  wheel: 'M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18zm0-5a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  rupee: 'M12 3l5 5v8l-5 5-5-5V8z',
  sword: 'M14.5 4H20v5.5L9 20.5 3.5 15zM5 13l6 6M3 21l3-3',
  bag: 'M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2',
  horse: 'M5 20.500V15C5 9.500 8 6.500 12 5.500L13 3l1.500 3c2 .7 3 2 3.700 4l1.800 4.200-1.800 2.300-2-.7c-1.700-1-3.700-.8-3.700.9 0 1.300 1 2.300 2 3.800zM14.500 9.800h.01',
  circle: 'M12 19.500a7.500 7.500 0 1 1 0-15 7.500 7.500 0 0 1 0 15z',
  fused: 'M9 4.500 15 10.500 9 16.500 3 10.500zM15 7.500 21 13.500 15 19.500 9 13.500z',
  rune: 'M6 3h12v18H6zM9 7h6M9 11h6M9 15h3',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  star: 'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8L3.5 9.7l5.9-.9z',
  leaf: 'M5 19c0-8 5-14 15-14 0 10-6 15-14 15M5 19l7-7',
  skull: 'M6 15a7 7 0 1 1 12 0v3H6zM9 18v3m3-3v3m3-3v3M9.5 12h.01M14.5 12h.01',
  chest: 'M4 10h16v9H4zM4 10a8 4 0 0 1 16 0M11 13h2v2h-2z',
  info: 'M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18zm0-10v6m0-9h.01',
  warn: 'M12 4 2.5 20h19zM12 10v4m0 3h.01',
  terminal: 'M4 5h16v14H4zM7 9l3 3-3 3M12 15h5',
  restore: 'M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4',
  external: 'M14 4h6v6M20 4l-9 9M18 14v5H5V6h5',
  eye: 'M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7zm9.5 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  tower: 'M9 21l1-12h4l1 12M8 9h8l-1-4H9zM12 5V3M7 21h10',
  scroll: 'M7 4h11v13a3 3 0 0 1-3 3H6a2 2 0 0 1-2-2v-1h11M7 4a2 2 0 0 0-2 2v11M10 8h5M10 12h5',
  flag: 'M5 21V4M5 4h11l-2 4 2 4H5',
  crown: 'M4 18h16M4 18 3 8l5 4 4-7 4 7 5-4-1 10',
  camera: 'M4 8h4l2-3h4l2 3h4v11H4zm8 8.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
  beast: 'M12 3l9 9-9 9-9-9zm0 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  target: 'M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18zm0-5a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm0-14v3m0 14v3M2 12h3m14 0h3',
  expand: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  slate: 'M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm5 5.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z',
  shrine: 'M12 3 5 8v8l7 5 7-5V8zM12 8.5v7M9 10.5v3M15 10.5v3',
  lightroot: 'M12 12v9M12 17c-3 0-5 1.5-6 4M12 17c3 0 5 1.5 6 4M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 8H3M21 8h-1.5',
  cave: 'M3 20 7 9l4-4 5 2 5 13zM9 20v-3a3 3 0 0 1 6 0v3',
  well: 'M5 13h14l-1 7H6zM7 13V6M17 13V6M4.5 7 12 3l7.5 4M12 6v5',
  chasm: 'M2 7h6l1.5 4L8 14l2 6M22 7h-6l-1.5 5 2 3-2.5 5M12 6v8m0 0-1.8-2M12 14l1.8-2',
  friends: 'M8 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM17 11a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM3 20c0-3.5 2-5.5 5-5.5s5 2 5 5.5M15.5 14.2c3-.6 5.5 1.3 5.5 4.8',
  gem: 'M7 4h10l4 6-9 11L3 10zM3 10h18M12 21 8.5 10 11 4M12 21l3.5-11L13 4',
  sage: 'M12 3v5M12 16v5M3 12h5M16 12h5M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM5.8 5.8l1.8 1.8M16.4 16.4l1.8 1.8M18.2 5.8l-1.8 1.8M7.6 16.4l-1.8 1.8',
  tear: 'M12 3c3.5 4.5 6 7.5 6 11a6 6 0 0 1-12 0c0-3.500 2.500-6.500 6-11zM9.500 14.500A2.500 2.500 0 0 0 12 17',
  schema: 'M4 4h16v16H4zM8 16V9l4-2 4 2v7zM8 12h8',
  sign: 'M5 5h14v8H5zM9 13l-3 8M15 13l3 8M8 9h8',
  battery: 'M4 8h14v8H4zM18 10.500h2.500v3H18M7.500 10.500v3M11 10.500v3M14.500 10.500v3',
  bow: 'M7 3c7 2 10 7 10 9s-3 7-10 9M7 3v18M4 12h16M17 9.500l3 2.500-3 2.500',
  shield: 'M12 3l7 2.500V11c0 5-3 8-7 10-4-2-7-5-7-10V5.500zM12 7v9',
  shirt: 'M8 4 3 7l2 4 2-1v10h10V10l2 1 2-4-5-3c-1 2-7 2-8 0z',
  arrow: 'M5 19 19 5M13 5h6v6M5 19l1-4M5 19l4-1',
  meal: 'M4 12h16a8 8 0 0 1-16 0zM8 8c0-2 1.500-2 1.500-4M13 8c0-2 1.500-2 1.500-4M8 20h8',
  gear: 'M12 15.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM12 3v3M12 18v3M4.200 7.500l2.600 1.500M17.200 15l2.600 1.500M4.200 16.500 6.800 15M17.200 9l2.600-1.500',
  key: 'M8 15a4.500 4.500 0 1 0 0-9 4.500 4.500 0 0 0 0 9zM12 12l8 8M16.500 16.500l2-2M8 10.500h.01',
  leaves: 'M5 19c0-8 5-14 15-14 0 10-6 15-14 15M5 19l7-7M9 15v-4M12 12h4',
  sky: 'M4 11h16l-3 4h-3l-2 4-2-4H7zM7 11c.500-3 2.500-4 5-4s4.500 1 5 4M17 4h3M4 5h3',
  surface: 'M2 19l6-10 4 6 3-4 7 8zM16.500 7a1.500 1.500 0 1 0 0-3 1.500 1.500 0 0 0 0 3z',
  depths: 'M2 5h20M4 5l2 5 2-5M10 5l2 8 2-8M16 5l2 4 2-4M3 20c3-3 6-3 9 0 3-3 6-3 9 0',
  link: 'M12 4l6.500 15L12 15.500 5.500 19z',
  route: 'M6 20a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM18 9a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM8.500 17.500H15a3.500 3.500 0 0 0 0-7H9a3.500 3.500 0 0 1 0-7h6.500',
  save: 'M4 4h12l4 4v12H4zM8 4v5h7V4M8 20v-6h8v6',
  filter: 'M4 5h16l-6 7.500V19l-4 1.500v-8z',
  wrench: 'M14.500 6.500a4 4 0 0 1 5-1L17 8l1 2 2.500-.500a4 4 0 0 1-5.500 3.500L8 20l-3.500-3.500L11.500 10a4 4 0 0 1 3-3.500z',
  chevron: 'M9 6l6 6-6 6',
} as const

export type IconName = keyof typeof PATHS

/** Raw path data, for places that need an SVG string (canvas map markers). */
export const iconPath = (name: IconName) => PATHS[name]

export function Icon({ name, size = 18, title }: { name: IconName; size?: number; title?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={title ? undefined : true}
      role={title ? 'img' : undefined}
    >
      {title && <title>{title}</title>}
      <path d={PATHS[name]} />
    </svg>
  )
}
