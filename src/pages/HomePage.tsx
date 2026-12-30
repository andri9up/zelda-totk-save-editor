import { useSession } from '../state/session'
import { useOpener } from '../state/opener'
import type { Prefs } from '../state/prefs'
import type { Route } from '../App'
import { detectOs, platformById } from '../lib/platforms'
import { Strata } from '../strata/Strata'
import { CopyButton } from '../ui/controls'
import { Icon } from '../ui/Icon'

export function HomePage({ prefs, onGuide, go }: { prefs: Prefs; onGuide: () => void; go: (r: Route, q?: Record<string, string>) => void }) {
  const { loading } = useSession()
  const { openFolder, openFile, openDirect } = useOpener()
  const platform = platformById(prefs.platform)
  const variant = platform?.variants.find((v) => v.os === prefs.os) ?? platform?.variants.find((v) => v.os === detectOs()) ?? platform?.variants[0]

  return (
    <>
      <section className="title-screen">
        <div className="title-copy">
          <h1>Finish Hyrule, from the sky to the Depths</h1>
          <div className="stack">
            <p>
              Open your Tears of the Kingdom save to see every shrine, Korok, cave and quest you still miss, pin them on your in-game map, and edit hearts, gear and
              materials.
            </p>
            <div className="row">
              <button type="button" className="btn btn-primary btn-big" disabled={loading} onClick={platform ? openFolder : onGuide}>
                <Icon name="folder" size={20} /> {loading ? 'Reading your saves…' : 'Open save folder'}
              </button>
              <button type="button" className="btn btn-big" onClick={() => go('map')}>
                <Icon name="map" size={20} /> Just the map
              </button>
            </div>
          </div>
        </div>
        <Strata
          className="title-strata"
          done={null}
          onPick={(t) => go('map', { focus: t.id })}
          label="Cross-section of Hyrule from west to east. Each light is a shrine, Korok, cave or other place, drawn at its real height in the sky, on the surface or in the Depths."
        />
      </section>

      <section className="page home-more">
        <div className="stack">
          <h2>{platform ? `Your save folder on ${platform.name}` : 'Where your save is'}</h2>
          {variant ? (
            <>
              <div className="path">
                <code>{variant.pickPath}</code>
                <CopyButton text={variant.pickPath} small />
              </div>
              <p className="soft">
                Copy this path, press “Open save folder”, then {variant.os === 'macOS' ? 'press ⌘ ⇧ G in the window that opens and paste it.' : 'paste it in the window that opens.'}{' '}
                <button type="button" className="linkish" onClick={onGuide}>
                  Show all steps, or change where I play
                </button>
              </p>
            </>
          ) : (
            <p className="soft">
              It depends on how you play.{' '}
              <button type="button" className="linkish" onClick={onGuide}>
                Pick your port, emulator or Switch
              </button>{' '}
              and you get the exact folder to paste.
            </p>
          )}
          <p className="soft">
            You can also drop the folder anywhere on this page, or{' '}
            <button type="button" className="linkish" onClick={openFile}>
              open a single progress.sav
            </button>
            .
            {openDirect && (
              <>
                {' '}
                Editing a copy or an SD card in Chrome?{' '}
                <button type="button" className="linkish" onClick={openDirect}>
                  Open it with direct saving
                </button>
                .
              </>
            )}
          </p>
        </div>
        <div className="stack">
          <h2>What happens when you save</h2>
          <ol className="steps soft">
            <li>You close the game.</li>
            <li>The editor gives you a backup of the original save, then the edited file.</li>
            <li>One command puts the file in place. It refuses to run if the game has saved again since.</li>
          </ol>
        </div>
      </section>
    </>
  )
}
