<img src="logo.svg" alt="Stargaze" width="360">

# Stargaze · [stargaze.observer](https://stargaze.observer)

*Built by Dad for Zara.*

A PWA that shows the live sky: point your phone up to see stars, constellation lines, planets, the Sun and the Moon. Tap anything for a short write-up.

## Run it
It's a static site with no build step. Phones only expose motion sensors, the camera and location over **HTTPS**, so to test the "point" mode, deploy it somewhere like Vercel (already set up for the stargaze.observer domain; `vercel.json` sets a Permissions-Policy for the sensors) and open it on your phone. Running `python3 -m http.server` locally is fine for the desktop drag mode.

## How it works
- `sky-data.js`: 5,044 stars to magnitude 6, the 89 constellation figures and IAU star names (from d3-celestial, BSD licence).
- `astronomy.min.js`: astronomy-engine (MIT). Rotates star vectors into the local horizon frame (accounting for precession and nutation), and gives positions for the planets, Sun and Moon, plus the Moon's phase.
- `app.js`: canvas renderer with gnomonic projection, so constellation lines and the horizon come out as straight lines.
  - Android: uses `deviceorientationabsolute`, which is already referenced to north.
  - iOS: asks permission with `DeviceOrientationEvent.requestPermission()`, reads the gyro-based `alpha`, and pulls it slowly toward `webkitCompassHeading`. You get the gyro's smoothness and the compass's absolute heading.
  - Compass correction: in Point mode, drag sideways to rotate the sky until a known star lines up. The correction is saved in localStorage.
- `insights.js`: hand-written blurbs and distances for about 30 stars, 37 constellations and the planets, plus the "the light left it in year X" line.
- `sw.js`: cache-first service worker, so once installed it works offline at dark sites.

## Features
- Point mode (motion sensors and compass) or drag mode; pinch or scroll to zoom
- Find: search planets, stars, constellations and deep-sky objects. An arrow points you to the result, and in drag mode the view flies to it.
- Layers: constellation lines, Stellarium constellation art (Johan Meuris, Free Art License), names, deep-sky objects (all 110 Messier objects plus showpieces like Omega Centauri and the Magellanic Clouds), alt/az grid, equatorial grid and ecliptic
- Date picker: see the sky for any date and time (a birthday, an anniversary) from your location
- Moments in history (`history.js`): 13 real skies at real places, including the pyramid builders' pole star, the 1054 supernova, Galileo's first look at Jupiter's moons, the Titanic's starry night, Apollo 11 and the 2017 and 2024 eclipses (the sky darkens and the corona appears). Positions were checked against Astronomy Engine; Julian-calendar dates are labelled as such.
- Info cards with hand-written notes, light-travel time and a live Wikipedia summary
- Time panel: ±12 h slider, local time and zone, UTC, local sidereal time, Julian date, sky darkness and Moon phase
- Camera pass-through, red night-vision mode and offline support

- Explore panel: tonight's viewing score (Open-Meteo clouds + Moon + darkness), Mysteries of the Universe for kids, star-hopping quests with badges, deep sky up tonight, meteor shower calendar (radiants + live shooting stars), ISS/Tiangong/Hubble passes (satellite.js; `api/tle.js` proxies CelesTrak), next eclipses from your location, birthday light-year star and real sun sign, name-your-own star, and share-a-sky links
- Milky Way band (d3-celestial outline) and a see-through ground so you can still read what's below the horizon

- Sharing: ↗ in the top bar shares the exact sky (date, place, view) or a live link (`?look=planet:Jupiter`) that points the recipient at the same object from wherever they are; every card has a Share button; `?moment=galileo` and `?mystery=blackholes` links open history moments and mystery cards
- Saved skies: ★ Save this sky (Time panel or Share panel), stored on the device, no account needed
- Update prompt: the service worker cache is stamped with the commit SHA at build time (`vercel.json` buildCommand), so each deploy shows "A new version of Stargaze is ready → Update"
- Version + build shown in the About panel and tour footer (`version.js`)

- Where: place search in the Time panel (Open-Meteo geocoding, no API key); the date and time entered are read as local time there (its time zone, or local solar time before 1850 and for BCE dates)

- Spacecraft, comets, asteroids & interstellar visitors (`probes.js` + `api/probes.js`): Voyager 1/2, New Horizons, Pioneer 10/11, JWST, Parker Solar Probe, Europa Clipper, JUICE, Lucy, Psyche, ʻOumuamua, Borisov, 3I/ATLAS, Halley, Apophis, Bennu, 2024 YR4, Ceres and Vesta — positions from NASA JPL Horizons, cached daily at the edge

- Sci-fi in the real sky (`scifi.js`): 18 stories set at real stars and planets (2001, Interstellar, Dune, Star Trek, Hitchhiker's Guide, Avatar, Three-Body Problem, Contact, Superman, Alien, Project Hail Mary, Halo, Babylon 5, Foundation, Lost in Space, The Martian, The Expanse, Ad Astra) with the real science behind each, whether it ever rises where you are, and `?scifi=dune` share links

- Deep zoom (`zoom.js`): zoom to about 3 arcminutes. 36,000 fainter stars to magnitude 8 load as you zoom (`data/stars8.json`, d3-celestial); planets are drawn at true size with Jupiter's bands and its four Galilean moons in their real positions, Saturn's rings at the right tilt, and the phases of Venus, Mercury and the Moon; the ISS, Tiangong and Hubble appear as real-size silhouettes
- Telescope view: real photographs of any spot via [Aladin Lite](https://aladin.cds.unistra.fr/AladinLite/) (CDS, LGPL, vendored at `vendor/aladin.js` and only loaded when opened), with DSS, Pan-STARRS, SDSS, 2MASS infrared and Mellinger surveys
- Satellites (`satellites.js`): two optional layers, the ~150 brightest satellites or every Starlink satellite (~9,000), from CelesTrak groups via `/api/tle?group=`. Positions are refreshed round-robin within ~6 ms per frame so the frame rate holds; sunlit ones glow at dusk and dawn, ones in Earth's shadow are dim, and any can be tapped for a card
- Follow the journey (`journey.js`): a ▶ button on spacecraft, comet/asteroid, satellite and sci-fi cards. Spacecraft and comets replay their whole real trajectory (`/api/probes?track=id`, NASA JPL Horizons, cached a week) as a time-lapse with the planets moving and captions at each flyby; the clock steps a sidereal day at a time so the stars hold still with the path high in the sky. Satellites ride along for one orbit. Sci-fi stories get a guided tour of their route
- Live feeds (`live.js`, `api/live.js`): NASA Deep Space Network (who the dishes are talking to right now, also on spacecraft cards), NOAA Kp forecast → northern/southern lights chance (and a horizon glow when it's on), upcoming launches (Launch Library 2) with the pad's direction, asteroid flybys (JPL CNEOS) and Perseverance's latest photo on the Mars card
- Planes overhead (`planes.js`): community ADS-B feeds (adsb.lol, airplanes.live), location rounded to ~10 km, refreshed every 10 s and dead-reckoned in between
- Beyond the Sun (`worlds.js`): naked-eye stars with planets and small temperate worlds (NASA Exoplanet Archive), messages sent to the stars and how far they've traveled, and variable stars (Algol, Delta Cephei) whose brightness really changes in the sky
- The Moon up close (`moon.js`): maria, craters and every landing site from Luna 9 to Blue Ghost, oriented as the Moon really sits in your sky
- Stargazing log & badges (`logbook.js`) and "How dark is my sky?" (`darksky.js`): a Globe at Night–style star-count test plus the nearest dark-sky places
- Listen to the universe (`sounds.js`): radio-telescope recordings (Radio JOVE: Jupiter, the Sun, the Milky Way), pulsars synthesized at their real spin rates, Voyager 1 and Juno plasma-wave audio, NASA Chandra sonifications, the Wow! signal rebuilt from 6EQUJ5 and the real Arecibo message bits (via `/api/live?feed=arecibo`, OEIS A248747). Media streams from the original NASA/Chandra/Radio JOVE servers
- Latest discoveries (`news.js`, `/api/live?feed=news`): press-release feeds from ESO, ESA/Hubble, ESA/Webb, NOIRLab, NASA JPL and NASA Science, filtered to space discoveries and cached 3 h; headlines that name a sky object get a Find button; plus planets confirmed in the last two months (NASA Exoplanet Archive)

## Next ideas
Milky Way band, deep-sky objects (Messier list is in d3-celestial), search ("where's Jupiter?" with an arrow), ISS passes, meteor-shower radiants, an LLM "tell me more" button.
