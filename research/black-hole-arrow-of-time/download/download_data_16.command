#!/bin/bash
# Round 16: XTE J1118+480, recordings never used here (late 2000 and the outburst of 2005). RXTE, NASA HEASARC. Small files.
# Safe to run again: finished files are skipped.
cd "$(dirname "$0")" || exit 1
mkdir -p inputs/r16_blackhole
F=inputs/failed_16.txt; : > "$F"; ok=0; bad=0; none=0; MINFREE=${MINFREE:-10000000}
HEA=${HEA:-https://heasarc.gsfc.nasa.gov}
fail() { bad=$((bad+1)); echo "$1" >> "$F"; echo "  FAIL $1"; }
room() { if [ "$(df -k . | tail -1 | awk '{print $4}')" -lt "$MINFREE" ]; then echo "  disk nearly full, skipping"; return 1; fi; }
get() { # url path
  if [ -s "$2" ]; then ok=$((ok+1)); return 0; fi
  room || return 1
  if curl -gfsSL --retry 3 --connect-timeout 30 --max-time 900 -o "$2.part" "$1" && [ -s "$2.part" ]; then mv "$2.part" "$2"; ok=$((ok+1)); return 0; fi
  rm -f "$2.part"; fail "$1"; return 1
}
links() { curl -gfsSL --retry 2 --connect-timeout 30 --max-time 120 "$1" 2>/dev/null | grep -o 'href="[^"?]*"' | sed 's/href="//;s/"//;s#/$##;s#.*/##' ; }
ao() { case $1 in 9*) echo $((9+${1:1:1}));; *) echo "${1:0:1}";; esac; }
std() { # folder name obsid
  p=${3%%-*}; u="$HEA/FTP/xte/data/archive/AO$(ao "$p")/P$p/$3/stdprod/"
  h=$(ls inputs/$1/$2_$3_xp*_n1.lc* 2>/dev/null | grep -v part | head -n 1); if [ -n "$h" ]; then ok=$((ok+1)); return 0; fi
  x=$(links "$u" | grep -E '^xp.*_n1\.lc(\.gz|\.Z)?$' | head -n 1)
  if [ -z "$x" ]; then none=$((none+1)); return 1; fi
  get "$u$x" "inputs/$1/$2_$3_$x"
}
L="50407-01-04-00 50407-01-05-05 50407-01-11-00 50407-01-12-00 50407-01-13-00 50407-01-13-01 50407-01-13-02 50407-01-14-00 50407-01-14-01 50407-01-14-02 50407-01-15-00 50407-01-16-00 50407-01-16-01 50407-01-17-00 50407-01-17-01 90011-01-01-00 90011-01-01-01 90011-01-01-02 90011-01-01-03 90011-01-01-04 90011-01-01-05 90011-01-01-06 90011-01-01-07 90011-01-01-08 90011-01-01-09 90011-01-01-10 90011-01-01-11 90011-01-01-12 90011-01-01-13 90111-01-01-00 90111-01-02-00 90111-01-02-01 90111-01-02-02 90111-01-02-03 90111-01-02-04 90111-01-02-06 90111-01-02-07 90111-01-02-09 90111-01-02-10 90111-01-02-11 90111-01-02-14 90111-01-02-15 90111-01-03-00 90111-01-03-01 90111-01-03-02 90111-01-03-03 90111-01-03-04 90111-01-03-05 90111-01-03-06 90111-01-03-07 90111-01-04-00 90111-01-04-01 90111-01-04-02 90111-01-04-03 90111-01-04-05 90111-01-05-00 90111-01-05-01 90111-01-06-00 90111-01-06-01 90111-01-07-00 92427-01-01-00"
T=$(echo $L | wc -w | tr -d " "); c=0
echo "XTE J1118+480: $T recordings, about 0.2 MB each"
for o in $L; do std r16_blackhole XTEJ1118+480 "$o"; c=$((c+1)); printf "\r  %d of %d looked at, %d files " $c $T $ok; done; echo
echo "Finished. Files: $ok. Without a light curve: $none. Failed: $bad (see $F)"
