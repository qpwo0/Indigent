import Mathlib
/-! Consequences of the two-zone falling-matter theorem, in closed form.
The theorem (FallingMatter.lean, falling_matter) says
  average (L(t+g) - L(t))^3 = 6 w1 w2^2 [Rb 0 - Rb g] [Ra (T+g) - Ra (T-g)].
Here the memories Ra and Rb are given simple shapes and the brackets are worked out. -/
open Real

namespace Equations

/-- The outer bracket of the theorem. -/
noncomputable def outer (Ra : ℝ → ℝ) (T g : ℝ) : ℝ := Ra (T + g) - Ra (T - g)

/-- Average cubed change of the light, as given by the theorem. -/
noncomputable def M (w1 w2 : ℝ) (Ra Rb : ℝ → ℝ) (T g : ℝ) : ℝ := 6 * w1 * w2 ^ 2 * (Rb 0 - Rb g) * outer Ra T g

/-- Memory that fades: strength A, rate p = 1 / memory time. -/
noncomputable def fade (A p : ℝ) (x : ℝ) : ℝ := A * exp (-(p * |x|))

/-- Fading memory, gap longer than the travel time. -/
theorem outer_far (A p T g : ℝ) (hT : 0 ≤ T) (h : T ≤ g) :
    outer (fade A p) T g = -(2 * A * exp (-(p * g)) * sinh (p * T)) := by
  unfold outer fade
  rw [abs_of_nonneg (by linarith), abs_of_nonpos (by linarith), sinh_eq]
  have e1 : -(p * (T + g)) = -(p * g) + -(p * T) := by ring
  have e2 : -(p * -(T - g)) = -(p * g) + p * T := by ring
  rw [e1, e2, exp_add, exp_add]; ring

/-- Fading memory, gap shorter than the travel time. -/
theorem outer_near (A p T g : ℝ) (hg : 0 ≤ g) (h : g ≤ T) :
    outer (fade A p) T g = -(2 * A * exp (-(p * T)) * sinh (p * g)) := by
  unfold outer fade
  rw [abs_of_nonneg (by linarith), abs_of_nonneg (by linarith), sinh_eq]
  have e1 : -(p * (T + g)) = -(p * T) + -(p * g) := by ring
  have e2 : -(p * (T - g)) = -(p * T) + p * g := by ring
  rw [e1, e2, exp_add, exp_add]; ring

/-- CLOSED FORM of the arrow for fading memories, gap longer than the travel time. -/
theorem closed_form (w1 w2 A B p q T g : ℝ) (hT : 0 ≤ T) (h : T ≤ g) :
    M w1 w2 (fade A p) (fade B q) T g
      = -(12 * w1 * w2 ^ 2 * A * B * (1 - exp (-(q * g))) * exp (-(p * g)) * sinh (p * T)) := by
  unfold M; rw [outer_far A p T g hT h]
  have : fade B q 0 - fade B q g = B * (1 - exp (-(q * g))) := by
    unfold fade; rw [abs_of_nonneg (by linarith : (0:ℝ) ≤ g)]; simp; ring
  rw [this]; ring

/-- The size of the arrow beyond the travel time, as a function of the gap. -/
noncomputable def f (p q g : ℝ) : ℝ := (1 - exp (-(q * g))) * exp (-(p * g))

/-- The gap of the strongest arrow. -/
noncomputable def gstar (p q : ℝ) : ℝ := log (1 + q / p) / q

theorem exp_gstar {p q : ℝ} (hp : 0 < p) (hq : 0 < q) : exp (-(q * gstar p q)) = p / (p + q) := by
  unfold gstar
  have : q * (log (1 + q / p) / q) = log (1 + q / p) := by field_simp
  rw [this, exp_neg, exp_log (by positivity)]; field_simp

/-- Past the best gap the arrow only gets weaker. -/
theorem f_anti {p q s g : ℝ} (hp : 0 < p) (hq : 0 < q) (hs0 : 0 < s) (hs : gstar p q ≤ s) (hg : s ≤ g) : f p q g ≤ f p q s := by
  have ys : exp (-(q * s)) ≤ p / (p + q) := by
    rw [← exp_gstar hp hq]; apply exp_le_exp.mpr; nlinarith
  have y1 : exp (-(q * s)) < 1 := by rw [exp_lt_one_iff]; nlinarith
  have pos : 0 < 1 - exp (-(q * s)) := by linarith
  have k1 : 1 - exp (-(q * g)) ≤ (1 - exp (-(q * s))) * (1 + p * (g - s)) := by
    have a : 1 - q * (g - s) ≤ exp (-(q * (g - s))) := by have := add_one_le_exp (-(q * (g - s))); linarith
    have b : exp (-(q * g)) = exp (-(q * s)) * exp (-(q * (g - s))) := by rw [← exp_add]; congr 1; ring
    have c : exp (-(q * s)) * q ≤ (1 - exp (-(q * s))) * p := by
      rw [le_div_iff₀ (by positivity)] at ys; nlinarith
    have d : exp (-(q * s)) * (1 - q * (g - s)) ≤ exp (-(q * g)) := by
      rw [b]; exact mul_le_mul_of_nonneg_left a (exp_pos _).le
    nlinarith [mul_le_mul_of_nonneg_right c (by linarith : 0 ≤ g - s)]
  have k2 : 1 + p * (g - s) ≤ exp (p * (g - s)) := by have := add_one_le_exp (p * (g - s)); linarith
  unfold f
  have e : exp (-(p * g)) = exp (-(p * s)) * exp (-(p * (g - s))) := by rw [← exp_add]; congr 1; ring
  calc (1 - exp (-(q * g))) * exp (-(p * g))
      ≤ ((1 - exp (-(q * s))) * exp (p * (g - s))) * exp (-(p * g)) := by
        apply mul_le_mul_of_nonneg_right _ (exp_pos _).le
        exact k1.trans (mul_le_mul_of_nonneg_left k2 pos.le)
    _ = (1 - exp (-(q * s))) * exp (-(p * s)) := by
        rw [mul_assoc, ← exp_add]; congr 2; ring

/-- THE GAP OF THE STRONGEST ARROW beyond the travel time is g* = log (1 + q/p) / q, which does not contain T. -/
theorem f_le_gstar {p q g : ℝ} (hp : 0 < p) (hq : 0 < q) (hg : 0 < g) : f p q g ≤ f p q (gstar p q) := by
  have y0 := exp_pos (-(q * g))
  have y1 : exp (-(q * g)) < 1 := by rw [exp_lt_one_iff]; nlinarith
  have hs := exp_gstar hp hq
  have S : 0 < p + q := by positivity
  -- u = (1-y)(p+q)/q , v = y (p+q)/p ; q log u + p log v <= 0
  have hu : 0 < (1 - exp (-(q * g))) * (p + q) / q := by have : 0 < 1 - exp (-(q * g)) := by linarith
                                                         positivity
  have a := log_le_sub_one_of_pos hu
  have hv : 0 < exp (-(q * g)) * (p + q) / p := by positivity
  have b := log_le_sub_one_of_pos hv
  have key : q * log ((1 - exp (-(q * g))) * (p + q) / q) + p * log (exp (-(q * g)) * (p + q) / p) ≤ 0 := by
    have e : q * ((1 - exp (-(q * g))) * (p + q) / q - 1) + p * (exp (-(q * g)) * (p + q) / p - 1) = 0 := by
      field_simp; ring
    nlinarith
  have hpos : 0 < 1 - exp (-(q * g)) := by linarith
  have L1 : log ((1 - exp (-(q * g))) * (p + q) / q) = log (1 - exp (-(q * g))) - log (q / (p + q)) := by
    rw [← log_div hpos.ne' (by positivity)]; congr 1; field_simp
  have L2 : log (exp (-(q * g)) * (p + q) / p) = -(q * g) - -(q * gstar p q) := by
    rw [← log_exp (-(q * g)), ← log_exp (-(q * gstar p q)), hs, ← log_div (exp_pos _).ne' (by positivity)]
    simp only [log_exp]; congr 1; field_simp
  rw [L1, L2] at key
  have fin : log (1 - exp (-(q * g))) - p * g ≤ log (q / (p + q)) - p * gstar p q := by
    have : q * (log (1 - exp (-(q * g))) - log (q / (p + q))) ≤ q * (p * g - p * gstar p q) := by nlinarith
    have := le_of_mul_le_mul_left this hq
    linarith
  unfold f; rw [hs]
  have e1 : 1 - p / (p + q) = q / (p + q) := by field_simp; ring
  rw [e1]
  have w1 : (1 - exp (-(q * g))) * exp (-(p * g)) = exp (log (1 - exp (-(q * g))) - p * g) := by
    rw [sub_eq_add_neg (log _), exp_add, exp_log hpos]
  have w2 : q / (p + q) * exp (-(p * gstar p q)) = exp (log (q / (p + q)) - p * gstar p q) := by
    rw [sub_eq_add_neg (log _), exp_add, exp_log (by positivity)]
  rw [w1, w2]; exact exp_le_exp.mpr fin

/-- Below the travel time the arrow only gets stronger with the gap. So over all gaps it is strongest at max T g*. -/
theorem near_mono {p q g g' : ℝ} (hp : 0 ≤ p) (hq : 0 ≤ q) (h0 : 0 ≤ g) (h : g ≤ g') :
    (1 - exp (-(q * g))) * sinh (p * g) ≤ (1 - exp (-(q * g'))) * sinh (p * g') := by
  have a : exp (-(q * g')) ≤ exp (-(q * g)) := exp_le_exp.mpr (by nlinarith)
  have b : sinh (p * g) ≤ sinh (p * g') := sinh_le_sinh.mpr (by nlinarith)
  have c : 0 ≤ sinh (p * g) := sinh_nonneg_iff.mpr (by positivity)
  have d : exp (-(q * g')) ≤ 1 := by rw [exp_le_one_iff]; nlinarith
  exact mul_le_mul (by linarith) b c (by linarith)

/-- THE COLOUR DELAY PEAKS AT THE TRAVEL TIME: for fading memory the bracket shared by arrow and colour delay is
    largest in size exactly at g = T. -/
theorem delay_peaks_at_T {A p T g : ℝ} (hA : 0 ≤ A) (hp : 0 ≤ p) (hT : 0 ≤ T) (hg : 0 ≤ g) :
    -(outer (fade A p) T g) ≤ -(outer (fade A p) T T) := by
  rw [outer_far A p T T hT le_rfl]
  have sT : 0 ≤ sinh (p * T) := sinh_nonneg_iff.mpr (by positivity)
  rcases le_total T g with h | h
  · rw [outer_far A p T g hT h]
    have : exp (-(p * g)) ≤ exp (-(p * T)) := exp_le_exp.mpr (by nlinarith)
    have := mul_le_mul_of_nonneg_left this (by positivity : 0 ≤ 2 * A)
    have := mul_le_mul_of_nonneg_right this sT
    linarith
  · rw [outer_near A p T g hg h]
    have : sinh (p * g) ≤ sinh (p * T) := sinh_le_sinh.mpr (by nlinarith)
    have := mul_le_mul_of_nonneg_left this (by positivity : 0 ≤ 2 * A * exp (-(p * T)))
    linarith

/-- A pure rhythm: the flip does not know the travel time. -/
theorem outer_rhythm (A w T g : ℝ) :
    outer (fun x => A * cos (w * x)) T g = -(2 * A * sin (w * T) * sin (w * g)) := by
  unfold outer
  have e1 : w * (T + g) = w * T + w * g := by ring
  have e2 : w * (T - g) = w * T - w * g := by ring
  simp only [e1, e2, cos_add, cos_sub]; ring

/-- so the arrow is zero after exactly half a period, whatever the travel time. -/
theorem rhythm_flips_at_half (A w T : ℝ) (hw : w ≠ 0) : outer (fun x => A * cos (w * x)) T (π / w) = 0 := by
  rw [outer_rhythm]; have : w * (π / w) = π := by field_simp
  rw [this, sin_pi]; ring

/-- A rhythm that fades: the exact bracket beyond the travel time. -/
theorem outer_damped (A p w T g : ℝ) (hT : 0 ≤ T) (h : T ≤ g) :
    outer (fun x => A * exp (-(p * |x|)) * cos (w * x)) T g
      = -(2 * A * exp (-(p * g)) * (sinh (p * T) * (cos (w * T) * cos (w * g)) + cosh (p * T) * (sin (w * T) * sin (w * g)))) := by
  unfold outer
  beta_reduce
  rw [abs_of_nonneg (by linarith : 0 ≤ T + g), abs_of_nonpos (by linarith : T - g ≤ 0), sinh_eq, cosh_eq]
  have e1 : -(p * (T + g)) = -(p * g) + -(p * T) := by ring
  have e2 : -(p * -(T - g)) = -(p * g) + p * T := by ring
  have e3 : w * (T + g) = w * T + w * g := by ring
  have e4 : w * (T - g) = w * T - w * g := by ring
  simp only [e1, e2, e3, e4, exp_add, cos_add, cos_sub]; ring

/-- FLIP CONDITION of a fading rhythm: tan(w g) tan(w T) = - tanh(p T). -/
theorem damped_flip (A p w T g : ℝ) (hT : 0 ≤ T) (h : T ≤ g) (hA : A ≠ 0) (c1 : cos (w * T) ≠ 0) (c2 : cos (w * g) ≠ 0) :
    outer (fun x => A * exp (-(p * |x|)) * cos (w * x)) T g = 0 ↔ tan (w * g) * tan (w * T) = -tanh (p * T) := by
  rw [outer_damped A p w T g hT h]
  have ch : cosh (p * T) ≠ 0 := (cosh_pos _).ne'
  have ex : exp (-(p * g)) ≠ 0 := (exp_pos _).ne'
  rw [tan_eq_sin_div_cos, tan_eq_sin_div_cos, tanh_eq_sinh_div_cosh, neg_eq_zero]
  constructor
  · intro H
    have H2 : sinh (p * T) * (cos (w * T) * cos (w * g)) + cosh (p * T) * (sin (w * T) * sin (w * g)) = 0 := by
      rcases mul_eq_zero.mp H with h1 | h1
      · exact absurd h1 (by positivity)
      · exact h1
    field_simp; rw [mul_comm T p]; linarith
  · intro H
    field_simp at H; rw [mul_comm T p] at H
    have : sinh (p * T) * (cos (w * T) * cos (w * g)) + cosh (p * T) * (sin (w * T) * sin (w * g)) = 0 := by linarith
    rw [this]; ring

/-- SHORT TRAVEL: any memory that is even and smooth at g. The bracket grows like 2 T Ra'(g). -/
theorem short_travel {Ra : ℝ → ℝ} {r g : ℝ} (even : ∀ x, Ra (-x) = Ra x) (h : HasDerivAt Ra r g) :
    HasDerivAt (fun T => outer Ra T g) (2 * r) 0 := by
  have a : HasDerivAt (fun T : ℝ => Ra (T + g)) r 0 := by
    have := HasDerivAt.comp_add_const (0:ℝ) g (by simpa using h); simpa using this
  have b : HasDerivAt (fun T : ℝ => Ra (T - g)) (-r) 0 := by
    have e : (fun T : ℝ => Ra (T - g)) = fun T : ℝ => Ra (g - T) := by
      funext T; rw [← even (T - g)]; congr 1; ring
    rw [e]
    have := HasDerivAt.comp_const_sub g (0:ℝ) (by simpa using h); simpa using this
  have := a.sub b
  unfold outer; convert this using 1; ring

/-- ONE CLOCK: stretch every time by c and the whole curve is stretched by c. -/
theorem one_clock (w1 w2 : ℝ) (Ra Rb : ℝ → ℝ) (c T g : ℝ) (hc : c ≠ 0) :
    M w1 w2 (fun x => Ra (x / c)) (fun x => Rb (x / c)) (c * T) (c * g) = M w1 w2 Ra Rb T g := by
  unfold M outer
  have e1 : (c * T + c * g) / c = T + g := by field_simp
  have e2 : (c * T - c * g) / c = T - g := by field_simp
  have e3 : c * g / c = g := by field_simp
  simp only [e1, e2, e3, zero_div]

end Equations
#print axioms Equations.closed_form
#print axioms Equations.f_le_gstar
#print axioms Equations.f_anti
#print axioms Equations.near_mono
#print axioms Equations.delay_peaks_at_T
#print axioms Equations.rhythm_flips_at_half
#print axioms Equations.damped_flip
#print axioms Equations.short_travel
#print axioms Equations.one_clock
