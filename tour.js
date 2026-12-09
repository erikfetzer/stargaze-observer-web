// "Everything Stargaze can do" — a feature tour modal with Try-it buttons.
(() => {
  'use strict';
  const SG = window.SG; if (!SG) return;
  const T = [
    ['The basics', [
      ['◎', 'Point at the sky', 'Hold your phone up and the stars, planets and constellations in front of you appear on screen. If things look a little shifted, drag sideways to line up a star you know (phone compasses can be off by 5–15°).', 'point'],
      ['☝', 'Tap anything', 'Every star, planet, constellation and galaxy has a card: what it is, how far away, how long its light has been travelling, plus a live Wikipedia summary and photo.', null],
      ['⌕', 'Find', 'Search for a planet, star, constellation, galaxy, meteor shower, spacecraft, Moon landing site or the Space Station. An arrow on the screen edge points the way, with a pulsing ring once you\'re on it.', 'panel:findPanel'],
      ['✦', 'Layers', 'Constellation lines and artwork, names, deep-sky objects, the Milky Way, meteor radiants, space stations, satellites, planes, stars with planets, plus alt/az and equatorial grids for the astronomers. The camera view lives here too.', 'panel:layersPanel'],
      ['●', 'Night vision', 'Turns everything red so your eyes stay adjusted to the dark.', 'click:bNight'],
    ]],
    ['Zoom in & follow along', [
      ['🔭', 'Zoom way in', 'Pinch to zoom far past what your eyes can see: 36,000 more stars appear, Jupiter shows its bands and four big moons in their real positions, Saturn its tilted rings, Venus and Mercury their phases.', null],
      ['🖼', 'Telescope view', 'On any galaxy, nebula, star or constellation, tap Telescope view to explore real photographs from the world\'s big sky surveys, in visible light or infrared, zooming right into Andromeda\'s spiral arms.', null],
      ['🌕', 'The Moon up close', 'Zoom in on the Moon to see its seas and craters, plus a flag at every landing site: all six Apollo missions, the first robot rover, China\'s and India\'s landers, and the newest private ones.', null],
      ['▶', 'Follow the journey', 'Open Voyager, New Horizons, a comet, the ISS or a sci-fi story and tap Follow the journey. Watch Voyager 2 swing past Jupiter, Saturn, Uranus and Neptune, ride along for one orbit of the ISS, or follow Ryland Grace to Tau Ceti.', 'explore:Deep-space probes'],
    ]],
    ['Live from space', [
      ['📡', 'Talking to space right now', 'NASA\'s giant dishes in California, Spain and Australia, live: see which spacecraft each is talking to, how fast, and how long the signal takes. Spacecraft cards show it too.', 'explore:Talking to space right now'],
      ['🌌', 'Northern lights', 'Tonight\'s chance of seeing the aurora from where you are, with NOAA\'s 3-day forecast. When the lights might really be out, a green glow appears on the horizon.', 'explore:Northern lights'],
      ['🚀', 'Rocket launches', 'Every upcoming launch on Earth with a countdown, which way the pad is from you, and whether you might see it. Plus a link to the webcast.', 'explore:Rocket launches'],
      ['🪨', 'Asteroids passing Earth', 'Space rocks zooming past in the next two months, how close (in Moon-distances) and how big: "about the size of a school bus."', 'explore:Asteroids passing Earth'],
      ['📷', 'Mars rover photo', 'Tap Mars to see the latest photo Perseverance has sent back from the Martian surface.', null],
      ['✈️', 'Star or plane?', 'Turn on Planes overhead to see real flights around you, with their flight number, altitude and where they\'re going.', 'layer:planes'],
      ['🛰', 'Satellites & Starlink', 'Show the brightest satellites, or every Starlink satellite (about 10,000). Watch them glint in sunlight just after dusk.', 'layer:starlink'],
    ]],
    ['Travel through time', [
      ['◷', 'Any date, any time', 'Pick any place on Earth and any date and time, back as far as 4000 BCE, to see that night\'s sky from there: a birthday, an anniversary, the Ides of March. Save the ones you love to come back to. Fine-tune by ±12 hours, and see local, UTC and sidereal time.', 'panel:timePanel'],
      ['📜', 'Moments in history', 'Jump to real skies at real places: the pyramid builders\' pole star, the supernova of 1054, Galileo\'s first look at Jupiter\'s moons, the Titanic\'s starry night, Apollo 11, the great eclipses… and Zara\'s birthday, in pink.', 'panel:timePanel:history'],
    ]],
    ['Explore', [
      ['✨', 'Latest discoveries', 'The newest findings from the world\'s big observatories and radio telescopes (ESO, Hubble, Webb, NASA, NOIRLab, ALMA, NRAO and more), with a button to find the object in your sky when a story names one, plus planets around other stars announced in the last two months.', 'explore:Latest discoveries'],
      ['☾', 'Tonight', 'Is tonight good for stargazing? A score from the cloud forecast, moonlight and darkness, with the best hours to go out.', 'explore:Tonight'],
      ['∞', 'Mysteries of the Universe', 'Dark matter, black holes, the Big Bang, aliens, the Wow! signal, stardust and more, explained for curious kids, with a button to find each one in the sky.', 'explore:Mysteries of the Universe'],
      ['🎧', 'Listen to the universe', 'Tune in to live radio telescopes and meteor-radar pings, hear Jupiter\'s radio storms and the Milky Way\'s hiss, pulsars ticking at their real speed, Voyager 1 in interstellar space, NASA\'s black-hole sounds, the Wow! signal and the Arecibo message. Sounds also appear on the cards for Jupiter, Andromeda, the Crab Nebula and more.', 'explore:Listen to the universe'],
      ['🖖', 'Sci-fi in the real sky', 'Point at where famous stories happen: Vulcan from Star Trek, Arrakis from Dune, Krypton, Pandora from Avatar, Interstellar\'s wormhole at Saturn, 2001\'s monolith on the Moon, Project Hail Mary and more, each with the real science behind it.', 'explore:Sci-fi in the real sky'],
      ['🏅', 'Quests', 'Star-hop like a navigator: find Orion, follow his belt to Sirius, use the Big Dipper to find Polaris, go on a deep-sky safari. Finish a quest to earn a badge.', 'explore:Quests'],
      ['🔍', 'Deep sky up tonight', 'The best galaxies, star clusters and nebulae well placed right now, marked as naked-eye, binocular or telescope targets.', 'explore:Deep sky up tonight'],
      ['🪐', 'Worlds around other stars', 'Which stars you can see have planets, and the small, maybe-habitable worlds not too hot or cold for water. Turn on Stars with planets to see them ringed in the sky.', 'explore:Worlds around other stars'],
      ['📨', 'Messages to the stars', 'The Arecibo message, a Beatles song, even a Doritos ad: see where each message we\'ve beamed into space is headed, how far it\'s got, and when it arrives.', 'explore:Messages we\'ve sent to the stars'],
      ['🌗', 'Stars that change', 'Algol, the "Demon Star," fades every 2.9 days, and Delta Cephei pulses like a heartbeat. Their brightness really changes in the sky; see when to watch.', 'explore:Stars that change'],
      ['☄', 'Meteor showers', 'Every major shower with a countdown. When one is active, its radiant appears in the sky and shooting stars streak out of it.', 'explore:Meteor showers'],
      ['🛰', 'Space stations', 'Watch the ISS, China\'s Tiangong and Hubble fly over live, with upcoming bright passes and a button to jump to the next one.', 'explore:Space stations'],
      ['🛸', 'Spacecraft, comets & asteroids', 'Find Voyager 1 (the farthest thing people have ever made), New Horizons, the Webb telescope and the Parker Solar Probe, plus interstellar visitors like ʻOumuamua, Halley\'s Comet and Apophis. Real positions from NASA JPL.', 'explore:Deep-space probes'],
      ['◐', 'Eclipses', 'The next solar and lunar eclipses you can see from where you are. During a lunar eclipse the Moon turns coppery red.', 'explore:Next eclipses from here'],
    ]],
    ['Just for you', [
      ['🎂', 'Your light-year star', 'Enter a birthday to find the star whose light left it the year you were born and is reaching Earth about now. Also: where the Sun really was the day you were born (spoiler: probably not your horoscope sign).', 'explore:For you'],
      ['👁', 'Stargazing log & badges', 'Tap "I saw it" on anything you spot for real and earn badges: Planet hunter, Starlink train, Messier marathon, Around the zodiac, Night owl and more.', 'explore:My stargazing log'],
      ['🌃', 'How dark is my sky?', 'A quick star-count test tells you how much light pollution you have, and lists the nearest dark-sky places to drive to.', 'explore:How dark is my sky?'],
      ['♥', 'Name a star', 'Tap any star and give it a name, like "Our star." It gets a pink label in the sky and shows up in search.', 'explore:Your named stars'],
      ['↗', 'Share a sky', 'Tap ↗ at the top to send a link: the exact sky you\'re looking at (date, place, view), or a live link that points them at the same planet or star from wherever they are. Every card has a Share button too.', 'panel:sharePanel'],
      ['⤓', 'Install & offline', 'Add Stargaze to your home screen (Share → Add to Home Screen on iPhone, or the install prompt on Android). The sky itself works offline at dark sites with no signal.', null],
    ]],
  ];
  const esc = SG.esc;
  const el = document.createElement('div'); el.id = 'tour'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Everything Stargaze can do');
  el.innerHTML = `<div class="wrap"><div class="head"><img src="logo.svg" alt="Stargaze" class="logo"><button class="x" aria-label="Close">✕</button></div>
    <h2>Everything Stargaze can do</h2><p class="lede">A pocket window to the night sky, for stargazers of every age. Tap <b>Try it</b> on anything below.</p>
    ${T.map(([g, items]) => `<div class="grp">${esc(g.toUpperCase())}</div><div class="grid">${items.map(([ic, t, d, act]) => `<div class="f"><span class="ic">${ic}</span><b>${esc(t)}</b><p>${esc(d)}</p>${act ? `<button class="pill" data-act="${esc(act)}">Try it →</button>` : ''}</div>`).join('')}</div>`).join('')}
    <div class="foot"><p>Open source on <a href="https://github.com/erikfetzer/stargaze-observer-web" target="_blank" rel="noopener" style="color:var(--accent)">GitHub</a> · data from NASA, NOAA, d3-celestial, Stellarium, Astronomy Engine, CelesTrak, CDS, Open-Meteo, Wikipedia and more (see About)</p><p class="dedic">✦ Built by Dad for Zara ✦</p><p class="ver" data-ver></p></div></div>`;
  document.body.appendChild(el);
  const close = () => el.classList.remove('open');
  const open = () => { SG.closePanels(); SG.closeCard(); el.classList.add('open'); el.scrollTop = 0; };
  el.querySelector('.x').onclick = close;
  el.addEventListener('click', (e) => { if (e.target === el) close(); });
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  document.querySelectorAll('[data-tour]').forEach(b => b.addEventListener('click', open));
  el.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => {
    const [kind, a, c] = b.dataset.act.split(':');
    close();
    const start = document.getElementById('start'); if (start) start.querySelector('#goExplore').click();
    setTimeout(() => {
      if (kind === 'point') document.getElementById('bSensors').click();
      else if (kind === 'click') document.getElementById(a).click();
      else if (kind === 'panel') { SG.openPanel(a); if (c) { const t = document.getElementById(c); if (t) t.scrollIntoView({ block: 'start' }); } }
      else if (kind === 'explore') SG.openExploreSection(a);
      else if (kind === 'layer') { if (!SG.state.layers[a]) { const btn = document.querySelector(`#toggles [data-k="${a}"]`); if (btn) btn.click(); } SG.toast('Turned on in Layers', 1800); }
    }, 60);
  }));
  // version line in the About panel and tour footer
  const V = window.STARGAZE_VERSION || {};
  const b = V.build && !V.build.startsWith('__') ? (V.build.startsWith('dev') ? 'dev' : V.build.slice(0, 7)) : 'local';
  const d = V.date && !V.date.startsWith('__') ? new Date(V.date + 'T12:00:00Z').toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }) : '';
  document.querySelectorAll('[data-ver]').forEach(p => { p.textContent = `Version ${V.version || '1'} · build ${b}${d ? ' · ' + d : ''}`; });
  SG.openTour = open;
})();
