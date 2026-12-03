// Mysteries of the Universe: big questions explained for curious kids (and grown-ups).
// target: something in the sky to point at ({ star | planet | dso | con | radec:[ra,dec], label }).
window.SKY_MYSTERIES = [
  {
    id: 'darkmatter', icon: '◌', q: 'What is the invisible stuff holding galaxies together?',
    short: 'When astronomers measure how fast stars swirl around galaxies like Andromeda, the outer stars go way too fast. Going that fast, they should fly off into space! Something invisible must be pulling on them with extra gravity. We call it dark matter.',
    unknown: 'Nobody knows what dark matter actually is. It doesn\'t shine, block light or bump into anything. Scientists have built super-sensitive detectors deep underground to catch a particle of it, and so far they haven\'t caught one.',
    wow: 'For every pound of normal stuff (stars, planets, you), there are about five pounds of dark matter.',
    target: { dso: 'M31' }, wiki: 'Dark matter'
  },
  {
    id: 'blackholes', icon: '●', q: 'What happens inside a black hole?',
    short: 'A black hole is what\'s left when a huge amount of stuff gets squeezed into a tiny space. Its gravity is so strong that nothing, not even light, can escape once it gets too close. There\'s a giant one at the center of our galaxy, four million times heavier than the Sun.',
    unknown: 'Our best theories stop working at the very center. Is there a point of infinite squish, or something stranger? And does anything that falls in come out some other way? Nobody knows yet.',
    wow: 'In 2019 and 2022 scientists linked telescopes all over Earth into one planet-sized "camera" and took the first pictures of black holes.',
    target: { dso: 'Galactic Center' }, wiki: 'Black hole'
  },
  {
    id: 'bigbang', icon: '✺', q: 'How did the universe begin?',
    short: 'About 13.8 billion years ago, everything we can see was packed into an incredibly hot, tiny space, and it\'s been expanding ever since. That\'s the Big Bang. We can still detect its faint afterglow coming from every direction in the sky.',
    unknown: 'What made the Big Bang happen? Was there anything "before" it? Is our universe the only one? These are some of the biggest open questions in science.',
    wow: 'A little of the fuzzy "snow" on old TV sets came from the Big Bang\'s afterglow.',
    target: null, wiki: 'Big Bang'
  },
  {
    id: 'darkenergy', icon: '⇱', q: 'Why is the universe speeding up?',
    short: 'Scientists expected the expansion of the universe to slowly coast to a stop, the way a ball thrown up slows down. In 1998, by watching exploding stars far away, they found the opposite: it\'s speeding up! The mystery push behind it is called dark energy.',
    unknown: 'We have almost no idea what dark energy is, but it seems to make up about two-thirds of everything in the universe.',
    wow: 'Dark energy might decide how the universe ends: in a slow fade, a big freeze, or something else entirely.',
    target: null, wiki: 'Dark energy'
  },
  {
    id: 'alone', icon: '◐', q: 'Are we alone in the universe?',
    short: 'Every star you see could have planets. Astronomers have already found more than 6,000 planets around other stars. One star called TRAPPIST-1, about 40 light-years away in Aquarius, has seven Earth-sized planets, and a few could have liquid water.',
    unknown: 'We haven\'t found life anywhere except Earth, yet. Telescopes like JWST are now sniffing the air of faraway planets for signs of life.',
    wow: 'There are probably more planets in our galaxy than stars, and there are hundreds of billions of stars.',
    target: { radec: [346.62, -5.04], label: 'TRAPPIST-1' }, wiki: 'TRAPPIST-1'
  },
  {
    id: 'wow', icon: '!', q: 'What was the "Wow!" signal?',
    short: 'On August 15, 1977, a radio telescope in Ohio picked up a powerful, 72-second signal from the direction of Sagittarius. It looked so much like what aliens might send that astronomer Jerry Ehman circled it on the printout and wrote "Wow!"',
    unknown: 'It never came back, even though scientists listened again and again. It might have been a natural space event, but nobody knows for sure.',
    wow: 'In 2012, people sent a reply: thousands of tweets beamed back toward the spot.',
    target: { radec: [291.3, -26.95], label: 'Wow! signal' }, wiki: 'Wow! signal'
  },
  {
    id: 'stardust', icon: '✧', q: 'Are we really made of stardust?',
    short: 'Yes! Right after the Big Bang there was mostly just hydrogen and helium. The carbon in your body, the oxygen you breathe and the calcium in your bones were all made inside stars, then scattered into space when those stars died.',
    unknown: 'Astronomers are still working out exactly which kinds of stars and explosions made which elements, and in what amounts.',
    wow: 'Much of the gold on Earth may have been made when two dead stars (neutron stars) smashed together.',
    target: { star: 'Antares' }, wiki: 'Nucleosynthesis'
  },
  {
    id: 'neutron', icon: '✲', q: 'What\'s the heaviest stuff in the universe?',
    short: 'When a giant star explodes, its core can collapse into a neutron star: a ball about the size of a city but heavier than the Sun. In the Crab Nebula there\'s one spinning about 30 times every second.',
    unknown: 'Nobody is sure what the very center of a neutron star is made of. The squeeze is so extreme that matter might turn into forms we\'ve never seen.',
    wow: 'A teaspoon of neutron star would weigh about a billion tons, as much as a mountain.',
    target: { dso: 'M1' }, wiki: 'Neutron star'
  },
  {
    id: 'betelgeuse', icon: '◉', q: 'When will Betelgeuse explode?',
    short: 'Betelgeuse, Orion\'s red shoulder, is a huge old star near the end of its life. One day it will blow up as a supernova and shine as bright as a half-moon, visible even in the daytime for weeks.',
    unknown: 'It could be tomorrow or 100,000 years from now. In 2019–2020 it dimmed strangely, which got everyone excited, but that turned out to be a dust cloud it puffed out.',
    wow: 'It\'s about 550 light-years away. Even if it already exploded, we wouldn\'t know until that light reaches us.',
    target: { star: 'Betelgeuse' }, wiki: 'Betelgeuse'
  },
  {
    id: 'oumuamua', icon: '➶', q: 'What was the visitor from another star?',
    short: 'In 2017 astronomers spotted ʻOumuamua, the first object ever seen passing through our solar system from another star. It came from the direction of Vega and was shaped like a cigar or a pancake. Nothing like it had been seen before.',
    unknown: 'It sped up slightly as it left, without a visible tail like a comet\'s. Most scientists think gas escaping from it caused the push, but it\'s still debated.',
    wow: 'It was already on its way out by the time we found it, and it\'s now far beyond Neptune, heading back into deep space.',
    target: { star: 'Vega' }, wiki: 'ʻOumuamua'
  },
  {
    id: 'darksky', icon: '☾', q: 'If there are so many stars, why is the night sky dark?',
    short: 'If the universe went on forever with stars everywhere, every direction you looked would end on a star, and the night would blaze! It\'s dark because the universe has an age: light from very faraway stars hasn\'t had time to reach us yet.',
    unknown: 'We can only see part of the universe, the "observable universe," about 93 billion light-years across. What lies beyond it, and whether it goes on forever, is unknown.',
    wow: 'The expansion of the universe also stretches very old light into colors our eyes can\'t see.',
    target: null, wiki: 'Olbers\' paradox'
  },
  {
    id: 'howbig', icon: '∞', q: 'How big is the universe?',
    short: 'The farthest thing you can see with just your eyes is the Andromeda Galaxy, 2.5 million light-years away. Telescopes see galaxies billions of light-years away, and there are hundreds of billions of them, each with billions of stars.',
    unknown: 'Is the universe infinite? Does it curve back on itself like the surface of a ball? Scientists are still measuring.',
    wow: 'There are probably more stars in the universe than grains of sand on all of Earth\'s beaches.',
    target: { dso: 'M31' }, wiki: 'Observable universe'
  }
];
