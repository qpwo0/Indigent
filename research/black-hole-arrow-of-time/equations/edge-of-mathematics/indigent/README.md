# The edge of mathematics, checked in Indigent

These programs check every claim in *The edge of mathematics: eleven frontiers, with proofs and
what holds* that a computer can check. Most use Indigent's exact numbers: `zan` (whole numbers of
any size) and `sef` (exact fractions). Where the document states an identity, the programs test it
exactly, with no rounding. Where it states a count, they count. Where it states a bound, they test
it over the stated range.

    node run_all.js        # runs every program on both VMs, compares them and writes results.txt

`run_all.js` needs Node.js. It also runs the Java VM if `java/IndigentVM.class` has been built (see
`java/README.md`). The programs take about 45 seconds on the JavaScript VM, most of it for the
busy beaver.

| Program | Section | What it checks | Result |
|---|---|---|---|
| `01_jacobian.ind` | 1, Jacobian conjecture | the determinant is −2 everywhere; three points map to (−1/4, 0, 0); the map's own derivatives at 300 random fractional points; Wang's midpoint identity for 200 random quadratic maps | all hold, exactly |
| `02_cycle_double_cover.ind` | 2, cycle double cover | builds a double cover from an 8-flow for the Petersen graph, the flower snarks J5, J7 and J9, and 300 random bridgeless cubic graphs | 304 correct covers, 0 failures |
| `02_parity_lemma.ind` | 2 | the parity lemma | 336 cases, 0 failures |
| `03_unit_distances.ind` | 3, unit distances | Pythagorean unit arrows for k = 1 to 9: exactly n·k/2 unit pairs, within the 4n^(4/3) + 5n bound | holds for every k (k = 9: 512 points, 2,304 pairs) |
| `04_kakeya.ind` | 4, Kakeya | smallest Kakeya sets in the plane over F_2, F_3, F_5 (3, 7, 17) against Dvir's bound; the monomial count; the binomial inequality | all hold (35 of 35 counts, 870 of 870 pairs) |
| `05_ramsey.ind` | 5, Ramsey numbers | every colouring of K5 and K6 (so R(3) = 6); the Paley graph on 17 (so R(4) > 17); the binomial bound; Erdős's lower bound | all hold |
| `06_union_closed.ind` | 6, union-closed sets | all union-closed collections on 4 elements; the two lemmas; the inequality on a 1,499 × 1,499 grid | all hold; see the note below |
| `07_zeta.ind` | 7, zeta | the identity at 21 exact points and 100,000 angles | holds (at worst −2.2 × 10^−16, which is rounding) |
| `08_sphere_packing.ind` | 8, sphere packing | the identity in 300 random cases; 2 − 2n/(n+2) = 4/(n+2) for 1,000 dimensions; the bounds against the best packings in dimensions 1, 2, 3, 8 and 24 | all hold |
| `09_strassen.ind` | 9, matrix multiplication | Strassen's seven products at 256 points; recursive Strassen against the schoolbook product on 32 × 32 matrices | all hold, exactly |
| `10_lonely_runner.ind` | 10, lonely runner | all 4,353 pairs of distinct speeds below 120 with no common factor; speeds 1 to k for k = 1 to 8 | all hold; the best is exactly 1/(k+1) |
| `11_busy_beaver.ind` | 11, busy beaver | runs the 2, 3, 4 and 5-state champions | S(2) = 6, S(3) = 21, S(4) = 107, and **S(5) = 47,176,870 steps with 4,098 ones**, run in full |

Both VMs give identical output for all 12 programs. Separate Python counts agree with them on the
Ramsey colourings (12 for K5, 0 for K6), the lonely-runner pairs and best times, and the
union-closed counts.

**Every computable claim in the document holds.** One label needs a correction:

- **Section 6.** The document says there are 4,958 union-closed collections on 4 elements "with at
  least two members". Counting them directly gives 4,943 with at least two members. The 4,958 also
  includes the 15 collections with a single non-empty member. So 4,958 counts every union-closed
  collection except the one that holds only the empty set. The 50% result holds in all of them.
  `06_union_closed.ind` prints both numbers.

One count was corrected in the programs themselves: `10_lonely_runner.ind` first counted the pair
of equal speeds (1, 1) and reported 4,354. A Python check found this, and the program now counts
only distinct speeds.
