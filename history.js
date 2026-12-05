// "Moments in history": real skies at real places and times.
// utc: ISO time (proleptic Gregorian; BCE years use astronomical numbering, so 2 BCE = year -1).
// target: { planet | star | dso | con | mark } to point at; view: { az, alt } fallback.
// mark: a temporary marker (e.g. a supernova that has since faded) at J2000 RA/Dec in degrees.
window.SKY_HISTORY = [
  {
    id: 'pyramids', julian: 'c. 2560 BCE', year: '≈2560 BCE', title: 'The pole star of the pyramid builders',
    date: 'Summer solstice, around 2560 BCE', place: 'Giza, Egypt', lat: 29.98, lon: 31.13,
    utc: [-2559, 6, 21, 22, 0], target: { star: 'Thuban' }, fov: 80,
    text: 'When the Great Pyramid was built, the North Star wasn\'t Polaris. It was Thuban, in Draco. Earth\'s axis slowly wobbles like a spinning top (precession), tracing a circle among the stars every 26,000 years. The Egyptians aligned their pyramids to true north with astonishing precision, probably by watching the stars that wheeled around the pole.'
  },
  {
    id: 'bethlehem', julian: 'June 17, 2 BCE', year: '2 BCE', title: 'A "Star of Bethlehem" candidate',
    date: 'June 17, 2 BCE, evening (Julian calendar)', place: 'Jerusalem', lat: 31.77, lon: 35.21,
    utc: [-1, 6, 15, 18, 0], target: { planet: 'Venus' }, fov: 30,
    text: 'Venus and Jupiter passed so close together that they would have looked like a single brilliant star in the western twilight. It\'s one of several astronomical explanations people have proposed for the Star of Bethlehem. Historians and astronomers still debate it, and many readers see the story as not astronomical at all.'
  },
  {
    id: 'sn1054', julian: 'July 4, 1054', year: '1054', title: 'The "guest star" that made the Crab Nebula',
    date: 'July 4, 1054, before dawn (Julian calendar)', place: 'Kaifeng, Song-dynasty China', lat: 34.80, lon: 114.31,
    utc: [1054, 7, 9, 20, 30], mark: { name: 'Supernova of 1054', ra: 83.63, dec: 22.01 }, target: { mark: true }, fov: 60,
    text: 'Chinese court astronomers recorded a brilliant "guest star" near the Bull\'s horn. It was visible in daylight for 23 days and at night for nearly two years. It was a supernova: a star 6,500 light-years away exploding. The glowing wreckage is the Crab Nebula (M1), with a spinning neutron star at its heart.'
  },
  {
    id: 'tycho', julian: 'Nov 11, 1572', year: '1572', title: 'Tycho\'s new star',
    date: 'November 11, 1572, evening (Julian calendar)', place: 'Herrevad Abbey, Denmark (now Sweden)', lat: 56.07, lon: 13.25,
    utc: [1572, 11, 21, 17, 30], mark: { name: 'Tycho\'s Supernova', ra: 6.33, dec: 64.14 }, target: { mark: true }, fov: 60,
    text: 'Walking home, Tycho Brahe saw a new star in Cassiopeia, at its peak brighter than Venus. His careful measurements showed it didn\'t shift against the background stars, so it had to be far beyond the Moon. That broke the ancient belief that the heavens never change.'
  },
  {
    id: 'galileo', year: '1610', title: 'Galileo finds Jupiter\'s moons',
    date: 'January 7, 1610, early evening', place: 'Padua, Italy', lat: 45.41, lon: 11.88,
    utc: [1610, 1, 7, 17, 0], target: { planet: 'Jupiter' }, fov: 40,
    text: 'Galileo turned his homemade telescope to Jupiter and saw three little "stars" in a line beside it. Night after night they moved back and forth: moons circling another world. It was powerful evidence that not everything orbits Earth. He found the fourth moon on January 13.'
  },
  {
    id: 'uranus', year: '1781', title: 'Herschel discovers Uranus',
    date: 'March 13, 1781, late evening', place: 'Bath, England', lat: 51.38, lon: -2.36,
    utc: [1781, 3, 13, 22, 40], target: { planet: 'Uranus' }, fov: 40,
    text: 'William Herschel, a musician and amateur astronomer, spotted a small fuzzy disk from his back garden and thought it might be a comet. It was the first planet ever discovered with a telescope, and it doubled the known size of the solar system overnight.'
  },
  {
    id: 'neptune', year: '1846', title: 'Neptune: found with math',
    date: 'September 23, 1846, near midnight', place: 'Berlin Observatory, Germany', lat: 52.52, lon: 13.40,
    utc: [1846, 9, 23, 23, 0], target: { planet: 'Neptune' }, fov: 40,
    text: 'Uranus wasn\'t moving quite right. Urbain Le Verrier calculated where an unseen planet would have to be to tug it off course and mailed his prediction to Johann Galle in Berlin. Galle found Neptune that same night, within about a degree of the spot.'
  },
  {
    id: 'starrynight', year: '1889', title: 'The morning star in The Starry Night',
    date: 'Early June 1889, before sunrise', place: 'Saint-Rémy-de-Provence, France', lat: 43.79, lon: 4.83,
    utc: [1889, 6, 1, 3, 10], target: { planet: 'Venus' }, fov: 60,
    text: 'From his window in the asylum at Saint-Rémy, Vincent van Gogh wrote to his brother that he had watched the countryside before sunrise "with nothing but the morning star." The bright star near the horizon in The Starry Night, painted that month, is widely thought to be Venus.'
  },
  {
    id: 'titanic', offsetH: -2.9667, year: '1912', title: 'The night the Titanic sank',
    date: 'April 15, 1912, 2:20 am ship\'s time', place: 'North Atlantic', lat: 41.73, lon: -49.95,
    utc: [1912, 4, 15, 5, 18], view: { az: 200, alt: 30 }, fov: 80,
    text: 'Survivors remembered a moonless, perfectly clear night with a flat-calm sea, so full of stars they seemed to reach down to the water. With no moon and no waves breaking at its base, the iceberg was much harder to see.'
  },
  {
    id: 'apollo11', tz: 'America/Chicago', year: '1969', title: 'Footprints on the Moon',
    date: 'July 20, 1969, 9:56 pm Houston time', place: 'Houston, Texas', lat: 29.56, lon: -95.09,
    utc: [1969, 7, 21, 2, 56], target: { planet: 'Moon' }, fov: 40,
    text: 'At this moment Neil Armstrong stepped onto the Moon. Look west: in that crescent Moon, low in the evening sky, two people were standing for the first time, and 600 million people were watching on TV.'
  },
  {
    id: 'zara', theme: 'pink', tz: 'America/Denver', year: '2010', title: '✦ Zara\'s birthday ✦',
    date: 'September 6, 2010, 9:00 pm', place: 'Denver, Colorado', lat: 39.74, lon: -104.99,
    utc: [2010, 9, 7, 3, 0], target: { planet: 'Jupiter' }, fov: 60,
    text: 'The sky over Denver on the night of September 6, 2010. Jupiter was rising in the east, just two weeks from its closest approach to Earth since 1963. Faint Uranus sat only about a degree beside it, close enough to share a binocular view. The Moon was almost new, so the sky was dark, with the Summer Triangle and the Milky Way overhead. Earlier that evening, brilliant Venus had glowed low in the west. Happy birthday, Zara. 💗'
  },
  {
    id: 'eclipse2017', tz: 'America/Chicago', year: '2017', title: 'The Great American Eclipse',
    date: 'August 21, 2017, 1:21 pm', place: 'Carbondale, Illinois', lat: 37.73, lon: -89.22,
    utc: [2017, 8, 21, 18, 21], target: { planet: 'Sun' }, fov: 30,
    text: 'The first total solar eclipse to sweep across the US from coast to coast since 1918. Carbondale had one of the longest totalities, about 2 minutes 40 seconds, and was in the path again in 2024.'
  },
  {
    id: 'conj2020', tz: 'America/Denver', year: '2020', title: 'The "Christmas Star" over Denver',
    date: 'December 21, 2020, 5:45 pm', place: 'Denver, Colorado', lat: 39.74, lon: -104.99,
    utc: [2020, 12, 22, 0, 45], target: { planet: 'Jupiter' }, fov: 20,
    text: 'Jupiter and Saturn passed just a tenth of a degree apart, low in the southwest after sunset. They hadn\'t looked that close since 1623, or been that close and easy to see since 1226.'
  },
  {
    id: 'eclipse2024', tz: 'America/Chicago', year: '2024', title: 'The 2024 total eclipse',
    date: 'April 8, 2024, 1:41 pm', place: 'Dallas, Texas', lat: 32.78, lon: -96.80,
    utc: [2024, 4, 8, 18, 41], target: { planet: 'Sun' }, fov: 30,
    text: 'The Moon\'s shadow crossed Mexico, the United States and Canada. Dallas got nearly four minutes of totality: the sky went dark, planets came out, and the Sun\'s glowing corona appeared.'
  }
];
