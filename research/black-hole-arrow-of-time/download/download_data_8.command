#!/bin/bash
# Round 8: long-term brightness of six white dwarfs, from the AAVSO International Database (public, no login).
# Tests one small request first and says exactly what the site answered. Safe to run again: finished files are skipped.
cd "$(dirname "$0")" || exit 1
D=inputs/aavso; mkdir -p "$D"; LOG=inputs/log_8.txt; echo "started $(date)" > "$LOG"; ok=0; bad=0; rows=0
H=${H:-https://vsx.aavso.org/index.php}; UA="White-dwarf brightness study, personal research download"
ask() { # star fromjd tojd file -> 0 if a real table arrived
  why=""; code=$(curl -gsSL -A "$UA" -H "Accept: text/plain,text/csv,text/html,*/*" --connect-timeout 30 --max-time 600 -o "$4.part" -w '%{http_code}' "$H?view=api.delim&ident=$1&fromjd=$2.00000&tojd=$3.00000&delimiter=%40%40%40" 2>"$D/err.txt"); rc=$?
  first=$(head -c 200 "$4.part" 2>/dev/null | tr '\r\n' '  ' | LC_ALL=C tr -cd '[:print:]')
  if [ $rc = 0 ] && [ "$code" = 200 ]; then case "$first" in JD@@@*) mv "$4.part" "$4"; echo "$1 $2 ok" >> "$LOG"; return 0;; esac; fi
  why="site answer $code, curl $rc, $(head -c 150 "$D/err.txt" | tr '\n' ' ') starts: ${first:0:120}"; echo "$1 $2 $why" >> "$LOG"; rm -f "$4.part"; return 1
}
echo "Asking the AAVSO for one small piece first ..."
t="$D/test.txt"; good=0
for n in 1 2 3; do if ask KQ+Mon 2460000 2460365 "$t"; then good=1; break; fi; echo "  try $n: $why"; sleep ${WAIT:-20}; done
rm -f "$t"
if [ $good = 0 ]; then echo; echo "STOPPED: the site did not give the data. Nothing is wrong on your side. Please keep this window."; exit 1; fi
echo "  it works, fetching all six stars"
star() { # label name firstjd
  s=$3; miss=0
  while [ "$s" -lt 2461401 ]; do
    e=$((s+365)); [ "$e" -gt 2461401 ] && e=2461401; f="$D/$1_$s.txt"
    if [ -s "$f" ]; then ok=$((ok+1)); elif ask "$2" "$s" "$e" "$f" || { sleep ${WAIT:-10}; ask "$2" "$s" "$e" "$f"; }; then ok=$((ok+1)); sleep ${NAP:-2}; else bad=$((bad+1)); miss=$((miss+1)); fi
    s=$((s+365))
  done
  n=$(cat "$D/$1"_*.txt 2>/dev/null | grep -c '^[0-9]'); rows=$((rows+n)); echo "  $1: $n observations$([ $miss -gt 0 ] && echo ", $miss years missing")"
}
star MVLyr MV+Lyr 2454952; star V592Cas V592+Cas 2458300; star KQMon KQ+Mon 2458300; star V1193Ori V1193+Ori 2458300; star QUCar QU+Car 2458300; star AHMen AH+Men 2458300
rm -f "$D/err.txt"; echo; echo "Finished: $ok files ready, $bad not received (reasons in $LOG), $rows observations in all."; du -sh "$D"; echo "You can close this window."
