#!/bin/bash
# Round 2: neutron stars, more black holes and fine-cadence young stars. Public data from NASA HEASARC and MAST.
# Safe to run again: finished files are skipped.
cd "$(dirname "$0")" || exit 1
mkdir -p inputs/neutronstar inputs/blackhole2 inputs/youngstar_fast
F=inputs/failed_2.txt; : > "$F"; ok=0; bad=0
HEA=${HEA:-https://heasarc.gsfc.nasa.gov}; API=${API:-https://mast.stsci.edu}; CDS=${CDS:-https://cds.unistra.fr}
fail() { bad=$((bad+1)); echo "$1" >> "$F"; echo "  FAIL $1"; }
get() { # url folder name
  f="inputs/$2/$3"
  if [ -s "$f" ]; then ok=$((ok+1)); return 0; fi
  if curl -gfsSL --retry 3 --connect-timeout 30 --max-time 900 -o "$f.part" "$1" && [ -s "$f.part" ]; then mv "$f.part" "$f"; ok=$((ok+1)); echo "  ok   $3"
  else rm -f "$f.part"; fail "$1"; return 1; fi
}
links() { curl -gfsSL --connect-timeout 30 --max-time 120 "$1" | grep -o 'href="[^"?]*"' | sed 's/href="//;s/"//' | grep -v '^/' ; }
ao() { case $1 in 9*) echo $((9+${1:1:1}));; *) echo "${1:0:1}";; esac; }
obs() { # folder name obsid : the 1/8-second PCA light curve of one observation
  p=${3%%-*}; u="$HEA/FTP/xte/data/archive/AO$(ao "$p")/P$p/$3/stdprod/"
  x=$(links "$u" | grep -E '^xp.*_n1\.lc(\.gz|\.Z)?$' | head -n 1)
  if [ -z "$x" ]; then echo "$u" >> "$F"; echo "  none $3"; return 1; fi
  get "$u$x" "$1" "$2_$3_$x"
}
find_obs() { # ra dec count : longest observations, from NASA's master catalogue
  q="SELECT TOP $3 obsid, exposure FROM public.xtemaster WHERE 1=CONTAINS(POINT('ICRS',ra,dec),CIRCLE('ICRS',$1,$2,0.2)) AND exposure>2000 ORDER BY exposure DESC"
  for fm in csv text/csv votable/td; do
    r=$(curl -fsSL --connect-timeout 30 --max-time 180 "$HEA/xamin/vo/tap/sync" --data-urlencode REQUEST=doQuery --data-urlencode LANG=ADQL --data-urlencode "FORMAT=$fm" --data-urlencode "QUERY=$q" | grep -oE '[0-9]{5}-[0-9]{2}-[0-9]{2}-[0-9]{2,3}[A-Z]?' | awk '!s[$0]++')
    if [ -n "$r" ]; then echo "$r"; return; fi
  done
}
star() { # folder name ra dec count fallback_proposal
  echo "  $2"; L=$(find_obs "$3" "$4" "$5")
  if [ -z "$L" ] && [ -n "$6" ]; then echo "    catalogue gave nothing, reading proposal $6"; L=$(links "$HEA/FTP/xte/data/archive/AO$(ao "$6")/P$6/" | grep "^$6-" | tr -d / | grep -vE '[A-Z]$' | sort | head -n "$5"); fi
  if [ -z "$L" ]; then fail "no observation list for $2"; return; fi
  for o in $L; do obs "$1" "$2" "$o"; done
}
echo "1/3 Neutron stars (RXTE, same instrument as the black holes)"
star neutronstar 1E1724-3045 261.888 -30.802 12 10090
star neutronstar SLX1735-269 264.571 -26.994 12 ""
star neutronstar GS1826-238 277.3675 -23.7969 12 30054
star neutronstar 4U1728-34 262.9892 -33.8347 12 10073
star neutronstar 4U0614+09 94.2804 9.1369 12 10095
echo "2/3 More black holes (RXTE)"
for o in 20181-01-01-01 20181-01-01-00 20181-01-02-00 20181-01-03-00 20183-01-01-00 20183-01-02-00 20183-01-02-01 20183-01-03-00 20183-01-04-00 20183-01-05-00 20183-01-06-00 20183-01-07-00; do obs blackhole2 GX339-4 $o; done
star blackhole2 XTEJ1118+480 169.5449 48.0367 12 ""
echo "3/3 Young stars that are pulling in gas (TESS, 2-minute and 20-second data)"
yso() { # name query ra dec
  echo "  $1"; j=$(curl -fsSL --connect-timeout 20 --max-time 60 "$CDS/cgi-bin/nph-sesame/-oI?$2" | awk '$1=="%J"{print $2" "$3; exit}')
  ra=${j% *}; de=${j#* }; if [ -z "$j" ]; then ra=$3; de=$4; fi; de=${de#+}
  rq='{"service":"Mast.Caom.Filtered.Position","format":"json","pagesize":500,"page":1,"params":{"columns":"*","filters":[{"paramName":"obs_collection","values":["TESS"]},{"paramName":"dataproduct_type","values":["timeseries"]}],"position":"'"$ra, $de, 0.004"'"}}'
  U=""; for t in 1 2 3 4 5 6; do U=$(curl -fsSL --connect-timeout 30 --max-time 180 "$API/api/v0/invoke" --data-urlencode "request=$rq" | sed 's#\\/#/#g' | grep -oE 'mast:TESS/product/tess[^"]*lc\.fits' | sort -u); [ -n "$U" ] && break; sleep 5; done
  if [ -z "$U" ]; then fail "no TESS files listed for $1"; return; fi
  for u in $(echo "$U" | grep 's_lc\.fits' | head -n 4) $(echo "$U" | grep 'fast-lc\.fits' | head -n 1); do get "$API/api/v0.1/Download/file/?&uri=$u" youngstar_fast "$1_${u##*/}"; done
}
yso TWHya "TW+Hya" 165.46628 -34.70473
yso BPTau "BP+Tau" 64.81598 29.10748
yso GMAur "GM+Aur" 73.79577 30.36651
yso RULup "RU+Lup" 239.17624 -37.82103
yso CWTau "CW+Tau" 63.57085 28.18271
yso CYTau "CY+Tau" 64.39053 28.34636
echo; for d in neutronstar blackhole2 youngstar_fast; do echo "$d: $(ls inputs/$d | wc -l | tr -d ' ') files"; done
echo "Finished: $ok files ready, $bad failed (details in $F)."; du -sh inputs; echo "You can close this window."
