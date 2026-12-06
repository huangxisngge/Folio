# Third-party notices

Folio includes the following third-party software and data. The authoritative
license text remains in each installed package under `node_modules`.

| Component | Version | License / source |
| --- | --- | --- |
| Next.js | 16.4.6 | MIT |
| React / React DOM | 19.3.1 | MIT |
| Dexie | 4.4.7 | Apache-2.0 |
| dexie-react-hooks | 4.4.0 | Apache-2.0 |
| Mozilla Readability | 0.6.0 | Apache-2.0 |
| jsdom | 27.4.0 | MIT |
| unpdf | 1.9.1 | MIT |
| Mammoth | 1.13.0 | BSD-2-Clause |
| rss-parser | 3.13.0 | MIT |
| Lucide React | 1.74.0 | ISC |
| Tailwind CSS | 4.3.5 | MIT |
| Zod | 4.6.7 | MIT |
| Playwright Core (development only) | 1.65.1 | Apache-2.0 |
| Princeton WordNet | 3.0 / packaged by `wordnet-db` | Princeton WordNet License |
| CMU Pronouncing Dictionary | 3.0.0 package | ISC; CMU dictionary attribution retained |
| ECDICT | SQLite extract in `data/ecdict.sqlite` | MIT; derived from skywind3000/ECDICT |

## Princeton WordNet 3.0

WordNet 3.0 Copyright 2006 by Princeton University. All rights reserved.

The full license is available at:
`node_modules/wordnet-db/LICENSE`.

## CMU Pronouncing Dictionary

The package license is available at:
`node_modules/cmu-pronouncing-dictionary/LICENSE`.

The pronunciation data is used locally to produce an approximate IPA display.
An ARPAbet-to-IPA mapping written for this project is applied at runtime.

## ECDICT

The local English-Chinese database is derived from
[skywind3000/ECDICT](https://github.com/skywind3000/ECDICT) under the MIT
License. A copy of the license is stored at `data/ECDICT_LICENSE.txt`.

## Demo content

The two demo articles in `lib/demo-articles.ts` were written for this project.
They do not reproduce a third-party article. They may be distributed with the
project under the repository's MIT license.

## Demo import file

`docs/demo/The-Open-Window.pdf` is a locally generated PDF of Saki's short
story "The Open Window" (first published 1914). The text is in the public
domain and was obtained from Project Gutenberg. It is included only as sample
material for demonstrating local PDF import.

## Article imports

URL and RSS import only process documents that the user asks to read. Extracted
article text is stored in the user's browser IndexedDB. This project does not
operate a public article archive. Users remain responsible for respecting the
copyright and terms of the source website.
