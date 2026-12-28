#!/bin/bash
# Round 14: recordings never used here, to settle 'flow or flares'. Public data, NASA HEASARC. No account needed.
# Works in 50 MB pieces, resumes after a dropped connection, and skips what is finished. Safe to close and run again.
cd "$(dirname "$0")" || exit 1
HEA=${HEA:-https://heasarc.gsfc.nasa.gov}; MAX=${MAX:-1200000000}; PIECE=${PIECE:-50000000}; WAIT=${WAIT:-10}
D=inputs/r14_nicer; mkdir -p "$D"; F=inputs/failed_14.txt; : > "$F"
COUNT=$(sed -n "/<<'PERL'/,/^PERL\$/p" download_data_4.command | sed '1d;$d'); [ -z "$COUNT" ] && { echo "download_data_4.command must be in the same folder"; exit 1; }
B="$HEA/FTP/nicer/data/obs"
page() { for t in 1 2 3 4; do p=$(curl -gfsL --connect-timeout 30 --max-time 180 "$1" 2>/dev/null); r=$?; [ $r = 0 ] && { echo "$p"; return; }; [ $r = 22 ] && return; sleep $WAIT; done; }
evt() { page "$B/$1/$2/xti/event_cl/" | grep -oE 'ni[0-9]+_0mpu7_cl\.evt(\.gz)?' | head -n 1; }
size() { wc -c < "$1" | tr -d ' '; }
take() { # name month obsid : 0 when the file is there
  f="$D/$1_$3.csv.gz"; raw="$D/$3.raw"; [ -s "$f" ] && { echo "  have $1 $3"; return 0; }
  ls inputs/*nicer/*_"$3".csv.gz >/dev/null 2>&1 && { echo "  already have $3"; return 1; };
  if [ "$(df -k . | tail -1 | awk '{print $4}')" -lt "${MINFREE:-5000000}" ]; then echo "  less than 5 GB free, stopping here"; return 1; fi
  x=$(evt "$2" "$3"); [ -z "$x" ] && return 1
  echo "  $1 $3"; u="$B/$2/$3/xti/event_cl/$x"; touch "$raw"; tries=0
  while :; do
    s=$(size "$raw"); [ "$s" -ge "$MAX" ] && break
    e=$((s+PIECE-1)); [ "$e" -ge "$MAX" ] && e=$((MAX-1))
    code=$(curl -gsL --connect-timeout 30 --max-time 1800 --speed-limit 2000 --speed-time 60 -r $s-$e -o "$raw.piece" -w '%{http_code}' "$u"); rc=$?
    [ "$code" = 416 ] && break
    if [ "$code" = 206 ] && [ -s "$raw.piece" ]; then
      g=$(size "$raw.piece"); cat "$raw.piece" >> "$raw"; printf '\r    %d MB (at most %d) ' $(((s+g)/1000000)) $((MAX/1000000))
      if [ $rc = 0 ]; then tries=0; [ "$g" -lt $((e-s+1)) ] && break; continue; fi
    fi
    tries=$((tries+1)); [ $tries -ge 30 ] && { rm -f "$raw.piece"; echo "  still dropping; run this file again to continue"; echo "$1 $3 dropped" >> "$F"; return 1; }
    printf '(trying again) '; sleep $WAIT
  done
  rm -f "$raw.piece"; echo; echo "    counting photons ..."
  gunzip -c "$raw" 2>/dev/null | perl -e "$COUNT" | gzip > "$f.new"
  if [ "$(gunzip -c "$f.new" | head -n 5 | wc -l)" -gt 3 ]; then mv "$f.new" "$f"; rm -f "$raw"; echo "    ok $(gunzip -c "$f" | head -n 1 | sed 's/.*photons_read/photons/;s/ bands.*//')"; return 0; fi
  rm -f "$f.new" "$raw"; echo "    empty, skipped"; echo "$1 $3 empty" >> "$F"; return 1
}
named() { n=$1; mo=$2; shift 2; for o in "$@"; do take "$n" "$mo" "$o" || echo "$n $o" >> "$F"; done; }
longest() { # name, how many, start of the recording number, months : the biggest recordings of that object
  n=$1; k=$2; pre=$3; shift 3; L="$D/list_$pre.txt"
  if [ ! -s "$L" ]; then : > "$L.part"; echo "  looking through the archive for $n $pre ..."
    for mo in "$@"; do for o in $(page "$B/$mo/" | grep -oE "href=\"$pre[0-9]+" | sed 's/href="//' | sort -u); do
      x=$(evt "$mo" "$o"); [ -z "$x" ] && continue
      z=$(curl -gsIL --connect-timeout 30 --max-time 60 "$B/$mo/$o/xti/event_cl/$x" | tr -d '\r' | awk 'tolower($1)=="content-length:"{v=$2} END{print v+0}'); echo "$z $mo $o" >> "$L.part"; printf '.'
    done; done; echo; sort -rn "$L.part" > "$L"; rm -f "$L.part"; fi
  [ -s "$L" ] || { echo "  nothing found for $n $pre"; echo "$n $pre none" >> "$F"; rm -f "$L"; return; }
  j=0; while read -r z mo o; do [ $j -ge $k ] && break; ls inputs/r4_nicer/*_"$o".csv.gz >/dev/null 2>&1 && continue; take "$n" "$mo" "$o" </dev/null && j=$((j+1)); done < "$L"
}
upto() { # name months how-many obsids... : in this order, until enough are here; a missing one is not an error
  n=$1; ms=$2; k=$3; shift 3; j=0
  for o in "$@"; do [ $j -ge $k ] && break; got=1; for mo in $ms; do if take "$n" "$mo" "$o"; then got=0; break; fi; done; [ $got = 0 ] && j=$((j+1)); done
  [ $j -lt $k ] && echo "$n: $j of $k" >> "$F"
}
echo "Flow or flares: more recordings, in case download 13 gives too few. Run it AFTER number 13 has finished."
echo "1/2 MAXI J1820+070";  upto MAXIJ1820+070 "2018_03 2018_04 2018_05 2018_06" 8 1200120109 1200120111 1200120115 1200120120 1200120124 1200120127 1200120132 1200120135 1200120138 1200120140 1200120145 1200120148 1200120150 1200120152 1200120154
echo "2/2 GX 339-4";        upto GX339-4 "2021_01 2021_02 2021_03" 6 3558011305 3558011403 3558011404 3558011502 3558011204 3558011104 3133010120 3133010123 3133010124 3133010125 3133010119 3133010118
echo; echo "Finished: $(ls "$D"/*.csv.gz 2>/dev/null | wc -l | tr -d ' ') recordings ready."; [ -s "$F" ] && { echo "Not fetched:"; cat "$F"; }; echo "You can close this window."
