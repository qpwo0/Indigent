#!/bin/bash
# Round 11: six black holes never used here, for the final test. Public data, NASA HEASARC. No account needed.
# Works in 50 MB pieces, resumes after a dropped connection, and skips what is finished. Safe to close and run again.
cd "$(dirname "$0")" || exit 1
HEA=${HEA:-https://heasarc.gsfc.nasa.gov}; MAX=${MAX:-900000000}; PIECE=${PIECE:-50000000}; WAIT=${WAIT:-10}
D=inputs/r11_nicer; mkdir -p "$D"; F=inputs/failed_11.txt; : > "$F"
COUNT=$(sed -n "/<<'PERL'/,/^PERL\$/p" download_data_4.command | sed '1d;$d'); [ -z "$COUNT" ] && { echo "download_data_4.command must be in the same folder"; exit 1; }
B="$HEA/FTP/nicer/data/obs"
page() { for t in 1 2 3 4; do p=$(curl -gfsL --connect-timeout 30 --max-time 180 "$1" 2>/dev/null); r=$?; [ $r = 0 ] && { echo "$p"; return; }; [ $r = 22 ] && return; sleep $WAIT; done; }
evt() { page "$B/$1/$2/xti/event_cl/" | grep -oE 'ni[0-9]+_0mpu7_cl\.evt(\.gz)?' | head -n 1; }
size() { wc -c < "$1" | tr -d ' '; }
take() { # name month obsid : 0 when the file is there
  f="$D/$1_$3.csv.gz"; raw="$D/$3.raw"; [ -s "$f" ] && { echo "  have $1 $3"; return 0; }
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
echo "Final test: six black holes this project has never used."
echo "1/6 MAXI J0637-430 (small files)";  upto MAXIJ0637-430 "2020_01" 4 2200950156 2200950157 2200950159 2200950155 2200950160
echo "2/6 MAXI J1727-203 (small files)";  upto MAXIJ1727-203 "2018_07 2018_08" 8 1200220127 1200220128 1200220129 1200220130 1200220131 1200220132 1200220133 1200220134 1200220135 1200220136 1200220137 1200220138
echo "3/6 AT2019wey";                     upto AT2019wey "2020_08" 5 3201710105 3201710107 3201710109 3201710111 3201710113 3201710115 3201710117
echo "4/6 EXO 1846-031";                  upto EXO1846-031 "2019_07 2019_08" 3 2200760101 2200760103 2200760104 2200760102
echo "5/6 MAXI J1535-571 (bright, large)"; upto MAXIJ1535-571 "2017_09" 2 1050360105 1050360106 1050360104
echo "6/6 MAXI J1631-479 (large)";        upto MAXIJ1631-479 "2019_01 2019_02" 2 1200500112 1200500114 1200500116 1200500118 1200500120
echo; echo "Finished: $(ls "$D"/*.csv.gz 2>/dev/null | wc -l | tr -d ' ') recordings ready."; [ -s "$F" ] && { echo "Not fetched:"; cat "$F"; }; echo "You can close this window."
