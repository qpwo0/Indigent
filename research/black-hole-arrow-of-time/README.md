# Black hole light climbs slowly and falls fast: proofs, predictions, code and results

Companion files for the article "Black hole light climbs slowly and falls fast: what falling matter proves, predicts and leaves open" (December 2026).
https://www.thinkingworld.org/p/black-hole-light-climbs-slowly-falls-fast/

## The short version
| Claim | Label |
|---|---|
| Disturbances that multiply while travelling give slow rise and fast fall, for short enough travel times | Proven in the model (Lean) |
| Fingerprint: arrow and colour delay share one hidden factor | Proven in the model (Lean) |
| Flares of every kind can never be ruled out from light alone | Proven (Lean) |
| This family of flows predicts unseen numbers better than this family of flares | Confirmed: 12 of 12 decided recordings, frozen rule; 7 more tied or did not count |
| The pattern keeps time with the slow quarter of the flicker | Confirmed for MAXI J1820+070, supported in XTE J1118+480 and across objects |
| XTE J1118+480 reverses at 3 to 6.5 s | Confirmed: 5.9 sigma on 27 recordings never opened before |
| Travel inwards with two extra effects gives the reversal of Cygnus X-1 | Supported: data seen before, 21 settings |
| Closed-form curve, gap of the strongest arrow, flip points, and travel time read from the colour delay | Proven in the model (Lean), added after the article |
| The strongest arrow never comes before the peak of the colour delay | Supported: 30 of 31 usable recordings, data seen before |
| Any model explains the triple products of light | No. Every model tried fails |

## Contents
- `equations/` every equation of this research with its standing (`EQUATIONS.md`, and as `equations.pdf`), and a script that checks them. `EQUATIONS.md` also has a second, separate part, "Current edge of mathematics", with its files in `equations/edge-of-mathematics/`; the PDF covers the black hole part only
- `lean/` machine-checked proofs (start with lean/README.md)
- `predictions/` every prediction with its rule and its outcome, including the failures and one slip
- `results/` result tables (CSV); `confirmation_final.csv` is the blind match
- `code/` the code of every test; `match_code_frozen.py` has sha256 73459ebed067fb1e779ba364149e92519c7bfd49b754be42e25c495abcd90214
- `indigent/` whole-number checks written in Indigent
- `download/` scripts that fetch the public recordings from NASA, ESA and MAST
- `notes/` working notes by topic, open questions and leads
- `figures/`

The notes and predictions were written while the work went on. Some contain claims that were withdrawn later; the withdrawal stands in the same file or in a later one. Where they differ, the table above and the article are the last word.
The code was run piece by piece in one session, so the scripts document the method and are not a one-click pipeline.

## How to cite
> Panagiotidis, A. (2026). Black hole light climbs slowly and falls fast: what falling matter proves, predicts and leaves open. Thinking World, 28 December 2026. https://www.thinkingworld.org/p/black-hole-light-climbs-slowly-falls-fast/

## Data sources (not redistributed here)
NICER and RXTE: NASA HEASARC, https://heasarc.gsfc.nasa.gov/ . XMM-Newton: ESA, https://nxsa.esac.esa.int/ . Kepler and TESS: MAST, https://archive.stsci.edu/ . GOES solar X-rays: NOAA.
All measurements belong to the missions named above.

## Licence
See LICENSE.txt.
