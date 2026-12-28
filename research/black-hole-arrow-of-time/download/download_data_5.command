#!/bin/bash
# Round 5: TESS light curves of more steady (UX UMa) and fading (VY Scl) white dwarfs.
# Safe to run again: finished files are skipped.
cd "$(dirname "$0")" || exit 1
mkdir -p inputs/r5_whitedwarf 
F=inputs/failed_5.txt; : > "$F"; LOG=inputs/log_5.txt; ok=0; bad=0; none=0
HEA=${HEA:-https://heasarc.gsfc.nasa.gov}; API=${API:-https://mast.stsci.edu}; MAST=${MAST:-https://archive.stsci.edu}; CDS=${CDS:-https://cds.unistra.fr}
MINFREE=${MINFREE:-10000000}; NICERMAX=${NICERMAX:-1200000000}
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

# ---------- white dwarfs ----------
place() { # name -> "ra dec"
  q=$(echo "$1" | sed 's/+/%2B/g;s/ /+/g')
  j=$(curl -fsSL --connect-timeout 20 --max-time 60 "$CDS/cgi-bin/nph-sesame/-oI?$q" 2>/dev/null | awk '$1=="%J"{print $2" "$3; exit}')
  if [ -z "$j" ]; then
    rq='{"service":"Mast.Name.Lookup","params":{"input":"'"$1"'","format":"json"},"format":"json"}'
    r=$(curl -fsSL --connect-timeout 30 --max-time 90 "$API/api/v0/invoke" --data-urlencode "request=$rq" 2>/dev/null | tr ',{' '\n\n')
    a=$(echo "$r" | grep '"ra"' | head -n 1 | sed 's/.*: *//'); d=$(echo "$r" | grep '"decl"' | head -n 1 | sed 's/.*: *//'); [ -n "$a" ] && j="$a $d"
  fi
  echo "$j" | sed 's/+//g'
}
tess() { # filename-label name
  j=$(place "$2"); if [ -z "$j" ]; then fail "no position for $2"; return; fi
  rq='{"service":"Mast.Caom.Filtered.Position","format":"json","pagesize":500,"page":1,"params":{"columns":"*","filters":[{"paramName":"obs_collection","values":["TESS"]},{"paramName":"dataproduct_type","values":["timeseries"]}],"position":"'"${j% *}, ${j#* }, 0.004"'"}}'
  U=""; for t in 1 2 3 4 5 6; do U=$(curl -fsSL --connect-timeout 30 --max-time 180 "$API/api/v0/invoke" --data-urlencode "request=$rq" | sed 's#\\/#/#g' | grep -oE 'mast:TESS/product/tess[^"]*lc\.fits' | sort -u); [ -n "$U" ] && break; sleep ${WAIT:-5}; done
  if [ -z "$U" ]; then fail "no TESS files listed for $2"; return; fi
  n=0; for u in $(echo "$U" | grep 's_lc\.fits' | head -n 8) $(echo "$U" | grep 'fast-lc\.fits' | head -n 3); do get "$API/api/v0.1/Download/file/?uri=$u" "inputs/r5_whitedwarf/$1_${u##*/}" && n=$((n+1)); done
  echo "  $2: $n files"
}
kepler() { # label nine-digit-id : all one-minute light curves
  u="$MAST/pub/kepler/lightcurves/${2:0:4}/$2/"; n=0
  for x in $(links "$u" | grep '_slc\.fits$' | sort -u | head -n 40); do get "$u$x" "inputs/r4_kepler/$1_$x" && n=$((n+1)); done
  if [ $n = 0 ]; then fail "no Kepler files at $u"; else echo "  $1: $n files"; fi
}
echo "Steady stars (UX UMa type)"
tess IXVel "IX Vel"; tess RWSex "RW Sex"; tess V3885Sgr "V3885 Sgr"; tess AQMen "AQ Men"; tess RZGru "RZ Gru"; tess UXUMa "UX UMa"; tess UUAqr "UU Aqr"; tess V1315Aql "V1315 Aql"; tess V345Pav "V345 Pav"; tess GSPav "GS Pav"
echo "Fading stars (VY Scl type)"
tess BZCam "BZ Cam"; tess LQPeg "LQ Peg"; tess V794Aql "V794 Aql"; tess VYScl "VY Scl"; tess V442Oph "V442 Oph"; tess V380Oph "V380 Oph"; tess HVAnd "HV And"; tess LNUMa "LN UMa"; tess V425Cas "V425 Cas"; tess DWUMa "DW UMa"
echo; echo "Finished: $ok files ready, $bad failed (details in $F)."; du -sh inputs/r5_whitedwarf; echo "You can close this window."
