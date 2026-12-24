# Three dark matter experiments, one fit: code and results

Companion files for the article "Three dark matter experiments, one fit:
what public data from LZ, XENONnT and XENON1T show together" (December 2026).

## Contents
- `results/`   result tables (CSV) and figures (PNG)
- `notebook/dark_matter_analysis.ipynb`   every computation of the analysis, with its recorded output
- `indigent/`  independent cross-check programs written in Indigent
- `TECHNICAL_NOTES.md`   technical summary of methods, results and limits
- `lz_ws2024_events.csv`   the 1,221 LZ WS2024 events as read from HEPData

## How to cite
When using or referring to this research, its results or its code, please cite Thinking World:

> Panagiotidis, A. (2026). Three dark matter experiments, one fit: what public data from LZ, XENONnT and XENON1T show together. Thinking World, 24 December 2026. https://thinkingworld.eu/p/three-dark-matter-experiments-one-fit/

## Data sources (not redistributed here, except the LZ event table above)
- LZ WS2024: HEPData record ins2841863 v2, https://www.hepdata.net/record/ins2841863?version=2 ;
  LZ Collaboration, Phys. Rev. Lett. 135, 011802 (2025), arXiv:2410.17036
- XENONnT light-WIMP data release (commit 64d2e13), https://github.com/XENONnT/light_wimp_data_release ;
  XENON Collaboration, Phys. Rev. Lett. 134, 111802 (2025), arXiv:2409.17868
- XENON1T approximate likelihood: XENON Collaboration, Eur. Phys. J. C 82, 989 (2022),
  https://doi.org/10.1140/epjc/s10052-022-10913-w
- PandaX-4T open data (1.54 t·yr search), https://pandax.sjtu.edu.cn/node/500 ;
  PandaX Collaboration, Phys. Rev. Lett. 134, 011805 (2025)
- CRESST pulse-shape data: CRESST Collaboration, Eur. Phys. J. Plus 138, 100 (2023), arXiv:2211.00564 ;
  data description arXiv:2508.03078
- NEST 2.4.5, https://github.com/NESTCollaboration/nest
- Halo conventions: Baxter et al., Eur. Phys. J. C 81, 907 (2021); Helm form factor: Lewin & Smith,
  Astropart. Phys. 6, 87 (1996)

All measurements belong to the collaborations named above. This is an independent recast of their
public data, not an official result of any collaboration.

## Licence
Results, figures, notebook and text in this bundle: CC BY 4.0. Indigent programs: MIT.
The LZ event table is reproduced from HEPData under its terms; cite the LZ paper when using it.
