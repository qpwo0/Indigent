#!/bin/bash
# Fetches again the NICER recordings that were cut short. Works in 50 MB pieces and resumes after a dropped connection.
# Safe to run again, and safe to run beside download_data_4.command. An old file is replaced only by a fuller one.
cd "$(dirname "$0")" || exit 1
HEA=${HEA:-https://heasarc.gsfc.nasa.gov}; MAX=${MAX:-1200000000}; PIECE=${PIECE:-50000000}; WAIT=${WAIT:-15}
D=inputs/r4_nicer; mkdir -p "$D"
COUNT=$(sed -n "/<<'PERL'/,/^PERL\$/p" download_data_4.command | sed '1d;$d'); [ -z "$COUNT" ] && { echo "download_data_4.command must be in the same folder"; exit 1; }
photons() { gunzip -c "$1" 2>/dev/null | head -n 1 | sed -n 's/.*photons_read \([0-9]*\) of.*/\1/p'; }
size() { wc -c < "$1" | tr -d ' '; }
redo() { # name month obsid
  f="$D/$1_$3.csv.gz"; raw="$D/redo_$3.raw"; done="$D/redo_$3.done"; echo; echo "$1 $3"
  if [ -f "$done" ]; then echo "  already redone"; return; fi
  if [ "$(df -k . | tail -1 | awk '{print $4}')" -lt 5000000 ]; then echo "  less than 5 GB free, skipping"; return; fi
  u="$HEA/FTP/nicer/data/obs/$2/$3/xti/event_cl/"; x=""
  for t in 1 2 3 4 5; do x=$(curl -gfsSL --connect-timeout 30 --max-time 120 "$u" | grep -oE 'ni[0-9]+_0mpu7_cl\.evt(\.gz)?' | head -n 1); [ -n "$x" ] && break; sleep $WAIT; done
  if [ -z "$x" ]; then echo "  could not reach the folder, run this file again later"; return; fi
  touch "$raw"; tries=0; whole=0
  while :; do
    s=$(size "$raw"); [ "$s" -ge "$MAX" ] && break
    e=$((s+PIECE-1)); [ "$e" -ge "$MAX" ] && e=$((MAX-1))
    code=$(curl -gsL --connect-timeout 30 --max-time 1800 --speed-limit 2000 --speed-time 60 -r $s-$e -o "$raw.piece" -w '%{http_code}' "$u$x"); rc=$?
    if [ "$code" = 416 ]; then whole=1; break; fi
    if [ "$code" = 206 ] && [ -s "$raw.piece" ]; then # keep whatever arrived, even if the line dropped
      g=$(size "$raw.piece"); cat "$raw.piece" >> "$raw"; printf '\r  %d of at most %d MB ' $(((s+g)/1000000)) $((MAX/1000000))
      if [ $rc = 0 ]; then tries=0; [ "$g" -lt $((e-s+1)) ] && { whole=1; break; }; continue; fi
    fi
    tries=$((tries+1)); [ $tries -ge 40 ] && { rm -f "$raw.piece"; echo "  still dropping; run this file again to continue from here"; return; }
    printf '(line dropped, trying again) '; sleep $WAIT
  done
  rm -f "$raw.piece"; echo; echo "  counting photons, a few minutes ..."
  gunzip -c "$raw" 2>/dev/null | perl -e "$COUNT" | gzip > "$f.new"
  a=$(photons "$f"); b=$(photons "$f.new")
  if [ "${b:-0}" -gt "${a:-0}" ]; then mv "$f.new" "$f"; rm -f "$raw"; touch "$done"; echo "  ok: $b photons (before: ${a:-0})"
  else rm -f "$f.new"; echo "  no improvement (${b:-0} against ${a:-0}); kept the old file"; rm -f "$raw"; fi
}
redo MAXIJ1820+070 2018_03 1200120112
redo MAXIJ1820+070 2018_04 1200120130
redo CygX-1 2022_05 5100320103
echo; echo "Finished. You can close this window."
