/-
  Inwards, from energy alone. No flicker is used.
  Matter on a circular orbit at radius r around a mass has energy -k/r per unit of matter (k > 0).
-/
import Mathlib.Tactic
import Mathlib.Algebra.BigOperators.Group.Finset.Basic

noncomputable section
def E (k r : ℝ) : ℝ := -k / r

/-- Matter that moved from r1 to r2 and gave away more energy (light, heat, wind) than it received ends closer in. -/
theorem shining_means_falling {k r1 r2 out inn : ℝ} (hk : 0 < k) (h1 : 0 < r1) (h2 : 0 < r2)
    (balance : E k r1 + inn = E k r2 + out) (net : inn < out) : r2 < r1 := by
  unfold E at balance
  have h : k / r1 < k / r2 := by
    have a : -k / r1 = -(k / r1) := by ring
    have b : -k / r2 = -(k / r2) := by ring
    rw [a, b] at balance; linarith
  by_contra hc
  exact absurd h (not_lt.mpr (div_le_div_of_nonneg_left hk.le h1 (not_lt.mp hc)))

/-- The other way round: to move outwards, matter must be given energy, at least k/r1 - k/r2 more than it radiates. -/
theorem outwards_needs_power {k r1 r2 out inn : ℝ} (balance : E k r1 + inn = E k r2 + out) :
    inn = out + (k / r1 - k / r2) := by
  unfold E at balance
  have a : -k / r1 = -(k / r1) := by ring
  have b : -k / r2 = -(k / r2) := by ring
  rw [a, b] at balance; linarith

/-- The deeper zone is also the faster one: orbital speed squared is k/r. -/
theorem deeper_is_faster {k r1 r2 : ℝ} (hk : 0 < k) (h2 : 0 < r2) (h : r2 < r1) : k / r1 < k / r2 :=
  div_lt_div_of_pos_left hk h2 h

/-- Heat set free per area by matter sinking through a steady disc is c/r^3 (far from the edge), and a surface that
    glows with temperature T gives s T^4. Then hotter means deeper. -/
theorem hotter_is_deeper {c s r1 r2 T1 T2 : ℝ} (hc : 0 < c) (hs : 0 < s) (h1 : 0 < r1) (h2 : 0 < r2) (t1 : 0 ≤ T1)
    (e1 : s * T1 ^ 4 = c / r1 ^ 3) (e2 : s * T2 ^ 4 = c / r2 ^ 3) (hot : T1 < T2) : r2 < r1 := by
  have a : T1 ^ 4 < T2 ^ 4 := pow_lt_pow_left₀ hot t1 (by norm_num)
  have b : c / r1 ^ 3 < c / r2 ^ 3 := by rw [← e1, ← e2]; exact mul_lt_mul_of_pos_left a hs
  by_contra h
  have h' : r1 ^ 3 ≤ r2 ^ 3 := pow_le_pow_left₀ h1.le (not_lt.mp h) 3
  exact absurd b (not_lt.mpr (div_le_div_of_nonneg_left hc.le (pow_pos h1 3) h'))

/-- The chain: a disturbance that reaches the place of the cool light first (time a1) and the place of the hot light
    later (time a2) moved inwards, at average speed (r1 - r2)/(a2 - a1) > 0. -/
theorem cool_first_means_inwards {c s r1 r2 T1 T2 a1 a2 : ℝ} (hc : 0 < c) (hs : 0 < s) (h1 : 0 < r1) (h2 : 0 < r2)
    (t1 : 0 ≤ T1) (e1 : s * T1 ^ 4 = c / r1 ^ 3) (e2 : s * T2 ^ 4 = c / r2 ^ 3) (hot : T1 < T2) (later : a1 < a2) :
    0 < (r1 - r2) / (a2 - a1) :=
  div_pos (sub_pos.mpr (hotter_is_deeper hc hs h1 h2 t1 e1 e2 hot)) (sub_pos.mpr later)

/-- Why "every possible flare" can never be excluded: any finite two-colour record is exactly one flare of that shape. -/
theorem any_record_is_one_flare (n : ℕ) (cool hot : ℕ → ℝ) :
    ∃ (events : Finset ℕ) (kc kh : ℕ → ℝ), events.card = 1 ∧
      ∀ t < n, cool t = ∑ e ∈ events, kc (t - e) ∧ hot t = ∑ e ∈ events, kh (t - e) :=
  ⟨{0}, cool, hot, by simp, fun t _ => by simp⟩

#print axioms hotter_is_deeper
#print axioms cool_first_means_inwards
#print axioms any_record_is_one_flare
#print axioms shining_means_falling
#print axioms outwards_needs_power
