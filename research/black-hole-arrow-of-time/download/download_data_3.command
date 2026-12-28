#!/bin/bash
# Round 3: NICER disc-versus-hot-gas data, energy-split recordings (waves or flares?) and two more neutron stars. Public RXTE data from NASA HEASARC.
# Safe to run again: finished files are skipped. Stops by itself at about 10 GB or if the disk drops under 10 GB free.
cd "$(dirname "$0")" || exit 1
mkdir -p inputs/nicer inputs/energy inputs/neutronstar3 inputs/blackhole3
F=inputs/failed_3.txt; : > "$F"; LOG=inputs/modes_3.txt; ok=0; bad=0
HEA=${HEA:-https://heasarc.gsfc.nasa.gov}; CAP=${CAP:-10000000}; MINFREE=${MINFREE:-10000000}
fail() { bad=$((bad+1)); echo "$1" >> "$F"; echo "  FAIL $1"; }
room() {
  if [ "$(du -skc inputs/energy inputs/nicer | tail -1 | cut -f1)" -gt "$CAP" ]; then echo "  size limit reached, skipping the rest"; return 1; fi
  if [ "$(df -k . | tail -1 | awk '{print $4}')" -lt "$MINFREE" ]; then echo "  disk nearly full, skipping the rest"; return 1; fi
}
get() { # url path
  if [ -s "$2" ]; then ok=$((ok+1)); return 0; fi
  if curl -gfsSL --retry 3 --connect-timeout 30 --max-time 1800 -o "$2.part" "$1" && [ -s "$2.part" ]; then mv "$2.part" "$2"; ok=$((ok+1)); return 0; fi
  rm -f "$2.part"; fail "$1"; return 1
}
links() { curl -gfsSL --connect-timeout 30 --max-time 120 "$1" | grep -o 'href="[^"?]*"' | sed 's/href="//;s/"//' | grep -v '^/' ; }
ao() { case $1 in 9*) echo $((9+${1:1:1}));; *) echo "${1:0:1}";; esac; }
base() { p=${1%%-*}; echo "$HEA/FTP/xte/data/archive/AO$(ao "$p")/P$p/$1"; }
std() { # folder name obsid : 1/8-second light curve
  x=$(links "$(base "$3")/stdprod/" | grep -E '^xp.*_n1\.lc(\.gz|\.Z)?$' | head -n 1)
  [ -z "$x" ] && return 1
  get "$(base "$3")/stdprod/$x" "inputs/$1/$2_$3_$x" && echo "  ok   $2 $3"
}
energy() { # name obsid : every energy-split science file of one observation
  room || return
  u="$(base "$2")/pca/"; L=$(links "$u" | grep '^FS' | grep -vE '^FS(46|4a)' )
  if [ -z "$L" ]; then fail "no science files at $u"; return; fi
  d="inputs/energy/$1_$2"; mkdir -p "$d"; echo "  $1 $2"
  for x in $L; do
    if [ -s "$d/$x" ]; then ok=$((ok+1)); continue; fi
    m=$(curl -gfsL --connect-timeout 30 --max-time 120 -r 0-80000 "$u$x" | gunzip -c 2>/dev/null | LC_ALL=C tr '\0' ' ' | LC_ALL=C fold -w 80 | LC_ALL=C grep -a '^DATAMODE' | head -n 1 | cut -d"'" -f2 | tr -d ' ')
    case "$m" in
      CB_*|D_*|TLA*|F_*|P_*|Standard*) echo "$1 $2 $x $m skipped" >> "$LOG"; continue;;
    esac
    room || return
    if get "$u$x" "$d/$x"; then s=$(du -k "$d/$x" | cut -f1); echo "    ok $x  ${m:-mode unknown}  $((s/1024)) MB"; echo "$1 $2 $x ${m:-unknown} ${s}KB" >> "$LOG"; fi
  done
}
biggest() { # folder name count : observations with the largest light curves
  ls -S inputs/$1/$2_* 2>/dev/null | head -n "$3" | sed "s#.*/$2_##;s#_xp.*##"
}
cone() { # name ra dec : observation numbers from NASA's catalogue
  c="inputs/catalogue_$1.xml"; curl -gfsSL --connect-timeout 30 --max-time 180 -o "$c" "$HEA/xamin/vo/cone?showoffsets&table=xtemaster&RA=$2&DEC=$3&SR=0.2"
  [ -f "$c" ] && LC_ALL=C grep -aoE '[0-9]{5}-[0-9]{2}-[0-9]{2}-[0-9]{2,3}[A-Z]?' "$c" | grep -vE '[A-Z]$' | sort -u
}
nicer() { # name obsid months... : cleaned photon list (time and energy of every photon), first 900 MB at most
  n=$1; o=$2; shift 2; f="inputs/nicer/${n}_${o}_cl.evt.gz"
  if [ -s "$f" ]; then ok=$((ok+1)); echo "  have $n $o"; return; fi
  room || return
  for mo in "$@"; do
    u="$HEA/FTP/nicer/data/obs/$mo/$o/xti/event_cl/"; x=$(links "$u" | grep -E '_0mpu7_cl\.evt(\.gz)?$' | head -n 1)
    [ -z "$x" ] && continue
    if curl -gfL --progress-bar --retry 3 --connect-timeout 30 --max-time 7200 -r 0-900000000 -o "$f.part" "$u$x" && [ -s "$f.part" ]; then mv "$f.part" "$f"; ok=$((ok+1)); echo "  ok   $n $o ($mo) $(du -m "$f" | cut -f1) MB"; echo "$n $o $mo $x" >> "$LOG"
    else rm -f "$f.part"; fail "$u$x"; fi
    return
  done
  fail "NICER $n $o not found in months $*"
}
echo "1/5 NICER: cool disc and hot gas seen separately (the deciding data)"
for o in 0050340105 0050340106 0050340107 0050340108 0050340109; do nicer AqlX-1 $o 2017_06 2017_07; done
nicer GX339-4 3133010101 2021_01
nicer MAXIJ1820+070 1200120106 2018_03
nicer CygX-1 2636010101 2019_03 2019_04 2019_05 2019_06 2019_07 2019_08 2019_09 2019_10 2019_11 2019_12 2020_01 2020_02 2020_03 2020_04 2020_05 2020_06
echo "2/5 New neutron star GS 1826-238"
P=$HEA/FTP/xte/data/archive/AO3/P30054/; L=$(links "$P" | tr -d / | grep -E '^30054-04-[0-9]{2}-[0-9]{2,3}$' | sort | head -n 25)
for o in ${L:-30054-04-02-01 30054-04-02-02 30054-04-03-02}; do std neutronstar3 GS1826-238 $o; done
echo "3/5 New neutron star SLX 1735-269 and black hole XTE J1118+480"
L=$(cone SLX1735-269 264.571 -26.994 | head -n 40); [ -z "$L" ] && fail "no observation list for SLX1735-269"
for o in $L; do std neutronstar3 SLX1735-269 $o; done
L=$(cone XTEJ1118+480 169.5449 48.0367 | head -n 40); [ -z "$L" ] && fail "no observation list for XTEJ1118+480"
for o in $L; do std blackhole3 XTEJ1118+480 $o; done
echo "4/5 Energy-split recordings of the objects already studied (the big part)"
for o in 10236-01-01-00 10236-01-01-000 10236-01-01-02; do energy CygX-1 $o; done
for o in 10090-01-01-000 10090-01-01-001 10090-01-01-00 10090-01-01-022; do energy 1E1724-3045 $o; done
for o in 20181-01-02-00 20181-01-03-00 20183-01-01-00 20183-01-02-01; do energy GX339-4 $o; done
echo "5/5 Energy-split recordings of the new objects"
for o in $(biggest neutronstar3 GS1826-238 4); do energy GS1826-238 $o; done
for o in $(biggest neutronstar3 SLX1735-269 4); do energy SLX1735-269 $o; done
for o in $(biggest blackhole3 XTEJ1118+480 3); do energy XTEJ1118+480 $o; done
echo; echo "Finished: $ok files ready, $bad failed (details in $F)."; du -sh inputs/nicer inputs/energy; echo "You can close this window."
