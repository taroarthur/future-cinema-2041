// Shared data for the frame: links that respect the GitHub Pages base path,
// and the five artefacts in order.

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

/** Prefix a site-relative path with the deploy base path. */
export const url = (path = '') => `${BASE}/${String(path).replace(/^\//, '')}`;

export const artefacts = [
  {
    n: 1,
    slug: 'x-thread',
    short: 'The X thread',
    title: 'Thread: 5 big things for entertainment this weekend',
    kind: 'Posted on X by Rei Castellanos, Thursday 7 March 2041',
    format: 'Phone, 9:19.5',
    found: 'Found on X, @reiframes',
    ratio: '9 / 19.5',
    thumb: 'thumb-x-thread',
    lead: 'Posted the night before The Globe opened. The account behind it covers film tech for 2.1 million followers, so this is how most people heard about that weekend.',
  },
  {
    n: 2,
    slug: 'ultraray',
    short: 'The Ultraray guide',
    title: 'Apple TV (10th generation) with Ultraray: Quick Start Guide',
    kind: 'Support page, Apple, March 2041',
    format: '16:9, the living-room TV',
    found: 'Found on Apple Support',
    ratio: '16 / 9',
    thumb: 'thumb-ultraray',
    lead: 'Apple’s setup page for the first Apple TV that plays discs. In 2041 its line drawings are 3D models: drag them, and the right part lights up as you read each step.',
  },
  {
    n: 3,
    slug: 'stereorama',
    short: 'Stereorama',
    heading: 'The Stereorama infographic', // the exhibit h1, from the approved Figma frame
    title: 'Stereorama: enter the age of spatial cinema',
    kind: 'Promotional infographic, Merlin Technologies, 2041',
    format: '3:1, the Stereorama wall',
    found: 'Found in a cinema lobby',
    ratio: '3 / 1',
    thumb: 'thumb-stereorama',
    lead: 'The lobby infographic Merlin Technologies sent to every chain that replaced IMAX. It is laid out in bands of 3:1, the shape of the wall it is selling.',
  },
  {
    n: 4,
    slug: 'imax-blog',
    short: 'The IMAX blog post',
    title: 'How to repurpose your second-hand IMAX projector',
    kind: 'Blog post by Dale Ostrowski, Obsolete Glass, March 2041',
    format: '1.90:1, the old Digital IMAX frame',
    found: 'Found on Obsolete Glass',
    ratio: '1.9 / 1',
    thumb: 'thumb-imax-blog',
    lead: 'A how-to from a one-man blog about keeping dead hardware alive. Five years after IMAX went bankrupt, its projectors are hobbyist kit.',
  },
  {
    n: 5,
    slug: 'sight-and-sound',
    short: 'The Sight and Sound review',
    title: 'Bravo, revisited 13 years later: origins of spatial cinema',
    kind: 'Review by Imogen Achterberg, Sight and Sound, 5 March 2041',
    format: 'Magazine page, 3:4',
    found: 'Found on the BFI website',
    ratio: '3 / 4',
    thumb: 'thumb-sight-and-sound',
    lead: 'A critic revisits the student film whose director went on to build Stereorama. It is the artefact that turns 2026–28 into history.',
  },
];

/** Two-digit index as the frame writes it: (01) … (05). */
export const idx = (n) => `(${String(n).padStart(2, '0')})`;

export const bySlug = (slug) => artefacts.find((a) => a.slug === slug);
