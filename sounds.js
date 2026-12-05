/* Stargaze — hear the real thing.
 * Real recordings and data sonifications on the cards they belong to, plus an Explore section "Listen to the universe":
 *  - Radio telescopes: Jupiter's radio storms, a solar radio burst and the Milky Way's radio hiss (Radio JOVE),
 *    Andromeda and M87 in radio light, and pulsars ticking at their real spin rates
 *  - Spacecraft "ears": Voyager 1 in interstellar space, Juno passing Ganymede (plasma/radio waves, shifted to hearing range)
 *  - NASA Chandra sonifications: telescope images turned into sound
 *  - Two signals rebuilt from their real data: the Wow! signal and the Arecibo message
 * Files play straight from NASA, Chandra (Harvard-Smithsonian) and Radio JOVE servers; nothing is copied here.
 */
(() => {
  'use strict';
  const SG = window.SG; if (!SG) return;
  const { state, esc } = SG;
  const $ = (id) => document.getElementById(id);
  const CH = 'https://chandra.cfa.harvard.edu', JOVE = 'https://aerospace.windward.hawaii.edu/audio-files/', NASA = 'https://assets.science.nasa.gov/content/dam/science/psd/photojournal/pia/';
  const CXC = 'NASA/CXC/SAO/K.Arcand, SYSTEM Sounds (M. Russo, A. Santaguida)';
  const RJ = 'Radio JOVE (NASA), Windward Community College / University of Florida radio telescopes';
  // kind: radio | space (spacecraft instruments) | sonify (image → sound); video = has a picture to watch
  const S = {
    jup_s: { t: 'Jupiter\'s radio storm: S-bursts', kind: 'radio', src: JOVE + 'S-bursts_WCC_09-30-00-141930_UT.mp3', credit: RJ, page: 'https://aerospace.windward.hawaii.edu/lanihuli/radio-jove/sound-archive.html',
      what: 'Real radio waves from Jupiter, caught by a backyard-style radio telescope in Hawaii and played through a speaker. These "short bursts" sound like popcorn popping. They\'re triggered by Jupiter\'s volcanic moon Io plowing through Jupiter\'s magnetic field.' },
    jup_l: { t: 'Jupiter\'s radio storm: L-bursts', kind: 'radio', src: JOVE + 'L-burst_Noise_UF.mp3', credit: RJ, page: 'https://aerospace.windward.hawaii.edu/lanihuli/radio-jove/sound-archive.html',
      what: 'Jupiter again, from the University of Florida\'s radio telescope. These "long bursts" sound like waves washing onto a beach. Jupiter is the loudest radio source in the sky after the Sun.' },
    jup_mix: { t: 'Jupiter and Io, together', kind: 'radio', src: JOVE + 'Io-C_Mixed-Burst_WCC_09-22-00-1240_UT.mp3', credit: RJ, page: 'https://aerospace.windward.hawaii.edu/lanihuli/radio-jove/sound-archive.html',
      what: 'A mix of short and long radio bursts, recorded when Io was in just the right spot in its orbit to switch Jupiter\'s radio "on."' },
    sun_burst: { t: 'A radio outburst from the Sun', kind: 'radio', src: JOVE + 'Solar_Burst_WCC_09-21-00-2304_UT.mp3', credit: RJ, page: 'https://aerospace.windward.hawaii.edu/lanihuli/radio-jove/sound-archive.html',
      what: 'A burst of radio noise from an explosion on the Sun, picked up by a small radio telescope. The same eruptions can spark northern lights a day or two later.' },
    galaxy_hiss: { t: 'The Milky Way\'s radio hiss', kind: 'radio', src: JOVE + 'Galactic_Background_Noise_UF.mp3', credit: RJ, page: 'https://aerospace.windward.hawaii.edu/lanihuli/radio-jove/sound-archive.html',
      what: 'This soft hiss is our whole galaxy, heard on a radio. Fast electrons spiraling in the Milky Way\'s magnetic field glow in radio waves, and it\'s loudest toward the center. Karl Jansky\'s discovery of it in 1932 started radio astronomy.' },
    voyager: { t: 'Voyager 1 in interstellar space', kind: 'space', video: true, src: NASA + 'pia17/pia17045/PIA17045_20130906-640.mp4', credit: 'NASA/JPL-Caltech/University of Iowa', page: 'https://science.nasa.gov/photojournal/voyager-captures-sounds-of-interstellar-space',
      what: 'Voyager 1\'s antennas felt the gas between the stars ringing, after the Sun sent out a blast of particles. The rising pitch told scientists the gas was getting denser: proof that Voyager had left the solar system, in 2012.' },
    ganymede: { t: 'Juno flying past Ganymede', kind: 'space', video: true, src: NASA + 'pia25/pia25030/PIA25030.mov', credit: 'NASA/JPL-Caltech/SwRI/University of Iowa', page: 'https://science.nasa.gov/photojournal/audio-of-junos-ganymede-flyby/',
      what: 'Radio waves recorded by NASA\'s Juno spacecraft as it zipped past Jupiter\'s biggest moon in 2021, shifted so we can hear them. Listen for the sudden jump halfway through, when Juno crossed into a new part of Ganymede\'s magnetic field. People say it sounds like R2-D2.' },
    perseus: { t: 'The black hole that sings (Perseus cluster)', kind: 'sonify', src: 'https://www.chandra.harvard.edu/photo/2022/sonify5/audio/sonify5_perseus.mp3', credit: CXC, page: CH + '/sound/perseus.html',
      what: 'A giant black hole in the Perseus galaxy cluster makes real pressure waves in the hot gas around it, a B-flat 57 octaves below middle C. NASA\'s Chandra X-ray telescope saw the ripples; here they\'re raised 57 and 58 octaves so you can hear them.' },
    m87: { t: 'M87\'s black hole jet', kind: 'sonify', src: 'https://www.chandra.harvard.edu/photo/2022/sonify5/audio/sonify5_m87.mp3', credit: CXC, page: CH + '/sound/m87jet.html',
      what: 'The first black hole ever photographed sits in this galaxy. This sound scans across radio, light and X-ray images of its jet; the loudest moment is the black hole itself.' },
    m87_radio: { t: 'M87 in radio light', kind: 'radio', video: true, src: CH + '/sound/sounds/m87_radio.mp4', credit: CXC, page: CH + '/sound/m87.html',
      what: 'Radio telescopes see a huge jet shooting out of M87\'s black hole. This turns the radio-telescope picture into sound as it scans across.' },
    m31: { t: 'Andromeda, in every kind of light', kind: 'sonify', video: true, src: CH + '/photo/2025/m31/m31.mp4', credit: CXC, page: CH + '/sound/andromeda.html',
      what: 'Our neighbor galaxy, sounded out from X-ray, ultraviolet, visible, infrared and radio-telescope pictures together.' },
    m31_radio: { t: 'Andromeda, from a radio telescope', kind: 'radio', video: true, src: CH + '/photo/2025/m31/m31_radio.mp4', credit: CXC, page: CH + '/sound/andromeda.html',
      what: 'Just the radio-telescope picture of Andromeda, turned into sound. Radio shows its ring of cold gas where new stars form.' },
    gc: { t: 'The center of our galaxy', kind: 'sonify', video: true, src: CH + '/sound/sounds/galactic_all.mp4', credit: CXC, page: CH + '/sound/gcenter.html',
      what: 'Scanning left to right across 400 light-years at the heart of the Milky Way, from Chandra, Hubble and Spitzer images. Stars are short notes; glowing gas is long tones. The bright spot near the end is where our galaxy\'s black hole lives.' },
    sgra: { t: 'Sagittarius A*, our black hole', kind: 'sonify', video: true, src: CH + '/sound/sounds/sgra_sonify_comp.mp4', credit: CXC, page: CH + '/sound/sgra.html',
      what: 'The region right around the Milky Way\'s own black hole, four million times the Sun\'s mass, turned into sound.' },
    m16: { t: 'Pillars of Creation', kind: 'sonify', video: true, src: CH + '/sound/sounds/m16_all.mp4', credit: CXC, page: CH + '/sound/m16.html',
      what: 'The famous towers of gas and dust in the Eagle Nebula, where stars are being born, played from left to right.' },
    m1: { t: 'The Crab Nebula', kind: 'sonify', video: true, src: CH + '/sound/sounds/crab_all.mp4', credit: CXC, page: CH + '/sound/crab.html',
      what: 'The wreck of a star that exploded in 1054. Each kind of light plays a different instrument: X-rays are brass, visible light strings, infrared woodwinds.' },
    m51: { t: 'The Whirlpool Galaxy', kind: 'sonify', video: true, src: CH + '/sound/sounds/m51_all_feb5.mp4', credit: CXC, page: CH + '/sound/m51.html',
      what: 'A spiral galaxy being tugged by a smaller neighbor, swept around like a radar.' },
    m104: { t: 'The Sombrero Galaxy', kind: 'sonify', video: true, src: CH + '/sound/sounds/m104_all.mp4', credit: CXC, page: CH + '/sound/m104.html',
      what: 'A galaxy seen almost edge-on, with a dark band of dust like a hat brim, played from left to right.' },
    carina: { t: 'The Carina Nebula', kind: 'sonify', video: true, src: CH + '/sound/sounds/carina.mp4', credit: CXC, page: CH + '/sound/carina.html',
      what: 'Webb\'s "Cosmic Cliffs": a wall of gas where new stars are hatching.' },
    etacar: { t: 'Eta Carinae, a star about to blow', kind: 'sonify', video: true, src: CH + '/sound/sounds/etacar_sonification.mp4', credit: CXC, page: CH + '/sound/etacar.html',
      what: 'A monster double star inside the Carina Nebula that nearly exploded in the 1840s, wrapped in the cloud it threw off.' },
    casa: { t: 'Cassiopeia A, a star\'s explosion', kind: 'sonify', video: true, src: CH + '/sound/sounds/casa_all.mp4', credit: CXC, page: CH + '/sound/casa.html',
      what: 'The leftovers of a star that blew up about 340 years ago. Each element (silicon, sulfur, calcium, iron) plays its own instrument.' },
    tycho: { t: 'Tycho\'s supernova', kind: 'sonify', video: true, src: CH + '/sound/sounds/tycho_all.mp4', credit: CXC, page: CH + '/sound/tycho.html',
      what: 'The bubble left by the "new star" Tycho Brahe saw in 1572, played from its center outward.' },
    cena: { t: 'Centaurus A\'s black hole jet', kind: 'sonify', video: true, src: CH + '/photo/2025/sonify10/sonify10_cena.mp4', credit: CXC, page: CH + '/sound/cena.html',
      what: 'A galaxy blasting a jet thousands of light-years long out of its central black hole.' },
    southring: { t: 'The Southern Ring Nebula', kind: 'sonify', video: true, src: CH + '/sound/sounds/southern_ring_nircam_miri.mp4', credit: CXC, page: CH + '/sound/southern_ring.html',
      what: 'A dying star\'s puffed-off shells of gas, from Webb\'s pictures.' },
    jupiter_x: { t: 'Jupiter\'s glowing poles', kind: 'sonify', video: true, src: CH + '/photo/2026/sonify11/sonify11_jupiter.mp4', credit: CXC, page: CH + '/sound/jupiter.html',
      what: 'Jupiter\'s X-ray auroras and its cloud bands and Great Red Spot, turned into sound.' },
    saturn: { t: 'Saturn and its rings', kind: 'sonify', video: true, src: CH + '/photo/2026/sonify11/sonify11_saturn.mp4', credit: CXC, page: CH + '/sound/saturn.html',
      what: 'Saturn and its rings in X-rays and visible light, played as a scan.' },
    uranus: { t: 'Uranus', kind: 'sonify', video: true, src: CH + '/photo/2026/sonify11/sonify11_uranus.mp4', credit: CXC, page: CH + '/sound/uranus.html',
      what: 'The sideways planet, from Chandra and Hubble pictures.' },
    vela: { t: 'The Vela Pulsar\'s nebula', kind: 'sonify', video: true, src: CH + '/photo/2024/ar/ar_vela_composite.mp4', credit: CXC, page: CH + '/sound/vela.html',
      what: 'The cloud blown by the Vela pulsar, a dead star spinning 11 times a second, in a radar-like sweep.' },
  };
  // live streams (they come and go: amateur stations run them when they can)
  Object.assign(S, {
    jove_live: { t: 'Live: Radio JOVE telescope (Jupiter & Sun)', kind: 'live', youtube: 'UCtawz3MnMBwjz9ShhSC0ygQ', credit: 'Larry Dodd (K4LED), Radio JOVE', page: 'https://www.youtube.com/channel/UCtawz3MnMBwjz9ShhSC0ygQ/live',
      what: 'A live radio telescope from NASA\'s Radio JOVE project: you hear its receiver tuned to 20.1 MHz and see its spectrograph. When Jupiter or the Sun is "on," bursts sweep across the screen and crackle in the speaker. Most of the time it\'s a gentle hiss from the galaxy and Earth\'s own radio noise.' },
    meteor_live: { t: 'Live: meteor radar pings', kind: 'live', youtube: 'UCa14fOybJ4qTosQPa1TJdcw', credit: 'livemeteors.com', page: 'https://livemeteors.com/',
      what: 'A radio tuned to a far-away transmitter it normally can\'t hear. When a meteor burns up, its glowing trail reflects the signal for a moment and you hear a "ping," day or night, clouds or not. Busiest just before dawn and during meteor showers.' },
    swradio: { t: 'Live: Space Weather Radio (Roswell, NM)', kind: 'live', external: true, credit: 'Stan Nelson / spaceweather.com', page: 'https://spaceweather.com/radio/index.php',
      what: 'Meteor echoes from a radio station in Roswell, New Mexico, streaming live for years. It opens on spaceweather.com (its stream can\'t play inside a secure page).' },
  });
  // pulsars: rebuilt from their real spin rates (recordings by Jodrell Bank are linked)
  const PULSARS = [
    { id: 'psr_vela', name: 'Vela Pulsar', ra: 128.836, dec: -45.176, period: 0.089328, ly: 950, born: 'about 11,000 years ago', con: 'Vela' },
    { id: 'psr_crab', name: 'Crab Pulsar', ra: 83.633, dec: 22.0145, period: 0.033045, ly: 6500, born: 'in the supernova of 1054', con: 'Taurus' },
    { id: 'psr_0329', name: 'PSR B0329+54', ra: 53.247, dec: 54.579, period: 0.714520, ly: 3500, born: 'about 5 million years ago', con: 'Camelopardalis' },
    { id: 'psr_0437', name: 'PSR J0437−4715', ra: 69.316, dec: -47.252, period: 0.005757, ly: 510, born: 'long ago, then spun up by a companion star', con: 'Pictor' },
  ].map(p => { const o = { kind: 'pulsar', ...p, eqj: SG.radecToEqj(p.ra, p.dec), enu: [0, 0, 0] }; return o; });
  SG.onSky.push((toEnu) => { for (const p of PULSARS) toEnu(p.eqj, p.enu); });
  PULSARS.forEach(p => SG.addSearch(p, [p.name, 'pulsar'], 'Pulsar', 2));

  // which sounds go on which card
  function soundsFor(o) {
    if (!o) return [];
    if (o.kind === 'planet') return ({ Jupiter: ['jove_live', 'jup_s', 'jup_l', 'jup_mix', 'jupiter_x', 'ganymede'], Saturn: ['saturn'], Uranus: ['uranus'], Sun: ['sun_burst', 'jove_live'] })[o.name] || [];
    if (o.kind === 'dso') return ({ M31: ['m31', 'm31_radio'], M87: ['m87', 'm87_radio'], M16: ['m16'], M1: ['m1', '@psr_crab'], M51: ['m51'], M104: ['m104'], 'NGC 3372': ['carina', 'etacar'], 'Sgr A*': ['sgra', 'gc', 'galaxy_hiss'] })[o.id] || [];
    if (o.kind === 'con') return ({ Per: ['perseus'], Cas: ['casa', 'tycho'], Cen: ['cena'], Vel: ['vela', '@psr_vela', 'southring'], Sgr: ['gc', 'galaxy_hiss'], Car: ['carina', 'etacar'] })[o.id] || [];
    if (o.kind === 'probe') return ({ voyager1: ['voyager'] })[o.id] || [];
    if (o.kind === 'mystery') return ({ blackholes: ['perseus', 'm87', 'sgra'], neutron: ['@psr_vela', '@psr_crab', '@psr_0437'], wow: ['@wow'], alone: ['@wow', '@arecibo'], darkmatter: [], bigbang: ['galaxy_hiss'] })[o.id] || [];
    if (o.kind === 'msg' && o.id === 'arecibo') return ['@arecibo'];
    if (o.kind === 'radiant') return ['meteor_live', 'swradio'];
    if (o.kind === 'pulsar') return ['@' + o.id];
    return [];
  }

  // ---------- player ----------
  let current = null; // { el, stop() }
  function stopAll() { if (current) { try { current.stop(); } catch (e) {} current = null; } }
  SG.stopSounds = stopAll;
  function mediaPlayer(box, s) {
    stopAll();
    if (s.external) { box.innerHTML = `<p><a class="pill" href="${esc(s.page)}" target="_blank" rel="noopener">▶ Open the live stream →</a></p>`; return; }
    if (s.youtube) {
      box.innerHTML = `<div class="snd-now"><div class="yt"><iframe src="https://www.youtube-nocookie.com/embed/live_stream?channel=${esc(s.youtube)}&autoplay=1&playsinline=1" title="${esc(s.t)}" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>
        <p class="muted" style="font-size:11px;margin:4px 0 0">${esc(s.credit)} · If it says the stream is offline, the station is taking a break: <a href="${esc(s.page)}" target="_blank" rel="noopener">check the channel</a>. Plays from YouTube.</p></div>`;
      const f = box.querySelector('iframe');
      current = { el: f, stop: () => { f.src = 'about:blank'; } };
      return;
    }
    const tag = s.video ? 'video' : 'audio';
    box.innerHTML = `<div class="snd-now"><${tag} controls playsinline autoplay preload="auto" src="${esc(s.src)}"${s.video ? ' class="sv"' : ''}></${tag}>
      <p class="muted" style="font-size:11px;margin:4px 0 0">${esc(s.credit)} · <a href="${esc(s.page)}" target="_blank" rel="noopener">source</a></p></div>`;
    const m = box.querySelector(tag);
    m.onerror = () => { box.innerHTML = `<p class="muted">Couldn't play it here. <a href="${esc(s.page)}" target="_blank" rel="noopener">Listen on the original page →</a></p>`; };
    m.onended = () => mini(false);
    current = { el: m, stop: () => { m.pause(); } };
  }
  // Web Audio synth for pulsars, the Wow! signal and the Arecibo message
  let AC = null;
  const ac = () => (AC = AC || new (window.AudioContext || window.webkitAudioContext)());
  function synthPulsar(box, p, seconds = 8) {
    stopAll(); const a = ac(); a.resume();
    const rate = 1 / p.period, t0 = a.currentTime + 0.05, master = a.createGain(); master.gain.value = 0.5; master.connect(a.destination);
    // each pulse: a short burst of filtered noise, like the real radio-telescope recordings
    const len = Math.max(0.004, Math.min(0.03, p.period * 0.25));
    const buf = a.createBuffer(1, Math.ceil(a.sampleRate * len), a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (d.length * 0.25));
    const hiss = a.createBuffer(1, a.sampleRate * 2, a.sampleRate), h = hiss.getChannelData(0); for (let i = 0; i < h.length; i++) h[i] = (Math.random() * 2 - 1) * 0.05;
    const bg = a.createBufferSource(); bg.buffer = hiss; bg.loop = true; bg.connect(master); bg.start(t0); bg.stop(t0 + seconds);
    const n = Math.min(4000, Math.floor(seconds * rate)), nodes = [bg];
    for (let i = 0; i < n; i++) { const s = a.createBufferSource(); s.buffer = buf; const g = a.createGain(); g.gain.value = 0.6 + Math.random() * 0.4; s.connect(g); g.connect(master); s.start(t0 + i / rate); nodes.push(s); }
    setStatus(box, `▶ ${p.name}: ${rate < 10 ? rate.toFixed(1) : Math.round(rate)} turns a second`, seconds, () => nodes.forEach(x => { try { x.stop(); } catch (e) {} }));
  }
  function synthWow(box) {
    // The Big Ear readout: 6 E Q U J 5 = intensity 6, 14, 26, 30, 19, 5 over 72 seconds; played 6× faster at a tone
    stopAll(); const a = ac(); a.resume();
    const vals = [6, 14, 26, 30, 19, 5], step = 2, t0 = a.currentTime + 0.05;
    const o = a.createOscillator(); o.type = 'sine'; o.frequency.value = 1420.4 / 2; // the hydrogen line, 1420.4 MHz, as 710 Hz
    const g = a.createGain(); g.gain.setValueAtTime(0, t0);
    vals.forEach((v, i) => g.gain.linearRampToValueAtTime(v / 30 * 0.5, t0 + step * (i + 0.5)));
    g.gain.linearRampToValueAtTime(0, t0 + step * 6.2);
    const n = a.createBufferSource(), nb = a.createBuffer(1, a.sampleRate * 14, a.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = (Math.random() * 2 - 1) * 0.04; n.buffer = nb;
    o.connect(g); g.connect(a.destination); n.connect(a.destination); o.start(t0); o.stop(t0 + 13); n.start(t0); n.stop(t0 + 13);
    setStatus(box, '▶ 6EQUJ5: the Wow! signal rising and fading (72 seconds, sped up)', 13, () => { try { o.stop(); n.stop(); } catch (e) {} }, 'Rebuilt from the Big Ear telescope\'s printout. The real signal was a radio hiss at 1,420 MHz; here it\'s a tone, getting louder as the telescope swept across the spot, exactly as the numbers show.');
  }
  let ARECIBO = null;
  async function synthArecibo(box) {
    // the message's real 1,679 bits (OEIS A248747), as two notes, the way it was sent on two radio frequencies
    stopAll(); const a = ac(); a.resume();
    if (!ARECIBO) {
      box.innerHTML = '<p class="muted">Loading the message…</p>';
      try { const d = await SG.liveFeed('arecibo', 86400000 * 30); if (d && /^[01]{1679}$/.test(d.bits)) ARECIBO = d.bits; } catch (e) {}
      if (!ARECIBO) { box.innerHTML = '<p class="muted">Couldn\'t load the message right now.</p>'; return; }
    }
    const bits = ARECIBO, rate = 60, t0 = a.currentTime + 0.05, o = a.createOscillator(), g = a.createGain();
    o.type = 'square'; g.gain.value = 0.07; o.connect(g); g.connect(a.destination);
    for (let i = 0; i < bits.length; i++) o.frequency.setValueAtTime(bits[i] === '1' ? 880 : 660, t0 + i / rate);
    o.start(t0); o.stop(t0 + bits.length / rate);
    setStatus(box, '▶ The Arecibo message (sped up: 28 seconds instead of 3 minutes)', bits.length / rate, () => { try { o.stop(); } catch (e) {} }, 'High note = 1, low note = 0, like the two radio frequencies it was beamed on. Watch the picture build: the bits fill 73 rows of 23.');
    // draw the picture as it plays
    const cv = document.createElement('canvas'); cv.width = 23 * 8; cv.height = 73 * 8; cv.className = 'arecibo'; box.querySelector('.snd-now').appendChild(cv);
    const c = cv.getContext('2d'), start = performance.now();
    (function draw() {
      const n = Math.min(bits.length, Math.floor((performance.now() - start) / 1000 * rate));
      c.fillStyle = '#05060d'; c.fillRect(0, 0, cv.width, cv.height);
      for (let i = 0; i < n; i++) if (bits[i] === '1') { const r = Math.floor(i / 23), col = i % 23; c.fillStyle = r < 4 ? '#fff' : r < 12 ? '#b18cff' : r < 30 ? '#5dffa0' : r < 46 ? '#7fd0ff' : r < 56 ? '#ff8a8a' : r < 62 ? '#ffd56e' : '#c9a0ff'; c.fillRect(col * 8, r * 8, 7, 7); }
      if (n < bits.length && cv.isConnected) requestAnimationFrame(draw);
    })();
  }
  function setStatus(box, text, secs, stopFn, note) {
    box.innerHTML = `<div class="snd-now"><p><b>${esc(text)}</b></p><div class="msgbar"><i style="width:0;transition:width ${secs}s linear"></i></div>${note ? `<p class="muted" style="font-size:12px">${esc(note)}</p>` : ''}<button class="pill" data-stop>■ Stop</button></div>`;
    requestAnimationFrame(() => { const i = box.querySelector('.msgbar i'); if (i) i.style.width = '100%'; });
    let t = setTimeout(() => { current = null; mini(false); const b = box.querySelector('[data-stop]'); if (b) b.textContent = '↺ Play again'; }, secs * 1000);
    current = { stop: () => { clearTimeout(t); stopFn(); } };
    box.querySelector('[data-stop]').onclick = () => { if (current) { stopAll(); mini(false); box.querySelector('[data-stop]').textContent = '↺ Play again'; } else if (box._replay) { box._replay(); mini(true); } };
  }
  function play(box, key) {
    box._replay = () => play(box, key);
    if (key === '@wow') return synthWow(box);
    if (key === '@arecibo') return synthArecibo(box);
    if (key.startsWith('@psr')) return synthPulsar(box, PULSARS.find(p => p.id === key.slice(1)));
    mediaPlayer(box, S[key]);
  }
  // ---------- one sound at a time: tap to play, tap again (or ✕) to clear ----------
  let active = null; // { btn, box, key }
  function clearSound() {
    stopAll();
    if (active) { active.box.innerHTML = ''; active.btn.classList.remove('on'); active = null; }
    mini(false);
  }
  SG.clearSound = clearSound;
  // if the player disappears (its section folded up, a panel closed), stop the sound too
  SG.onFrame.push(() => { if (active && !active.box.isConnected) clearSound(); });
  function select(btn, box, key, what) {
    if (active && active.btn === btn) { clearSound(); return; }
    if (active) { active.btn.classList.remove('on'); if (active.box !== box) active.box.innerHTML = ''; }
    btn.classList.add('on'); active = { btn, box, key };
    box.innerHTML = `<div class="sndhead"><b>${icon(key)} ${esc(label(key))}</b><button class="x" data-clear aria-label="Stop and close">✕</button></div>${what ? `<p style="font-size:13px;margin:6px 0">${esc(what)}</p>` : ''}<div class="sndbody"></div>`;
    box.querySelector('[data-clear]').onclick = clearSound;
    play(box.querySelector('.sndbody'), key);
    watchBox(box); mini(true);
    setTimeout(() => box.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 50);
  }
  // a small "now playing" bar, so you can stop it from anywhere
  let bar = null;
  function mini(on) {
    if (!bar) {
      bar = document.createElement('div'); bar.id = 'nowPlaying';
      bar.innerHTML = '<button class="np-l"></button><button class="np-x" aria-label="Stop">■</button>';
      document.body.appendChild(bar);
      bar.querySelector('.np-x').onclick = clearSound;
      bar.querySelector('.np-l').onclick = () => active && active.box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    if (on && active) bar.querySelector('.np-l').textContent = `${icon(active.key)} ${label(active.key)}`;
    playing = !!(on && active); show();
  }
  // only show the bar when the player itself has scrolled out of sight
  let playing = false, boxVisible = true, watched = null;
  const show = () => bar && bar.classList.toggle('on', playing && !boxVisible);
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => { for (const e of es) boxVisible = e.isIntersecting; show(); }) : null;
  function watchBox(box) { if (!io || watched === box) return; if (watched) io.unobserve(watched); watched = box; boxVisible = true; io.observe(box); }
  const label = (k) => k === '@wow' ? 'The Wow! signal, rebuilt' : k === '@arecibo' ? 'The Arecibo message' : k.startsWith('@psr') ? PULSARS.find(p => p.id === k.slice(1)).name + ' ticking' : S[k].t;
  const icon = (k) => S[k] && S[k].kind === 'live' ? '🔴' : k.startsWith('@psr') || k === '@wow' || k === '@arecibo' || (S[k] && S[k].kind === 'radio') ? '📻' : S[k] && S[k].kind === 'space' ? '🛰' : '🎧';

  SG.cardExtras.push((o) => {
    const list = soundsFor(o); if (!list.length) return null;
    return { block: true, html: `<div class="snd"><div class="sndlist">${list.map(k => `<button class="pill" data-snd="${esc(k)}">${icon(k)} ${esc(label(k))}</button>`).join('')}</div><div class="sndbox"></div></div>`,
      bind: (el) => {
        const box = el.querySelector('.sndbox');
        el.querySelectorAll('[data-snd]').forEach(b => b.onclick = () => { const k = b.dataset.snd; select(b, box, k, !k.startsWith('@') ? S[k].what : ''); });
      } };
  });
  // closing the card stops the sound
  const cardEl = $('card');
  if (cardEl) new MutationObserver(() => { if (!cardEl.classList.contains('open') && active && cardEl.contains(active.box)) clearSound(); }).observe(cardEl, { attributes: true, attributeFilter: ['class'] });

  SG.cards.pulsar = (p) => ({
    html: `<h2>📻 ${esc(p.name)}</h2><div class="sub">Pulsar in ${esc(p.con)} · ${p.ly.toLocaleString()} light-years away · too faint to see</div>
      <p>A pulsar is the crushed core of a star that exploded ${esc(p.born)}: as heavy as the Sun but only about 20 km across, the size of a city. It spins ${(1 / p.period) < 10 ? (1 / p.period).toFixed(1) : Math.round(1 / p.period)} times every second, sweeping beams of radio waves around like a lighthouse. Radio telescopes hear each sweep as a tick.</p>
      <p class="muted">When Jocelyn Bell Burnell found the first one in 1967, the ticks were so regular her team nicknamed it "LGM-1," for Little Green Men.</p>
      <div class="cardActions"><button class="pill" data-pt>◎ Point me there</button><a class="pill" href="https://www.jb.man.ac.uk/research/pulsar/Education/Sounds/" target="_blank" rel="noopener">Real recordings (Jodrell Bank)</a></div>`,
    bind: (el) => { el.querySelector('[data-pt]').onclick = () => SG.setTarget(p); }
  });

  // ---------- Explore: Listen to the universe ----------
  const GROUPS = [
    ['🔴 Live right now', ['jove_live', 'meteor_live', 'swradio']],
    ['📻 From radio telescopes', ['jup_s', 'jup_l', 'jup_mix', 'sun_burst', 'galaxy_hiss', '@psr_vela', '@psr_crab', '@psr_0329', '@psr_0437', 'm31_radio', 'm87_radio', '@wow']],
    ['🛰 Heard by spacecraft', ['voyager', 'ganymede']],
    ['🎧 Telescope pictures turned into sound', ['perseus', 'm87', 'gc', 'sgra', 'm16', 'm1', 'm31', 'm51', 'm104', 'carina', 'etacar', 'casa', 'tycho', 'cena', 'southring', 'vela', 'jupiter_x', 'saturn', 'uranus']],
    ['📨 Signals', ['@arecibo']],
  ];
  const i = SG.explore.findIndex(s => s.title === 'Mysteries of the Universe');
  SG.explore.splice(i >= 0 ? i + 1 : SG.explore.length, 0, { title: 'Listen to the universe', render: (el) => {
    el.innerHTML = `<p class="muted" style="margin:0 0 6px">Space is silent, since there's no air to carry sound. But radio telescopes and spacecraft pick up radio and plasma waves we can play through a speaker, and NASA turns telescope pictures into music. Headphones recommended.</p>
      ${GROUPS.map(([g, keys]) => `<h4>${esc(g)}</h4><div class="sndlist">${keys.map(k => `<button class="pill" data-snd="${esc(k)}">${esc(label(k))}</button>`).join('')}</div>`).join('')}
      <div class="sndbox" style="margin-top:8px"></div>`;
    const box = el.querySelector('.sndbox');
    el.querySelectorAll('[data-snd]').forEach(b => b.onclick = () => {
      const k = b.dataset.snd;
      const what = k.startsWith('@psr') ? `A pulsar: a dead star the size of a city, spinning ${(1 / PULSARS.find(p => p.id === k.slice(1)).period).toFixed(1)} times a second. Each tick is one turn, at its real speed.` : !k.startsWith('@') ? S[k].what : '';
      select(b, box, k, what);
    });
  } });
  // stop sounds when Explore closes
  const ex = $('explorePanel'); if (ex) new MutationObserver(() => { if (!ex.classList.contains('open') && active && ex.contains(active.box)) clearSound(); }).observe(ex, { attributes: true, attributeFilter: ['class'] });

})();
