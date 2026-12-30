import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSession } from './state/session'
import { usePrefs } from './state/prefs'
import { OpenerProvider } from './state/opener'
import { Icon, type IconName } from './ui/Icon'
import { Mark } from './ui/Mark'
import { count } from './lib/save/completion'
import { formatRelative } from './lib/save/slot'
import { HomePage } from './pages/HomePage'
import { SavesPage } from './pages/SavesPage'
import { RestorePage } from './pages/RestorePage'
import { AboutPage } from './pages/AboutPage'
import { GuideModal } from './pages/GuideModal'
import { SaveFlow } from './pages/SaveFlow'
import './pages/pages.css'

const OverviewPage = lazy(() => import('./pages/OverviewPage').then((m) => ({ default: m.OverviewPage })))
const ChecklistPage = lazy(() => import('./pages/ChecklistPage').then((m) => ({ default: m.ChecklistPage })))
const MapPage = lazy(() => import('./pages/MapPage').then((m) => ({ default: m.MapPage })))
const LinkPage = lazy(() => import('./pages/LinkPage').then((m) => ({ default: m.LinkPage })))
const InventoryPage = lazy(() => import('./pages/InventoryPage').then((m) => ({ default: m.InventoryPage })))
const HorsesPage = lazy(() => import('./pages/HorsesPage').then((m) => ({ default: m.HorsesPage })))

const ROUTES = ['home', 'saves', 'overview', 'checklist', 'map', 'link', 'inventory', 'horses', 'restore', 'about'] as const
export type Route = (typeof ROUTES)[number]

/** Tabs of an open save, in Q/E order. */
const TABS: { id: Route; label: string; icon: IconName }[] = [
  { id: 'overview', label: 'Overview', icon: 'surface' },
  { id: 'checklist', label: 'Checklist', icon: 'list' },
  { id: 'map', label: 'Map', icon: 'map' },
  { id: 'link', label: 'Link', icon: 'heart' },
  { id: 'inventory', label: 'Inventory', icon: 'bag' },
  { id: 'horses', label: 'Horses', icon: 'horse' },
]
const TITLES: Record<Route, string> = { home: '', saves: 'Your saves', overview: 'Overview', checklist: 'Checklist', map: 'Map', link: 'Link', inventory: 'Inventory', horses: 'Horses', restore: 'Restore a backup', about: 'About' }
const inEditor = (r: Route) => TABS.some((t) => t.id === r)

export interface RouteState {
  route: Route
  params: URLSearchParams
}
function readRoute(): RouteState {
  const [path, query = ''] = window.location.hash.replace(/^#\/?/, '').split('?')
  return { route: ROUTES.find((r) => r === path) ?? 'home', params: new URLSearchParams(query) }
}

const LEAVE = 'You have changes in this save that are not saved yet. Leave without saving them?'

export function App() {
  const { slots, session, toasts, closeSlot, undo, redo } = useSession()
  const [prefs, setPrefs] = usePrefs()
  const [{ route, params }, setRoute] = useState<RouteState>(readRoute)
  const [guide, setGuide] = useState(false)
  const [saving, setSaving] = useState(false)
  const sessionRef = useRef(session)
  sessionRef.current = session
  const hashRef = useRef(window.location.hash)

  useEffect(() => {
    const onHash = () => {
      const next = readRoute()
      const s = sessionRef.current
      if (s && !inEditor(next.route)) {
        if (s.dirty && !window.confirm(LEAVE)) {
          window.history.replaceState(null, '', hashRef.current || '#/')
          return
        }
        sessionRef.current = null
        closeSlot()
      }
      hashRef.current = window.location.hash
      setRoute(next)
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [closeSlot])

  const go = useCallback((r: Route, query?: Record<string, string>) => {
    const q = query ? `?${new URLSearchParams(query)}` : ''
    window.location.hash = r === 'home' ? '/' : `/${r}${q}`
  }, [])

  // The map also works without a save; the other tabs need one.
  let view = route
  if (inEditor(view) && view !== 'map' && !session) view = slots.length ? 'saves' : 'home'
  if (view === 'saves' && !slots.length) view = 'home'

  useEffect(() => {
    document.title = TITLES[view] ? `${TITLES[view]} · TotK Save Editor` : 'TotK Save Editor'
  }, [view])

  const canSave = !!session && (session.dirty || session.needsReload)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!sessionRef.current || document.querySelector('[role="dialog"]')) return
      const typing = (e.target as HTMLElement).closest?.('input:not([type=checkbox]):not([type=range]), textarea, select')
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault()
        if (sessionRef.current.dirty) setSaving(true)
        return
      }
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return
      const key = e.key.toLowerCase()
      if (key === 'q' || key === 'e') {
        const i = TABS.findIndex((t) => t.id === readRoute().route)
        if (i !== -1) go(TABS[(i + (key === 'e' ? 1 : -1) + TABS.length) % TABS.length].id)
      }
      if (key === '/') {
        const search = document.querySelector<HTMLInputElement>('[data-search]')
        if (search) {
          e.preventDefault()
          search.focus()
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go])

  const onLoaded = useCallback(() => {
    setGuide(false)
    go('saves')
  }, [go])

  const mod = useMemo(() => (/Mac/.test(navigator.userAgent) ? '⌘' : 'Ctrl'), [])
  const tabbed = !!session && inEditor(view)

  return (
    <OpenerProvider onLoaded={onLoaded}>
      <div className={`app app-${view}${view === 'map' ? ' app-full' : ''}${tabbed ? ' has-tabs' : ''}`}>
        <header className="topbar">
          <button type="button" className="brand" onClick={() => go('home')} aria-label="TotK Save Editor, start page">
            <Mark />
            <span className="brand-name">TotK Save Editor</span>
          </button>
          {tabbed ? (
            <>
              <nav className="nav nav-main" aria-label="Editor">
                {TABS.map((t) => (
                  <button key={t.id} type="button" aria-current={view === t.id ? 'page' : undefined} onClick={() => go(t.id)}>
                    <Icon name={t.icon} /> {t.label}
                  </button>
                ))}
              </nav>
              <button type="button" className="save-chip" onClick={() => go('saves')} title="Choose another save">
                {session.slot.thumbUrl ? <img src={session.slot.thumbUrl} alt="" /> : <i className="no-pic" />}
                <span>
                  <b>{session.slot.caption?.location ?? 'Your save'}</b>
                  <span className="faint">{formatRelative(session.slot.when)}</span>
                </span>
              </button>
            </>
          ) : (
            <>
              <span className="spacer" />
              <nav className="nav nav-side" aria-label="Main">
                {slots.length > 0 && (
                  <button type="button" aria-label="Your saves" aria-current={view === 'saves' ? 'page' : undefined} onClick={() => go('saves')}>
                    <Icon name="list" /> <span className="nav-label">Your saves</span>
                  </button>
                )}
                <button type="button" aria-label="Map" aria-current={view === 'map' ? 'page' : undefined} onClick={() => go('map')}>
                  <Icon name="map" /> <span className="nav-label">Map</span>
                </button>
                <button type="button" aria-label="Restore a backup" aria-current={view === 'restore' ? 'page' : undefined} onClick={() => go('restore')}>
                  <Icon name="restore" /> <span className="nav-label">Restore a backup</span>
                </button>
                <button type="button" aria-label="About" aria-current={view === 'about' ? 'page' : undefined} onClick={() => go('about')}>
                  <Icon name="info" /> <span className="nav-label">About</span>
                </button>
              </nav>
            </>
          )}
        </header>

        <main className="main">
          <Suspense fallback={<p className="empty">Loading…</p>}>
            {view === 'home' && <HomePage prefs={prefs} onGuide={() => setGuide(true)} go={go} />}
            {view === 'saves' && <SavesPage onOpen={() => go('overview')} onGuide={() => setGuide(true)} />}
            {view === 'overview' && <OverviewPage go={go} />}
            {view === 'checklist' && <ChecklistPage go={go} params={params} />}
            {view === 'map' && <MapPage go={go} params={params} />}
            {view === 'link' && <LinkPage />}
            {view === 'inventory' && <InventoryPage go={go} />}
            {view === 'horses' && <HorsesPage />}
            {view === 'restore' && <RestorePage prefs={prefs} />}
            {view === 'about' && <AboutPage />}
          </Suspense>
        </main>

        {tabbed && (
          <div className="commandbar" role="toolbar" aria-label="Save actions">
            <div className="hints" aria-hidden="true">
              <span>
                <kbd className="kbd">Q</kbd>
                <kbd className="kbd">E</kbd> Switch tab
              </span>
              {view === 'map' && (
                <span>
                  <kbd className="kbd">1</kbd>
                  <kbd className="kbd">2</kbd>
                  <kbd className="kbd">3</kbd> Layer
                </span>
              )}
              {(view === 'map' || view === 'checklist') && (
                <span>
                  <kbd className="kbd">/</kbd> Search
                </span>
              )}
            </div>
            <button type="button" className="btn btn-ghost btn-s" disabled={!session.history.length} onClick={undo} title={`${mod} Z`}>
              <Icon name="undo" size={16} /> Undo
            </button>
            <button type="button" className="btn btn-ghost btn-s" disabled={!session.future.length} onClick={redo} title={`${mod} Shift Z`}>
              <Icon name="redo" size={16} /> Redo
            </button>
            <span className="state" aria-live="polite">
              {session.dirty ? count(session.changes.length, 'unsaved change') : session.savedOnce ? 'All changes saved' : 'No changes yet'}
            </span>
            <button type="button" className="btn btn-primary" disabled={!canSave} onClick={() => setSaving(true)}>
              <Icon name="save" /> Save changes <span className="key">{mod === '⌘' ? '⌘S' : 'Ctrl S'}</span>
            </button>
          </div>
        )}

        {!tabbed && view !== 'map' && (
          <footer className="footer">
            <span>Your save files stay on this computer. Nothing is uploaded.</span>
            <span>Unofficial fan tool, not affiliated with Nintendo. The Legend of Zelda is a trademark of Nintendo.</span>
          </footer>
        )}

        {guide && <GuideModal prefs={prefs} onClose={() => setGuide(false)} onChoose={(platform, os) => setPrefs({ platform, os, guideSeen: true })} />}
        {saving && session && <SaveFlow prefs={prefs} setPrefs={setPrefs} onClose={() => setSaving(false)} />}

        <div className="toasts" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className={`toast${t.kind === 'error' ? ' toast-error' : ''}`} role={t.kind === 'error' ? 'alert' : 'status'}>
              {t.text}
            </div>
          ))}
        </div>
      </div>
    </OpenerProvider>
  )
}
