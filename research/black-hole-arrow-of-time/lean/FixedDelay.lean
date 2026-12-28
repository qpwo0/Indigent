/-
  One fixed delay cannot treat slow and fast flicker differently.
  A "speed band" is any filter: a weighted sum of the light at shifted times, weights h 0 .. h (n-1).
-/
def band (n : Nat) (h : Nat → Int) (x : Int → Int) (t : Int) : Int :=
  match n with
  | 0 => 0
  | k + 1 => band k h x t + h k * x (t - k)

/-- If hot light is cool light (scaled by c) arriving d later, then in EVERY speed band it arrives exactly d later. -/
theorem same_delay_at_every_speed (n : Nat) (h : Nat → Int) (cool hot : Int → Int) (c d : Int)
    (H : ∀ t, hot t = c * cool (t - d)) (t : Int) : band n h hot t = c * band n h cool (t - d) := by
  induction n with
  | zero => simp [band]
  | succ k ih =>
    have e : t - (k : Int) - d = t - d - k := by omega
    simp only [band, ih, H, e, Int.mul_add]
    rw [Int.mul_left_comm]

/-- So two bands with different delays d1, d2 exclude a single fixed delay, unless the slow or fast light repeats
    itself exactly after the difference. -/
theorem two_delays_exclude_one (n : Nat) (h : Nat → Int) (cool hot : Int → Int) (c d d' : Int) (hc : c ≠ 0)
    (H : ∀ t, hot t = c * cool (t - d)) (B : ∀ t, band n h hot t = c * band n h cool (t - d')) :
    ∀ t, band n h cool (t + (d' - d)) = band n h cool t := by
  intro t
  have a := same_delay_at_every_speed n h cool hot c d H (t + d')
  have b := B (t + d')
  have e1 : t + d' - d = t + (d' - d) := by omega
  have e2 : t + d' - d' = t := by omega
  rw [e1] at a; rw [e2] at b
  exact Int.eq_of_mul_eq_mul_left hc (a.symm.trans b)

#print axioms same_delay_at_every_speed
#print axioms two_delays_exclude_one
