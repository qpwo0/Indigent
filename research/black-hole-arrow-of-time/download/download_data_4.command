#!/bin/bash
# Round 4: public data for the weak spots. NASA HEASARC (RXTE, NICER) and MAST (TESS, Kepler).
# Safe to run again: finished files are skipped. The small, important parts come first; NICER is last and slow.
cd "$(dirname "$0")" || exit 1
mkdir -p inputs/r4_whitedwarf inputs/r4_kepler inputs/r4_blackhole inputs/r4_neutronstar inputs/r4_nicer
F=inputs/failed_4.txt; : > "$F"; LOG=inputs/log_4.txt; ok=0; bad=0; none=0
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
  n=0; for u in $(echo "$U" | grep 's_lc\.fits' | head -n 8) $(echo "$U" | grep 'fast-lc\.fits' | head -n 3); do get "$API/api/v0.1/Download/file/?uri=$u" "inputs/r4_whitedwarf/$1_${u##*/}" && n=$((n+1)); done
  echo "  $2: $n files"
}
kepler() { # label nine-digit-id : all one-minute light curves
  u="$MAST/pub/kepler/lightcurves/${2:0:4}/$2/"; n=0
  for x in $(links "$u" | grep '_slc\.fits$' | sort -u | head -n 40); do get "$u$x" "inputs/r4_kepler/$1_$x" && n=$((n+1)); done
  if [ $n = 0 ]; then fail "no Kepler files at $u"; else echo "  $1: $n files"; fi
}
echo "1/4 White dwarfs (TESS and Kepler): is MV Lyrae the exception?"
tess TTAri "TT Ari"; tess KRAur "KR Aur"; tess V592Cas "V592 Cas"; tess V751Cyg "V751 Cyg"; tess V795Her "V795 Her"
tess BBDor "BB Dor"; tess AHMen "AH Men"; tess QUCar "QU Car"; tess V504Cen "V504 Cen"; tess V704And "V704 And"
tess KQMon "KQ Mon"; tess V1193Ori "V1193 Ori"; tess HS0506 "HS 0506+7725"; tess TIC92167387 "TIC 92167387"; tess MVLyr "MV Lyr"
kepler V1504Cyg 007446357; kepler KIC8751494 008751494; kepler V344Lyr 007659570

# ---------- RXTE 1/8-second light curves ----------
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
src() { # folder name ra dec count proposals... : evenly spread over the object's recordings
  f=$1; nm=$2; ra=$3; de=$4; n=$5; shift 5; A=$(cone "$ra" "$de"); L=""
  for p in "$@"; do K=$(echo "$A" | grep "^$p-"); [ -z "$K" ] && [ -z "$A" ] && K=$(prop "$p"); L="$L
$K"; done
  L=$(echo "$L" | grep . | spread "$n"); [ -z "$L" ] && L=$(echo "$A" | grep . | spread "$n")
  if [ -z "$L" ]; then fail "no observation list for $nm"; return; fi
  g=0; for o in $L; do std "$f" "$nm" "$o" && g=$((g+1)); done; echo "  $nm: $g recordings"
}
echo "2/4 Black holes (RXTE): new objects, and more of the uncertain ones"
g=0; for o in 10258-01-01-00 10258-01-04-00 10408-01-22-01 10408-01-22-02 10408-01-23-00 10408-01-24-00 20402-01-04-00 20402-01-05-00 20402-01-07-00 20402-01-15-00 20402-01-49-00 20402-01-51-00 30703-01-14-00 30703-01-20-00 30402-01-17-00 30703-01-35-00 40703-01-01-00 50405-01-03-00; do std r4_blackhole GRS1915+105 $o && g=$((g+1)); done; echo "  GRS1915+105: $g recordings"
src r4_blackhole SwiftJ1753.5-0127 268.368 -1.4525 60 91094 91423 92404 93105
src r4_blackhole GS1354-64 209.541 -64.7347 20 20431
src r4_blackhole GROJ1655-40 253.5006 -39.8458 40 90058 90428 90704 91404 91702 91704
src r4_blackhole GX339-4 255.7058 -48.7897 80 70109 40108 92035 92052 95409
src r4_blackhole XTEJ1752-223 268.063 -22.342 40 94044 94331 95360
src r4_blackhole XTEJ1650-500 252.504 -49.9617 40 60113
src r4_blackhole H1743-322 266.565 -32.2335 50
echo "3/4 Neutron stars (RXTE)"
src r4_neutronstar GS1826-238 277.3675 -23.7969 60
src r4_neutronstar 1E1724-3045 261.888 -30.802 40
src r4_neutronstar 4U1812-12 273.776 -12.097 40
src r4_neutronstar 4U1608-52 243.179 -52.4231 60
src r4_neutronstar 4U1705-44 257.227 -44.102 60
src r4_neutronstar AqlX-1 287.8169 0.585 60

# ---------- NICER: counted while it downloads, so the disk stays free ----------
read -r -d '' COUNT <<'PERL'
use strict; binmode STDIN; my ($w,$n,$tf,$ext)=(0,0,0,''); my (%tt,%fm);
sub rd { my $l=shift; my $b=''; while(length($b)<$l){ my $r=read(STDIN,my $x,$l-length($b)); last unless $r; $b.=$x } return $b }
while(1){ my %h; my $end=0;
  while(!$end){ my $b=rd(2880); exit 1 if length($b)<2880; for my $i (0..35){ my $c=substr($b,80*$i,80); if($c=~/^END\s*$/){$end=1;last} if($c=~/^([A-Z0-9_-]+)\s*=\s*(?:'([^']*)'|([^\/ ]+))/){ my ($kk,$v)=($1,defined $2?$2:$3); $v=~s/\s+$//; $h{$kk}=$v } } }
  if(($h{EXTNAME}||'') eq 'EVENTS'){ my $o=0; my %z=(L=>1,B=>1,I=>2,J=>4,K=>8,E=>4,D=>8,A=>1); my %off;
    for my $i (1..$h{TFIELDS}){ my ($r,$t)=$h{"TFORM$i"}=~/^(\d*)([A-Z])/; $r=1 if $r eq ''; $off{$h{"TTYPE$i"}}=$o; $o+= $t eq 'X' ? int(($r+7)/8) : $r*$z{$t} }
    my $W=$h{NAXIS1}; die "row size" unless $o==$W; my ($a,$p)=($off{TIME},$off{PI}); die "columns" unless defined $a && defined $p;
    my $T= $a<$p ? "(x$a d> x".($p-$a-8)." n x".($W-$p-2).")*" : "(x$p n x".($a-$p-2)." d> x".($W-$a-8).")*"; my $first=$a<$p;
    my (%c,$t0); my $N=$h{NAXIS2}; my $got=0; my $key=-1; my @k=(0,0,0); my $fl=sub{ if($key>=0){ my $e=$c{$key}||=[0,0,0]; $e->[$_]+=$k[$_] for 0..2 } @k=(0,0,0) };
    while($got<$N){ my $m=$N-$got; $m=8192 if $m>8192; my $b=rd($m*$W); my $q=int(length($b)/$W); last unless $q; my @v=unpack($T,substr($b,0,$q*$W));
      for(my $i=0;$i<@v;$i+=2){ my ($t,$e)=$first?($v[$i],$v[$i+1]):($v[$i+1],$v[$i]); next if $e<50||$e>=1000; $t0=int($t) unless defined $t0; my $x=int(($t-$t0)*64+64)-64; if($x!=$key){ $fl->(); $key=$x } $k[$e<100?0:$e<200?1:2]++ }
      $got+=$q; last if $q<$m }
    $fl->(); print "# start_met ".($t0||0)." step_s 0.015625 photons_read $got of $N bands_keV 0.5-1 1-2 2-10\nbin,soft,mid,hard\n"; print "$_,".join(',',@{$c{$_}})."\n" for sort {$a<=>$b} keys %c; exit 0 }
  my $s=abs($h{BITPIX}||8)/8; my $d=($h{NAXIS}||0)?1:0; $d*=$h{"NAXIS$_"} for 1..($h{NAXIS}||0); $d=$s*($d+($h{PCOUNT}||0)); $d=2880*int(($d+2879)/2880); while($d>0){ my $x=rd($d>1e6?1e6:$d); exit 1 unless length $x; $d-=length $x } }
PERL
nicer() { # name month obsids-to-try...
  n=$1; mo=$2; shift 2
  for o in "$@"; do f="inputs/r4_nicer/${n}_${o}.csv.gz"; if [ -s "$f" ]; then ok=$((ok+1)); echo "  have $n $o"; return; fi
    u="$HEA/FTP/nicer/data/obs/$mo/$o/xti/event_cl/"; x=$(links "$u" | grep -E '_0mpu7_cl\.evt(\.gz)?$' | head -n 1); [ -z "$x" ] && continue
    echo "  $n $o ..."; curl -gfL --progress-bar --connect-timeout 30 --max-time 7200 -r 0-$NICERMAX "$u$x" | gunzip -c 2>/dev/null | perl -e "$COUNT" | gzip > "$f.part"
    if [ "$(gunzip -c "$f.part" | head -n 5 | wc -l)" -gt 3 ]; then mv "$f.part" "$f"; ok=$((ok+1)); gunzip -c "$f" | head -n 1; else rm -f "$f.part"; fail "$u$x"; fi; return
  done; fail "NICER $n $* not found in $mo"
}
echo "4/4 NICER, a different telescope (long: up to about 13 GB of traffic, but only a few MB kept). Close the window here if you need to stop; run again to continue."
nicer CygX-1 2022_05 5100320102; nicer CygX-1 2022_05 5100320103; nicer CygX-1 2022_05 5100320104; nicer CygX-1 2022_05 5100320105
nicer GX339-4 2021_03 3588011501 3558011501
nicer MAXIJ1820+070 2018_03 1200120104; nicer MAXIJ1820+070 2018_03 1200120112; nicer MAXIJ1820+070 2018_04 1200120130; nicer MAXIJ1820+070 2018_05 1200120142; nicer MAXIJ1820+070 2018_05 1200120156
nicer MAXIJ1803-298 2021_05 4202130104
echo; for d in r4_whitedwarf r4_kepler r4_blackhole r4_neutronstar r4_nicer; do echo "$d: $(ls inputs/$d | wc -l | tr -d ' ') files"; done
echo "Finished: $ok files ready, $bad failed (details in $F), $none recordings have no light curve (normal)."; du -sh inputs/r4_* ; echo "You can close this window."
