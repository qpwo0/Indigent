#!/bin/bash
# Downloads public light curves (NASA HEASARC, MAST, NOAA) into ./inputs. Safe to run again: finished files are skipped.
cd "$(dirname "$0")" || exit 1
mkdir -p inputs/blackhole inputs/whitedwarf inputs/youngstar inputs/sun
KEP="kplr008153411-2012179063303_slc.fits kplr008153411-2012211050319_slc.fits kplr008153411-2012242122129_slc.fits kplr008153411-2012277125453_slc.fits kplr008153411-2012310112549_slc.fits kplr008153411-2012341132017_slc.fits kplr008153411-2013011073258_slc.fits kplr008153411-2013017113907_slc.fits kplr008153411-2013065031647_slc.fits kplr008153411-2013098041711_slc.fits kplr008153411-2013121191144_slc.fits kplr008153411-2013131215648_slc.fits kplr007446357-2013011073258_slc.fits kplr007446357-2013017113907_slc.fits kplr007446357-2013065031647_slc.fits kplr007446357-2013098041711_slc.fits kplr007446357-2013121191144_slc.fits kplr007446357-2013131215648_slc.fits kplr008751494-2010111051353_slc.fits kplr008751494-2010140023957_slc.fits kplr008751494-2010174090439_slc.fits kplr008751494-2013017113907_slc.fits kplr008751494-2013065031647_slc.fits kplr008751494-2013098041711_slc.fits "
ok=0; bad=0; : > inputs/failed.txt
HEA=${HEA:-https://heasarc.gsfc.nasa.gov}; MAST=${MAST:-https://archive.stsci.edu}; API=${API:-https://mast.stsci.edu}
get() { # url folder name
  f="inputs/$2/$3"
  if [ -s "$f" ]; then ok=$((ok+1)); return; fi
  if curl -gfsSL --retry 3 --connect-timeout 30 -o "$f.part" "$1"; then mv "$f.part" "$f"; ok=$((ok+1)); echo "  ok   $3"
  else rm -f "$f.part"; bad=$((bad+1)); echo "$1" >> inputs/failed.txt; echo "  FAIL $1"; fi
}
links() { curl -gfsSL --connect-timeout 30 "$1" | grep -o 'href="[^"?]*"' | sed 's/href="//;s/"//' | grep -v '^/' ; }
echo "1/4 Black holes (NASA HEASARC, RXTE)"
T=$HEA/docs/xte/SOF/TOO
for n in d144_0.125s_lc1 d144_0.125s_lc2 d144_1sec_lc1 d144_1sec_lc2 d151_1sec_lc1 d151_1sec_lc2 d156_1sec_lc d169_1sec_lc1 d169_1sec_lc2 d225_1sec_lc1 d225_1sec_lc2; do get "$T/CygX-1/CygX-1_$n.dat" blackhole "CygX-1_$n.dat"; done
for n in d201_1sec_lc2 d201_1sec_lc3 d281_1sec_lc2 d281_1sec_lc3 d281_1sec_lc4 d287_1sec_lc1 d287_1sec_lc2 d287_1sec_lc3 d289_1sec_lc1 d289_1sec_lc2 d289_1sec_lc3 d289_1sec_lc5 d289_1sec_lc7 d303_1sec_lc1 d303_1sec_lc2; do get "$T/GRS1915/GRS1915_$n.dat" blackhole "GRS1915_$n.dat"; done
echo "    long recordings from the RXTE archive"
rx() { # proposal name max_observations : standard-product light curves
  P="$HEA/FTP/xte/data/archive/AO1/P$1/"; L=$(links "$P" | grep "^$1-" | sort | head -n "$3")
  if [ -z "$L" ]; then bad=$((bad+1)); echo "$P" >> inputs/failed.txt; echo "  FAIL listing $P"; fi
  for o in $L; do o=${o%/}; for x in $(links "$P$o/stdprod/" | grep -E '1[a-z]?\.lc(\.gz|\.Z)?$'); do get "$P$o/stdprod/$x" blackhole "$2_${o}_$x"; done; done
}
rx 10236 CygX-1 12
rx 10408 GRS1915 25
echo "2/4 White dwarfs (Kepler, one-minute data, about 100 MB)"
for x in $KEP; do k=${x:4:9}; get "$MAST/pub/kepler/lightcurves/${k:0:4}/$k/$x" whitedwarf "$x"; done
echo "3/4 Young stars (K2, 30-minute data)"
for e in 204181799 204395393 204830786 204908189 205110000; do n=hlsp_k2sff_k2_lightcurve_$e-c02_kepler_v1_llc.fits; get "$API/api/v0.1/Download/file/?&uri=mast:HLSP/k2sff/c02/${e:0:4}00000/${e:4:5}/$n" youngstar "$n"; done
echo "4/4 The Sun: already in your Downloads folder, nothing to fetch"
echo; echo "Finished: $ok files ready, $bad failed (see inputs/failed.txt)."; du -sh inputs; echo "You can close this window."
