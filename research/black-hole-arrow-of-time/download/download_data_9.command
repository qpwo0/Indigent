#!/bin/bash
# Round 9: supermassive black holes at the right speed. Years-long X-ray light curves from the RXTE AGN Timing & Spectral Database (UC San Diego).
# Small text files. Safe to run again: finished files are skipped.
cd "$(dirname "$0")" || exit 1
D=inputs/r9_longterm; mkdir -p "$D/pages"; LOG=inputs/log_9.txt; echo "started $(date)" > "$LOG"; ok=0; bad=0; nolc=0
U=${U:-https://cass.ucsd.edu/~rxteagn}
UA="Long-term black hole light curves, personal research download"
grab() { code=$(curl -gsSL -A "$UA" --retry 2 --connect-timeout 30 --max-time 300 -o "$2.part" -w '%{http_code}' "$1" 2>"$D/err.txt"); if [ "$code" = 200 ] && [ -s "$2.part" ]; then mv "$2.part" "$2"; return 0; fi; echo "$1 answer $code $(head -c 120 "$D/err.txt" | tr '\n' ' ')" >> "$LOG"; rm -f "$2.part"; return 1; }
echo "Reading the list of objects ..."
if ! grab "$U/" "$D/pages/index.html"; then echo "STOPPED: the site did not answer ($code). Please keep this window."; exit 1; fi
hrefs() { LC_ALL=C tr '\r\n' '  ' < "$1" | LC_ALL=C grep -oiE 'href *= *"?[^" >]+' | sed -E 's/^[Hh][Rr][Ee][Ff] *= *"?//' ; }
L=$(hrefs "$D/pages/index.html" | sed -E 's#^https?://cass\.ucsd\.edu/~rxteagn/##; s#^\./##' | grep -E '^[^/:#?]+/[^/:#?]+$' | grep -vE '\.(gif|jpg|png|ps|gz)$' | sort -u)
N=$(echo "$L" | grep -c .); echo "  $N objects listed"; c=0
[ "$N" -lt 5 ] && { echo "STOPPED: the list looks different from what was expected. Please keep this window."; exit 1; }
for p in $L; do
  n=${p%%/*}; c=$((c+1)); s=$(echo "$n" | sed 's/[^A-Za-z0-9.+-]/_/g'); pg="$D/pages/$s.html"
  [ -s "$pg" ] || { grab "$U/$p" "$pg"; sleep ${NAP:-1}; }
  if [ -s "$pg" ]; then
    x=$(hrefs "$pg" | sed 's#.*/##' | grep -E '^F0210' | head -n 1)
    if [ -z "$x" ]; then nolc=$((nolc+1)); echo "$n no light curve on its page" >> "$LOG"
    elif [ -s "$D/$s.txt" ] || { grab "$U/$n/$x" "$D/$s.txt"; r=$?; sleep ${NAP:-1}; [ $r = 0 ]; }; then ok=$((ok+1)); else bad=$((bad+1)); fi
  else bad=$((bad+1)); fi
  printf '\r  %d of %d looked at, %d light curves ' $c $N $ok
done; echo
echo "Black hole masses ..."; for m in http://www.astro.gsu.edu/AGNmass/ https://www.astro.gsu.edu/AGNmass/; do grab "$m" "$D/pages/masses.html" && { echo "  ok"; break; }; done; [ -s "$D/pages/masses.html" ] || echo "  not available, they are taken from papers"
rm -f "$D/err.txt"; [ $ok = 0 ] && { echo; echo "WARNING: no light curves arrived. Please keep this window."; }
echo; echo "Finished: $ok light curves, $bad failed, $nolc objects without one (details in $LOG)."; du -sh "$D"; echo "You can close this window."
