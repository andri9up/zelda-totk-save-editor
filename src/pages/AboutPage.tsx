const SOURCES: [string, string, string][] = [
  ['https://github.com/marcrobledo/savegame-editors', "Marc Robledo's savegame editors", 'MIT. Names of the save entries, item list, item pictures and most positions.'],
  ['https://github.com/zeldamods/radar', 'zeldamods/radar-totk', 'BSD-2-Clause. What the in-game map counts, region borders and place names.'],
  ['https://github.com/neimex23/HyruleSync', 'HyruleSync', 'MIT. The quest list with its steps and quest givers.'],
  ['https://objmap-totk.zeldamods.org', 'objmap-totk.zeldamods.org', 'The three map pictures. None of its code is used.'],
  ['https://leafletjs.com', 'Leaflet', 'BSD-2-Clause. The map viewer.'],
  ['https://github.com/kosbarts/Commissioner', 'Commissioner', 'SIL Open Font License. The typeface.'],
]

export function AboutPage() {
  return (
    <div className="page page-narrow stack-l about">
      <h1>About this editor</h1>
      <section className="stack-s">
        <h2>Your files stay here</h2>
        <p className="soft">
          This is a static page. Your browser reads and changes the save; nothing is uploaded, there is no account and no tracking. The page only remembers where you play
          and what you tick by hand on the map, both in this browser.
        </p>
      </section>
      <section className="stack-s">
        <h2>Stay safe</h2>
        <ul className="soft">
          <li>Close the game before you put an edited save back.</li>
          <li>Keep the backup zip. “Restore a backup” puts it back.</li>
          <li>“Mark as done” is a cheat. It sets the flags the game would set and adds the usual reward. Quests, towers and Dragon’s Tears are left to the game.</li>
          <li>The editor was checked against saves of game versions 1.1 to 1.4.</li>
        </ul>
      </section>
      <section className="stack-s">
        <h2>Thanks to</h2>
        <dl className="sources">
          {SOURCES.map(([url, name, what]) => (
            <div key={url}>
              <dt>
                <a href={url} target="_blank" rel="noreferrer">
                  {name}
                </a>
              </dt>
              <dd className="soft">{what}</dd>
            </div>
          ))}
        </dl>
        <p className="faint small">Item pictures, the map and all names are Nintendo’s work and are not covered by this project’s MIT license.</p>
      </section>
      <section className="stack-s">
        <h2>Legal</h2>
        <p className="soft">
          Unofficial fan-made tool, not affiliated with, endorsed or sponsored by Nintendo. The Legend of Zelda and Tears of the Kingdom are trademarks of Nintendo. Provided as
          is, without warranty.
        </p>
      </section>
    </div>
  )
}
