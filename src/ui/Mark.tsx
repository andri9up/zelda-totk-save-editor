/** The app's mark: a sky island, the land and the Depths, cut through the middle. */
export function Mark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="6 14 52 48" aria-hidden="true">
      <path d="M14 18h22l-6 8h-5l-3 5-3-5h-3z" fill="var(--ink)" />
      <path d="M8 42 22 28l8 8 8-11 18 17z" fill="var(--brass)" />
      <path d="M8 47h48v3l-9 7-7-5-8 8-8-8-7 5-9-7z" fill="var(--gloom)" />
    </svg>
  )
}
