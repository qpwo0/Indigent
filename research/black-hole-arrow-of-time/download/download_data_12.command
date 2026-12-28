#!/bin/bash
# Round 12: 32 objects never used in this project, to test the clock rule. RXTE, NASA HEASARC. Small files.
# Skips every recording already used. Safe to run again: finished files are skipped.
cd "$(dirname "$0")" || exit 1
mkdir -p inputs/r12_blackhole inputs/r12_neutronstar
F=inputs/failed_12.txt; : > "$F"; ok=0; bad=0; none=0; MINFREE=${MINFREE:-10000000}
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
USED=inputs/used_12.txt
ls inputs/blackhole inputs/blackhole2 inputs/blackhole3 inputs/r4_blackhole inputs/r6_same inputs/r6_newobjects inputs/neutronstar inputs/neutronstar3 inputs/r4_neutronstar 2>/dev/null | grep -oE '[0-9]{5}-[0-9]{2}-[0-9]{2}-[0-9]{2,3}' | sort -u > "$USED"; [ -s "$USED" ] || echo none > "$USED"
src() { # folder name ra dec count : evenly spread over the object's unused recordings
  A=""; for t in 1 2 3; do A=$(cone "$3" "$4"); [ -n "$A" ] && break; sleep ${WAIT:-10}; done
  if [ -z "$A" ]; then fail "no observation list for $2 (run this file again later)"; return; fi
  L=$(echo "$A" | sort -u | grep -vxF -f "$USED" | spread "$5")
  if [ -z "$L" ]; then fail "$2: the list came back but nothing was left to fetch"; return; fi
  :; g=0; c=0; T=$(echo "$L" | grep -c .)
  for o in $L; do std "$1" "$2" "$o" && g=$((g+1)); c=$((c+1)); printf '\r  %s: %d of %d looked at, %d recordings ' "$2" $c $T $g; done; echo
}
echo "New objects: 16 black holes (or candidates) and 16 neutron stars, up to 50 recordings each"
echo "1/32"; src r12_blackhole GRS1758-258 270.3012 -25.7433 50
echo "2/32"; src r12_blackhole 1E1740.7-2942 265.9785 -29.7452 50
echo "3/32"; src r12_blackhole 4U1630-47 248.5067 -47.3933 50
echo "4/32"; src r12_blackhole XTEJ1748-288 267.0213 -28.4738 50
echo "5/32"; src r12_blackhole XTEJ1856+053 284.1788 5.3094 50
echo "6/32"; src r12_blackhole GRS1739-278 265.6654 -27.7473 50
echo "7/32"; src r12_blackhole XTEJ2012+381 303.1571 38.1836 50
echo "8/32"; src r12_blackhole IGRJ17091-3624 257.2819 -36.4071 50
echo "9/32"; src r12_blackhole MAXIJ1836-194 278.9308 -19.3196 50
echo "10/32"; src r12_blackhole MAXIJ1543-564 235.8221 -56.4133 50
echo "11/32"; src r12_blackhole XTEJ1818-245 274.6017 -24.5383 50
echo "12/32"; src r12_blackhole XTEJ1652-453 253.0846 -45.3443 50
echo "13/32"; src r12_blackhole 4U1957+115 299.8504 11.7086 50
echo "14/32"; src r12_blackhole XTEJ1755-324 268.8692 -32.4775 50
echo "15/32"; src r12_blackhole SAXJ1711.6-3808 257.9046 -38.1183 50
echo "16/32"; src r12_blackhole SAXJ1819.3-2525 274.8402 -25.4072 50
echo "17/32"; src r12_neutronstar 4U1636-536 250.2313 -53.7514 50
echo "18/32"; src r12_neutronstar 4U1735-444 264.7429 -44.4500 50
echo "19/32"; src r12_neutronstar 4U1820-303 275.9186 -30.3611 50
echo "20/32"; src r12_neutronstar KS1731-260 263.5529 -26.0895 50
echo "21/32"; src r12_neutronstar 4U1702-429 256.5638 -43.0358 50
echo "22/32"; src r12_neutronstar 4U1915-05 289.6995 -5.2381 50
echo "23/32"; src r12_neutronstar SerX-1 279.9896 5.0358 50
echo "24/32"; src r12_neutronstar EXO1745-248 267.0217 -24.7797 50
echo "25/32"; src r12_neutronstar XTEJ1709-267 257.3765 -26.6555 50
echo "26/32"; src r12_neutronstar 4U1254-690 194.4048 -69.2886 50
echo "27/32"; src r12_neutronstar 4U1323-62 201.6504 -62.1361 50
echo "28/32"; src r12_neutronstar 4U0513-40 78.5273 -40.0436 50
echo "29/32"; src r12_neutronstar 4U1746-37 267.5529 -37.0522 50
echo "30/32"; src r12_neutronstar 4U1850-08 283.2703 -8.7057 50
echo "31/32"; src r12_neutronstar XTEJ1701-462 255.2436 -46.1857 50
echo "32/32"; src r12_neutronstar 4U1543-62 236.9776 -62.5698 50
[ $ok = 0 ] && { echo; echo "WARNING: nothing was downloaded. Please keep this window."; }
echo; echo "Finished: $ok recordings ready, $bad failed (details in $F), $none have no light curve (normal)."; du -sh inputs/r12_*; echo "You can close this window."
