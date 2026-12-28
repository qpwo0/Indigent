#!/bin/bash
# Round 6: fresh RXTE recordings to test whether the arrow of time follows the state of a black hole. NASA HEASARC.
# Skips every recording already used. Safe to run again: finished files are skipped.
cd "$(dirname "$0")" || exit 1
mkdir -p inputs/r6_same inputs/r6_newobjects
F=inputs/failed_6.txt; : > "$F"; ok=0; bad=0; none=0; MINFREE=${MINFREE:-10000000}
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
prop() { links "$HEA/FTP/xte/data/archive/AO$(ao "$1")/P$1/" | grep -E "^$1-[0-9]{2}-[0-9]{2,3}-[0-9]{2,3}$"; }
cone() { curl -gfsSL --connect-timeout 30 --max-time 180 "$HEA/xamin/vo/cone?showoffsets&table=xtemaster&RA=$1&DEC=$2&SR=0.2" 2>/dev/null | LC_ALL=C grep -aoE '[0-9]{5}-[0-9]{2}-[0-9]{2}-[0-9]{2,3}[A-Z]?' | grep -vE '[A-Z]$'; }
spread() { sort -u | awk -v n="$1" '{a[NR]=$0} END{if(NR<=n){for(i=1;i<=NR;i++)print a[i]}else for(i=0;i<n;i++)print a[int(i*NR/n)+1]}'; }
USED=inputs/used_6.txt
ls inputs/blackhole inputs/blackhole2 inputs/blackhole3 inputs/r4_blackhole 2>/dev/null | grep -oE '[0-9]{5}-[0-9]{2}-[0-9]{2}-[0-9]{2,3}' | sort -u > "$USED"; [ -s "$USED" ] || echo none > "$USED"
src() { # folder name ra dec count : evenly spread over the object's unused recordings
  A=""; for t in 1 2 3; do A=$(cone "$3" "$4"); [ -n "$A" ] && break; sleep ${WAIT:-10}; done
  if [ -z "$A" ]; then fail "no observation list for $2 (run this file again later)"; return; fi
  L=$(echo "$A" | sort -u | grep -vxF -f "$USED" | spread "$5")
  if [ -z "$L" ]; then fail "$2: the list came back but nothing was left to fetch"; return; fi
  :; g=0; c=0; T=$(echo "$L" | grep -c .)
  for o in $L; do std "$1" "$2" "$o" && g=$((g+1)); c=$((c+1)); printf '\r  %s: %d of %d looked at, %d recordings ' "$2" $c $T $g; done; echo
}
echo "1/2 New recordings of black holes already studied"
src r6_same GX339-4 255.7058 -48.7897 160
src r6_same SwiftJ1753.5-0127 268.368 -1.4525 160
src r6_same CygX-1 299.5903 35.2016 160
src r6_same H1743-322 266.565 -32.2335 120
echo "2/2 Black holes never used before"
src r6_newobjects XTEJ1550-564 237.7446 -56.4767 160
src r6_newobjects XTEJ1859+226 284.673 22.6584 100
src r6_newobjects MAXIJ1659-152 254.7571 -15.2581 70
src r6_newobjects 4U1543-47 236.7857 -47.6692 80
src r6_newobjects XTEJ1720-318 259.9958 -31.7503 70
src r6_newobjects XTEJ1817-330 274.4314 -33.0188 80
src r6_newobjects XTEJ1908+094 287.2213 9.3847 50
src r6_newobjects SwiftJ1842.5-1124 280.5726 -11.4178 40
[ $ok = 0 ] && { echo; echo "WARNING: nothing was downloaded. Please keep this window."; }
echo; echo "Finished: $ok recordings ready, $bad failed (details in $F), $none have no light curve (normal)."; du -sh inputs/r6_*; echo "You can close this window."
