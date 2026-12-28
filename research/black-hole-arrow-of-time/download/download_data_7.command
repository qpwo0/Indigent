#!/bin/bash
# Round 7: supermassive black holes. X-ray light curves from ESA's XMM-Newton, ready-made by the mission.
# Source: NASA HEASARC copy of the archive, with ESA's own archive as a second try. Safe to run again: finished files are skipped.
cd "$(dirname "$0")" || exit 1
D=inputs/r7_supermassive; mkdir -p "$D"; F=inputs/failed_7.txt; : > "$F"; ok=0; none=0
HEA=${HEA:-https://heasarc.gsfc.nasa.gov}; ESA=${ESA:-https://nxsa.esac.esa.int}
names() { curl -gfsSL --retry 2 --connect-timeout 30 --max-time 120 "$1" 2>/dev/null | grep -oE 'P[0-9]{10}(PN|M1|M2)[SU][0-9]{3}SRCTSR[0-9A-F]?001\.(FTZ|FIT|fits)(\.gz)?' | sort -u; }
one() { # object obsid
  h=$(ls "$D"/$1_$2_* 2>/dev/null | grep -v part | head -n 1); if [ -n "$h" ]; then ok=$((ok+1)); return 0; fi
  u="$HEA/FTP/xmm/data/rev0/$2/PPS/"; g=0
  for x in $(names "$u"); do
    f="$D/$1_$2_$x"; if curl -gfsSL --retry 3 --connect-timeout 30 --max-time 600 -o "$f.part" "$u$x" && [ -s "$f.part" ]; then mv "$f.part" "$f"; g=1; else rm -f "$f.part"; fi
  done
  if [ $g = 0 ]; then # ESA sends one file or a small archive holding every light curve
    f="$D/$1_$2_ESA.tar"; if curl -gfsSL --retry 2 --connect-timeout 30 --max-time 900 -o "$f.part" "$ESA/nxsa-sl/servlet/data-action-aio?obsno=$2&name=SRCTSR&level=PPS" && [ "$(wc -c < "$f.part")" -gt 3000 ]; then mv "$f.part" "$f"; g=1; else rm -f "$f.part"; fi
  fi
  if [ $g = 1 ]; then ok=$((ok+1)); return 0; fi
  none=$((none+1)); echo "$1 $2" >> "$F"; return 1
}
obj() { # name obsids...
  n=$1; shift; c=0; k=0; t=$#
  for o in "$@"; do one "$n" "$o" && k=$((k+1)); c=$((c+1)); printf '\r  %s: %d of %d looked at, %d recordings ' "$n" $c $t $k; done; echo
}
echo "Supermassive black holes (XMM-Newton)"
obj IRAS13224-3809 0110890101 0673580101 0673580201 0673580301 0673580401 0780560101 0780561301 0780561401 0780561501 0780561601 0780561701 0792180101 0792180201 0792180301 0792180401 0792180501 0792180601
obj MCG-6-30-15 0111570101 0111570201 0029740101 0029740701 0029740801 0693781201 0693781301 0693781401
obj NGC4051 0109141401 0157560101 0606320101 0606320201 0606320301 0606320401 0606321301 0606321401 0606321501 0606321601 0606321701 0606321801 0606321901 0606322001 0606322101 0606322201 0606322301 0830430201 0830430801
obj Ark564 0006810101 0206400101 0670130201 0670130301 0670130401 0670130501 0670130601 0670130701 0670130801 0670130901
obj 1H0707-495 0110890201 0148010301 0506200201 0506200301 0506200401 0506200501 0511580101 0511580201 0511580301 0511580401 0554710801 0653510301 0653510401 0653510501 0653510601
[ $ok = 0 ] && { echo; echo "WARNING: nothing was downloaded. Please keep this window."; }
echo; echo "Finished: $ok recordings ready, $none not found (listed in $F)."; du -sh "$D"; echo "You can close this window."
