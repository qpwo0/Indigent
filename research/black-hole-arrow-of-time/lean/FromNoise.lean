/-
  Any number of zones. The first-order part (in the travel times) of the average cubed change of light.
  w: light of each zone. T: when matter reaches it. Sg k, S0 k: summed memories of zones 0..k at the gap and at no gap.
  r k: how fast that summed memory fades at the gap.
-/
import Mathlib.Analysis.SpecialFunctions.Exp
import Mathlib.Analysis.SpecialFunctions.ExpDeriv
import Mathlib.Tactic
import Mathlib.Probability.Distributions.Gaussian.Real
open Finset Real

noncomputable section

def term (w T Sg S0 r : ℕ → ℝ) (k l m : ℕ) : ℝ :=
  w k * w l * w m * exp (Sg (min k l) + Sg (min k m) + S0 (min l m)) * r (min k l) * (T k - T l)

def coef (n : ℕ) (w T Sg S0 r : ℕ → ℝ) : ℝ :=
  ∑ k ∈ range n, ∑ l ∈ range n, ∑ m ∈ range n, term w T Sg S0 r k l m

/-- For zones in order k < l the pair (k,l) and (l,k) together never gives a positive amount. -/
theorem pair_le {w T Sg S0 r : ℕ → ℝ} (hw : ∀ k, 0 < w k) (hT : StrictMono T) (hr : ∀ k, 0 < r k)
    (hS : Monotone fun k => S0 k - Sg k) {k l : ℕ} (hkl : k < l) (m : ℕ) :
    term w T Sg S0 r k l m + term w T Sg S0 r l k m ≤ 0 := by
  have huv : min k m ≤ min l m := min_le_min_right m hkl.le
  have h1 := hS huv
  simp only at h1
  have e : exp (Sg (min l m) + S0 (min k m)) ≤ exp (Sg (min k m) + S0 (min l m)) := by
    apply exp_le_exp.mpr; linarith
  have hd : T k - T l < 0 := by linarith [hT hkl]
  have key : term w T Sg S0 r k l m + term w T Sg S0 r l k m
      = (w k * w l * w m * r (min k l) * exp (Sg (min k l))) * (T k - T l)
        * (exp (Sg (min k m) + S0 (min l m)) - exp (Sg (min l m) + S0 (min k m))) := by
    unfold term
    rw [min_comm l k, add_assoc, add_assoc, exp_add (Sg (min k l)), exp_add (Sg (min k l))]; ring
  rw [key]
  have hp : 0 < w k * w l * w m * r (min k l) * exp (Sg (min k l)) := by
    have := hw k; have := hw l; have := hw m; have := hr (min k l); positivity
  have := mul_neg_of_pos_of_neg hp hd
  exact mul_nonpos_of_nonpos_of_nonneg this.le (by linarith)

theorem pair_le' {w T Sg S0 r : ℕ → ℝ} (hw : ∀ k, 0 < w k) (hT : StrictMono T) (hr : ∀ k, 0 < r k)
    (hS : Monotone fun k => S0 k - Sg k) (k l m : ℕ) :
    term w T Sg S0 r k l m + term w T Sg S0 r l k m ≤ 0 := by
  rcases lt_trichotomy k l with h | h | h
  · exact pair_le hw hT hr hS h m
  · subst h; simp [term]
  · rw [add_comm]; exact pair_le hw hT hr hS h m

/-- Zones 0 and 1 give a strictly negative amount. -/
theorem pair_lt {w T Sg S0 r : ℕ → ℝ} (hw : ∀ k, 0 < w k) (hT : StrictMono T) (hr : ∀ k, 0 < r k)
    (hS : StrictMono fun k => S0 k - Sg k) :
    term w T Sg S0 r 0 1 1 + term w T Sg S0 r 1 0 1 < 0 := by
  have h1 := hS (show (0:ℕ) < 1 by norm_num)
  simp only at h1
  have e : exp (Sg 0 + (Sg 1 + S0 0)) < exp (Sg 0 + (Sg 0 + S0 1)) := by
    apply exp_lt_exp.mpr; linarith
  have hd : T 0 - T 1 < 0 := by linarith [hT (show (0:ℕ) < 1 by norm_num)]
  have key : term w T Sg S0 r 0 1 1 + term w T Sg S0 r 1 0 1
      = (w 0 * w 1 * w 1 * r 0) * (T 0 - T 1) * (exp (Sg 0 + (Sg 0 + S0 1)) - exp (Sg 0 + (Sg 1 + S0 0))) := by
    unfold term
    simp only [show min 0 1 = 0 from rfl, show min 1 0 = 0 from rfl, show min 1 1 = 1 from rfl, add_assoc]; ring
  rw [key]
  have hp : 0 < w 0 * w 1 * w 1 * r 0 := by
    have := hw 0; have := hw 1; have := hr 0; positivity
  exact mul_neg_of_neg_of_pos (mul_neg_of_pos_of_neg hp hd) (by linarith)

theorem two_coef (n : ℕ) (w T Sg S0 r : ℕ → ℝ) :
    2 * coef n w T Sg S0 r = ∑ k ∈ range n, ∑ l ∈ range n, ∑ m ∈ range n,
      (term w T Sg S0 r k l m + term w T Sg S0 r l k m) := by
  have h : coef n w T Sg S0 r = ∑ k ∈ range n, ∑ l ∈ range n, ∑ m ∈ range n, term w T Sg S0 r l k m := by
    unfold coef; exact sum_comm
  simp only [sum_add_distrib]
  rw [two_mul]; nth_rewrite 2 [h]; rfl

/-- SLOW RISE, FAST FALL FOR ANY NUMBER OF ZONES (first order in the travel times):
    any light w > 0, any strength of flicker, any memories that fade. -/
theorem many_zones {n : ℕ} (hn : 2 ≤ n) {w T Sg S0 r : ℕ → ℝ} (hw : ∀ k, 0 < w k) (hT : StrictMono T)
    (hr : ∀ k, 0 < r k) (hS : StrictMono fun k => S0 k - Sg k) : coef n w T Sg S0 r < 0 := by
  have h2 : 2 * coef n w T Sg S0 r < 0 := by
    rw [two_coef]
    have h0 : (0:ℕ) ∈ range n := mem_range.mpr (by omega)
    have h1 : (1:ℕ) ∈ range n := mem_range.mpr (by omega)
    have P := pair_le' hw hT hr hS.monotone
    apply sum_neg' (fun k _ => sum_nonpos fun l _ => sum_nonpos fun m _ => P k l m)
    refine ⟨0, h0, ?_⟩
    apply sum_neg' (fun l _ => sum_nonpos fun m _ => P 0 l m)
    refine ⟨1, h1, ?_⟩
    apply sum_neg' (fun m _ => P 0 1 m)
    exact ⟨1, h1, pair_lt hw hT hr hS⟩
  linarith

/-- Summed memory of zones 0..k at time gap x. -/
def mem (R : ℕ → ℝ → ℝ) (k : ℕ) (x : ℝ) : ℝ := ∑ i ∈ range (k + 1), R i x

/-- One piece of the exact average cubed change of light, travel times T k * e. -/
def piece (w T : ℕ → ℝ) (R : ℕ → ℝ → ℝ) (g : ℝ) (k l m : ℕ) (e : ℝ) : ℝ :=
  (w k * w l * w m * exp (mem R (min l m) (e * (T m - T l))))
    * (exp (mem R (min k l) (g + e * (T l - T k)) + mem R (min k m) (g + e * (T m - T k)))
     - exp (mem R (min k l) (g - e * (T l - T k)) + mem R (min k m) (g - e * (T m - T k))))

/-- The exact average cubed change over the gap g (lognormal flicker, any strength, any number of zones). -/
def exact3 (n : ℕ) (w T : ℕ → ℝ) (R : ℕ → ℝ → ℝ) (g e : ℝ) : ℝ :=
  3 * ∑ k ∈ range n, ∑ l ∈ range n, ∑ m ∈ range n, piece w T R g k l m e

theorem mem_deriv {R : ℕ → ℝ → ℝ} {R' : ℕ → ℝ} {g : ℝ} (hR : ∀ i, HasDerivAt (R i) (R' i) g) (k : ℕ) :
    HasDerivAt (mem R k) (∑ i ∈ range (k + 1), R' i) g := by
  have := HasDerivAt.fun_sum (u := range (k + 1)) (fun i _ => hR i)
  exact this

theorem mem_cont {R : ℕ → ℝ → ℝ} (hc : ∀ i, ContinuousAt (R i) 0) (k : ℕ) : ContinuousAt (mem R k) 0 := by
  have key : ∀ j : ℕ, ContinuousAt (fun x => ∑ i ∈ range j, R i x) 0 := by
    intro j
    induction j with
    | zero => simpa using continuousAt_const
    | succ j ih => simp only [sum_range_succ]; exact ih.add (hc j)
  exact key (k + 1)

/-- A continuous factor times something that is zero at 0: only the slope of the second counts. -/
theorem deriv_mul_zero {f B : ℝ → ℝ} {B' : ℝ} (hf : ContinuousAt f 0) (hB : HasDerivAt B B' 0) (h0 : B 0 = 0) :
    HasDerivAt (fun e => f e * B e) (f 0 * B') 0 := by
  rw [hasDerivAt_iff_tendsto_slope] at hB ⊢
  have h1 : Filter.Tendsto f (nhdsWithin 0 {0}ᶜ) (nhds (f 0)) := hf.tendsto.mono_left nhdsWithin_le_nhds
  refine (h1.mul hB).congr (fun e => ?_)
  simp only [slope_def_field, h0]; ring

theorem piece_deriv {w T : ℕ → ℝ} {R : ℕ → ℝ → ℝ} {R' : ℕ → ℝ} {g : ℝ}
    (hR : ∀ i, HasDerivAt (R i) (R' i) g) (hc : ∀ i, ContinuousAt (R i) 0) (k l m : ℕ) :
    HasDerivAt (piece w T R g k l m)
      (w k * w l * w m * exp (mem R (min l m) 0) *
        (2 * exp (mem R (min k l) g + mem R (min k m) g) *
          ((∑ i ∈ range (min k l + 1), R' i) * (T l - T k) + (∑ i ∈ range (min k m + 1), R' i) * (T m - T k)))) 0 := by
  have lin : ∀ (c s : ℝ), HasDerivAt (fun e : ℝ => g + s * (e * c)) (s * c) 0 := by
    intro c s
    have := (((hasDerivAt_id (0:ℝ)).mul_const c).const_mul s).const_add g
    simpa using this
  have comp : ∀ (j : ℕ) (c s : ℝ), HasDerivAt (fun e : ℝ => mem R j (g + s * (e * c)))
      ((∑ i ∈ range (j + 1), R' i) * (s * c)) 0 := by
    intro j c s
    have h := mem_deriv hR j
    have h' : HasDerivAt (mem R j) (∑ i ∈ range (j + 1), R' i) (g + s * (0 * c)) := by simpa using h
    exact h'.comp (0:ℝ) (lin c s)
  have P := ((comp (min k l) (T l - T k) 1).add (comp (min k m) (T m - T k) 1)).exp
  have N := ((comp (min k l) (T l - T k) (-1)).add (comp (min k m) (T m - T k) (-1))).exp
  have hB := P.sub N
  have hf : ContinuousAt (fun e : ℝ => w k * w l * w m * exp (mem R (min l m) (e * (T m - T l)))) 0 := by
    have c1 : ContinuousAt (fun e : ℝ => e * (T m - T l)) 0 := by fun_prop
    have c2 : ContinuousAt (mem R (min l m)) (0 * (T m - T l)) := by simpa using mem_cont hc (min l m)
    have c3 : ContinuousAt (fun e : ℝ => mem R (min l m) (e * (T m - T l))) 0 := ContinuousAt.comp (f := fun e : ℝ => e * (T m - T l)) c2 c1
    exact continuousAt_const.mul (Real.continuous_exp.continuousAt.comp c3)
  have H := deriv_mul_zero hf hB (by simp)
  convert H using 1
  · funext e; unfold piece; simp only [Pi.add_apply, Pi.sub_apply, one_mul, neg_mul, ← sub_eq_add_neg]
  · simp only [Pi.add_apply, zero_mul, mul_zero, add_zero]; ring

theorem exact3_deriv (n : ℕ) {w T : ℕ → ℝ} {R : ℕ → ℝ → ℝ} {R' : ℕ → ℝ} {g : ℝ}
    (hR : ∀ i, HasDerivAt (R i) (R' i) g) (hc : ∀ i, ContinuousAt (R i) 0) :
    HasDerivAt (exact3 n w T R g)
      (12 * coef n w T (fun k => mem R k g) (fun k => mem R k 0) (fun k => -∑ i ∈ range (k + 1), R' i)) 0 := by
  have H := (HasDerivAt.fun_sum (u := range n) (fun k _ => HasDerivAt.fun_sum (u := range n) (fun l _ =>
    HasDerivAt.fun_sum (u := range n) (fun m _ => piece_deriv (w := w) (T := T) hR hc k l m)))).const_mul 3
  have E : exact3 n w T R g = fun y => 3 * ∑ i ∈ range n, ∑ j ∈ range n, ∑ m ∈ range n, piece w T R g i j m y := rfl
  rw [E]
  refine H.congr_deriv ?_
  symm
  have hs : ∀ k, ∑ l ∈ range n, ∑ m ∈ range n, term w T (fun k => mem R k g) (fun k => mem R k 0) (fun k => -∑ i ∈ range (k + 1), R' i) k l m
      = ∑ l ∈ range n, ∑ m ∈ range n, term w T (fun k => mem R k g) (fun k => mem R k 0) (fun k => -∑ i ∈ range (k + 1), R' i) k m l := by
    intro k; exact sum_comm
  have h12 : 12 * coef n w T (fun k => mem R k g) (fun k => mem R k 0) (fun k => -∑ i ∈ range (k + 1), R' i)
      = 6 * ∑ k ∈ range n, ∑ l ∈ range n, ∑ m ∈ range n, (term w T (fun k => mem R k g) (fun k => mem R k 0) (fun k => -∑ i ∈ range (k + 1), R' i) k l m
        + term w T (fun k => mem R k g) (fun k => mem R k 0) (fun k => -∑ i ∈ range (k + 1), R' i) k m l) := by
    simp only [sum_add_distrib]
    rw [← sum_congr rfl (fun k _ => hs k)]; unfold coef; ring
  rw [h12]
  simp only [mul_sum]
  apply sum_congr rfl; intro k _; apply sum_congr rfl; intro l _; apply sum_congr rfl; intro m _
  unfold term
  rw [min_comm m l]
  simp only [exp_add]; ring

/-- THE THEOREM. Any number of zones (two or more), any brightness, any strength of flicker.
    If every memory is weaker at the gap than at no gap and still fading there, then for all short enough
    travel times the light rises slowly and falls fast. -/
theorem falling_matter_any_zones {n : ℕ} (hn : 2 ≤ n) {w T : ℕ → ℝ} {R : ℕ → ℝ → ℝ} {R' : ℕ → ℝ} {g : ℝ}
    (hw : ∀ k, 0 < w k) (hT : StrictMono T)
    (hR : ∀ i, HasDerivAt (R i) (R' i) g) (hc : ∀ i, ContinuousAt (R i) 0)
    (hfade : ∀ i, R' i < 0) (hless : ∀ i, R i g < R i 0) :
    ∃ d > 0, ∀ e, 0 < e → e < d → exact3 n w T R g e < 0 := by
  have hr : ∀ k, 0 < (fun k => -∑ i ∈ range (k + 1), R' i) k := by
    intro k; simp only
    have : ∑ i ∈ range (k + 1), R' i < 0 := sum_neg (fun i _ => hfade i) ⟨0, mem_range.mpr (by omega)⟩
    linarith
  have hS : StrictMono fun k => (fun k => mem R k 0) k - (fun k => mem R k g) k := by
    apply strictMono_nat_of_lt_succ; intro k; simp only [mem]
    rw [sum_range_succ (fun i => R i 0) (k + 1), sum_range_succ (fun i => R i g) (k + 1)]
    linarith [hless (k + 1)]
  have hneg := many_zones hn hw hT hr hS
  have H := exact3_deriv n (w := w) (T := T) hR hc
  have h0 : exact3 n w T R g 0 = 0 := by simp [exact3, piece]
  rw [hasDerivAt_iff_tendsto_slope] at H
  have ev := H.eventually (gt_mem_nhds (show 12 * coef n w T (fun k => mem R k g) (fun k => mem R k 0) (fun k => -∑ i ∈ range (k + 1), R' i) < 0 by linarith))
  rw [eventually_nhdsWithin_iff, Metric.eventually_nhds_iff] at ev
  obtain ⟨d, hd, hh⟩ := ev
  refine ⟨d, hd, fun e he hed => ?_⟩
  have := hh (y := e) (by simpa [Real.dist_eq, abs_of_pos he] using hed) (by simpa using he.ne')
  rw [slope_def_field, h0, sub_zero, sub_zero] at this
  by_contra hcon
  exact absurd this (not_lt.mpr (div_nonneg (not_lt.mp hcon) he.le))

/-! ## From Gaussian noise to the formula -/
open MeasureTheory ProbabilityTheory

/-- Independent, steady Gaussian noises G i t with autocovariances R i: every weighted sum of values at three
    times is a centred normal variable with the variance that the autocovariances give. -/
structure Noise {Ω : Type*} [MeasurableSpace Ω] (μ : Measure Ω) (G : ℕ → ℝ → Ω → ℝ) (R : ℕ → ℝ → ℝ) (N : ℕ) : Prop where
  even : ∀ i x, R i (-x) = R i x
  meas : ∀ i t, AEMeasurable (G i t) μ
  gauss : ∀ (a : ℕ → Fin 3 → ℝ) (τ : Fin 3 → ℝ), ∃ v : NNReal,
    (v : ℝ) = ∑ i ∈ range N, ∑ j, ∑ j', a i j * a i j' * R i (τ j - τ j') ∧
    μ.map (fun ω => ∑ i ∈ range N, ∑ j, a i j * G i (τ j) ω) = gaussianReal 0 v

variable {Ω : Type*} [MeasurableSpace Ω] {μ : Measure Ω} {G : ℕ → ℝ → Ω → ℝ} {R : ℕ → ℝ → ℝ} {N : ℕ}

/-- What reaches zone k at time t: the product of all disturbances so far, each exp(G - R(0)/2). -/
def flow (G : ℕ → ℝ → Ω → ℝ) (R : ℕ → ℝ → ℝ) (T : ℕ → ℝ) (k : ℕ) (t : ℝ) (ω : Ω) : ℝ :=
  exp (∑ i ∈ range (k + 1), (G i (t - T k) ω - R i 0 / 2))

/-- The light: every zone shines in proportion to what reaches it. -/
def light (n : ℕ) (w : ℕ → ℝ) (G : ℕ → ℝ → Ω → ℝ) (R : ℕ → ℝ → ℝ) (T : ℕ → ℝ) (t : ℝ) (ω : Ω) : ℝ :=
  ∑ k ∈ range n, w k * flow G R T k t ω

def on (k i : ℕ) : ℝ := if i ≤ k then 1 else 0

theorem sum_on {k : ℕ} (hk : k < N) (f : ℕ → ℝ) : ∑ i ∈ range N, on k i * f i = ∑ i ∈ range (k + 1), f i := by
  have hs : range (k + 1) ⊆ range N := by intro x hx; simp only [mem_range] at *; omega
  rw [← sum_subset hs (f := fun i => on k i * f i)]
  · apply sum_congr rfl; intro i hi; have : i ≤ k := by simp only [mem_range] at hi; omega
    simp [on, this]
  · intro i _ hi; have : ¬ i ≤ k := by simp only [mem_range] at hi; omega
    simp [on, this]

theorem on_mul (k l i : ℕ) : on k i * on l i = on (min k l) i := by
  unfold on; by_cases h1 : i ≤ k <;> by_cases h2 : i ≤ l <;> simp [h1, h2]

/-- Three arrivals multiplied: value and existence of the average. -/
theorem triple (hG : Noise μ G R N) (T : ℕ → ℝ) {k l m : ℕ} (hk : k < N) (hl : l < N) (hm : m < N) (t1 t2 t3 : ℝ) :
    Integrable (fun ω => flow G R T k t1 ω * flow G R T l t2 ω * flow G R T m t3 ω) μ ∧
    ∫ ω, flow G R T k t1 ω * flow G R T l t2 ω * flow G R T m t3 ω ∂μ
      = exp (mem R (min k l) ((t1 - T k) - (t2 - T l)) + mem R (min k m) ((t1 - T k) - (t3 - T m))
          + mem R (min l m) ((t2 - T l) - (t3 - T m))) := by
  obtain ⟨v, hv, hlaw⟩ := hG.gauss (fun i => ![on k i, on l i, on m i]) ![t1 - T k, t2 - T l, t3 - T m]
  set Y : Ω → ℝ := fun ω => ∑ i ∈ range N, ∑ j, (![on k i, on l i, on m i] : Fin 3 → ℝ) j * G i ((![t1 - T k, t2 - T l, t3 - T m] : Fin 3 → ℝ) j) ω with hY
  have hYm : AEMeasurable Y μ := by
    apply Finset.aemeasurable_fun_sum; intro i _; apply Finset.aemeasurable_fun_sum; intro j _
    exact (hG.meas i _).const_mul _
  set c : ℝ := -(∑ i ∈ range (k + 1), R i 0 / 2 + ∑ i ∈ range (l + 1), R i 0 / 2 + ∑ i ∈ range (m + 1), R i 0 / 2) with hc
  have hprod : (fun ω => flow G R T k t1 ω * flow G R T l t2 ω * flow G R T m t3 ω) = fun ω => exp c * exp (1 * Y ω) := by
    funext ω
    have e : Y ω = ∑ i ∈ range (k + 1), G i (t1 - T k) ω + ∑ i ∈ range (l + 1), G i (t2 - T l) ω + ∑ i ∈ range (m + 1), G i (t3 - T m) ω := by
      rw [← sum_on hk, ← sum_on hl, ← sum_on hm, ← sum_add_distrib, ← sum_add_distrib, hY]
      apply sum_congr rfl; intro i _; simp [Fin.sum_univ_three]
    unfold flow
    rw [← exp_add, ← exp_add, ← exp_add, e, hc]
    simp only [sum_sub_distrib]; congr 1; ring
  have hint : Integrable (fun ω => exp (1 * Y ω)) μ := by
    have h1 : Integrable (fun x : ℝ => exp (1 * x)) (μ.map Y) := by rw [hlaw]; exact integrable_exp_mul_gaussianReal 1
    exact h1.comp_aemeasurable hYm
  have hmgf : ∫ ω, exp (1 * Y ω) ∂μ = exp (v / 2) := by
    have h1 : mgf Y μ 1 = exp (0 * 1 + v * 1 ^ 2 / 2) := mgf_gaussianReal ⟨hYm, hlaw⟩ 1
    unfold mgf at h1; rw [h1]; congr 1; ring
  have hvar : (v : ℝ) / 2 + c = mem R (min k l) ((t1 - T k) - (t2 - T l)) + mem R (min k m) ((t1 - T k) - (t3 - T m))
          + mem R (min l m) ((t2 - T l) - (t3 - T m)) := by
    unfold mem
    have hkl : min k l < N := by omega
    have hkm : min k m < N := by omega
    have hlm : min l m < N := by omega
    rw [hv, hc, ← sum_on hkl, ← sum_on hkm, ← sum_on hlm, ← sum_on hk, ← sum_on hl, ← sum_on hm, ← sum_add_distrib,
      ← sum_add_distrib, ← sum_add_distrib, ← sum_add_distrib, sum_div, ← sum_neg_distrib, ← sum_add_distrib]
    apply sum_congr rfl; intro i _
    have s1 := hG.even i ((t1 - T k) - (t2 - T l))
    have s2 := hG.even i ((t1 - T k) - (t3 - T m))
    have s3 := hG.even i ((t2 - T l) - (t3 - T m))
    rw [neg_sub] at s1 s2 s3
    have q1 : on k i * on k i = on k i := by rw [on_mul]; simp
    have q2 : on l i * on l i = on l i := by rw [on_mul]; simp
    have q3 : on m i * on m i = on m i := by rw [on_mul]; simp
    simp only [Fin.sum_univ_three, Matrix.cons_val_zero, Matrix.cons_val_one, Matrix.cons_val_two, Matrix.head_cons, Matrix.tail_cons, sub_self]
    rw [s1, s2, s3, ← on_mul k l, ← on_mul k m, ← on_mul l m, q1, q2, q3]; ring
  refine ⟨by rw [hprod]; exact hint.const_mul _, ?_⟩
  rw [hprod, integral_const_mul, hmgf, ← exp_add, add_comm, hvar]

/-- Average of the light at three moments multiplied. -/
theorem light3 (hG : Noise μ G R N) (T w : ℕ → ℝ) {n : ℕ} (hn : n ≤ N) (t1 t2 t3 : ℝ) :
    Integrable (fun ω => light n w G R T t1 ω * light n w G R T t2 ω * light n w G R T t3 ω) μ ∧
    ∫ ω, light n w G R T t1 ω * light n w G R T t2 ω * light n w G R T t3 ω ∂μ
      = ∑ k ∈ range n, ∑ l ∈ range n, ∑ m ∈ range n, w k * w l * w m *
          exp (mem R (min k l) ((t1 - T k) - (t2 - T l)) + mem R (min k m) ((t1 - T k) - (t3 - T m))
            + mem R (min l m) ((t2 - T l) - (t3 - T m))) := by
  have hx : (fun ω => light n w G R T t1 ω * light n w G R T t2 ω * light n w G R T t3 ω) = fun ω =>
      ∑ k ∈ range n, ∑ l ∈ range n, ∑ m ∈ range n, w k * w l * w m * (flow G R T k t1 ω * flow G R T l t2 ω * flow G R T m t3 ω) := by
    funext ω; unfold light
    rw [sum_mul_sum, sum_mul]; apply sum_congr rfl; intro k _
    rw [sum_mul]; apply sum_congr rfl; intro l _
    rw [mul_sum]; apply sum_congr rfl; intro m _; ring
  have hi : ∀ k ∈ range n, ∀ l ∈ range n, ∀ m ∈ range n, Integrable (fun ω => w k * w l * w m * (flow G R T k t1 ω * flow G R T l t2 ω * flow G R T m t3 ω)) μ := by
    intro k hk l hl m hm; simp only [mem_range] at hk hl hm
    exact (triple hG T (by omega) (by omega) (by omega) t1 t2 t3).1.const_mul _
  rw [hx]
  refine ⟨integrable_finsetSum _ fun k hk => integrable_finsetSum _ fun l hl => integrable_finsetSum _ fun m hm => hi k hk l hl m hm, ?_⟩
  rw [integral_finsetSum _ (fun k hk => integrable_finsetSum _ fun l hl => integrable_finsetSum _ fun m hm => hi k hk l hl m hm)]
  apply sum_congr rfl; intro k hk
  rw [integral_finsetSum _ (fun l hl => integrable_finsetSum _ fun m hm => hi k hk l hl m hm)]
  apply sum_congr rfl; intro l hl
  rw [integral_finsetSum _ (fun m hm => hi k hk l hl m hm)]
  apply sum_congr rfl; intro m hm
  simp only [mem_range] at hk hl hm
  rw [integral_const_mul, (triple hG T (by omega) (by omega) (by omega) t1 t2 t3).2]

theorem mem_even (hG : Noise μ G R N) (k : ℕ) (x : ℝ) : mem R k (-x) = mem R k x := by
  unfold mem; exact sum_congr rfl (fun i _ => hG.even i x)

/-- THE FORMULA, derived: the average cubed change of the light is exact3. -/
theorem light_cubed (hG : Noise μ G R N) (T w : ℕ → ℝ) {n : ℕ} (hn : n ≤ N) (g e t : ℝ) :
    ∫ ω, (light n w G R (fun k => e * T k) (t + g) ω - light n w G R (fun k => e * T k) t ω) ^ 3 ∂μ = exact3 n w T R g e := by
  set A := fun ω => light n w G R (fun k => e * T k) (t + g) ω
  set B := fun ω => light n w G R (fun k => e * T k) t ω
  have a := light3 hG (fun k => e * T k) w hn (t + g) (t + g) (t + g)
  have b := light3 hG (fun k => e * T k) w hn t t t
  have c := light3 hG (fun k => e * T k) w hn (t + g) t t
  have d := light3 hG (fun k => e * T k) w hn t (t + g) (t + g)
  have hx : (fun ω => (light n w G R (fun k => e * T k) (t + g) ω - light n w G R (fun k => e * T k) t ω) ^ 3) = fun ω =>
      (A ω * A ω * A ω - B ω * B ω * B ω) + 3 * (A ω * B ω * B ω - B ω * A ω * A ω) := by funext ω; simp only [A, B]; ring
  have split : ∫ ω, ((A ω * A ω * A ω - B ω * B ω * B ω) + 3 * (A ω * B ω * B ω - B ω * A ω * A ω)) ∂μ
      = (∫ ω, A ω * A ω * A ω ∂μ - ∫ ω, B ω * B ω * B ω ∂μ) + 3 * (∫ ω, A ω * B ω * B ω ∂μ - ∫ ω, B ω * A ω * A ω ∂μ) := by
    have p1 : Integrable (fun ω => A ω * A ω * A ω - B ω * B ω * B ω) μ := a.1.sub b.1
    have p2 : Integrable (fun ω => 3 * (A ω * B ω * B ω - B ω * A ω * A ω)) μ := (c.1.sub d.1).const_mul 3
    have s1 : ∫ ω, (A ω * A ω * A ω - B ω * B ω * B ω) ∂μ = ∫ ω, A ω * A ω * A ω ∂μ - ∫ ω, B ω * B ω * B ω ∂μ := integral_sub a.1 b.1
    have s2 : ∫ ω, (A ω * B ω * B ω - B ω * A ω * A ω) ∂μ = ∫ ω, A ω * B ω * B ω ∂μ - ∫ ω, B ω * A ω * A ω ∂μ := integral_sub c.1 d.1
    rw [integral_add p1 p2, integral_const_mul, s1, s2]
  have a2 := a.2
  have b2 := b.2
  have c2 := c.2
  have d2 := d.2
  rw [hx, split]
  simp only [A, B]
  rw [a2, b2, c2, d2]
  have ab : ∑ k ∈ range n, ∑ l ∈ range n, ∑ m ∈ range n, w k * w l * w m *
          exp (mem R (min k l) ((t + g - e * T k) - (t + g - e * T l)) + mem R (min k m) ((t + g - e * T k) - (t + g - e * T m))
            + mem R (min l m) ((t + g - e * T l) - (t + g - e * T m)))
      = ∑ k ∈ range n, ∑ l ∈ range n, ∑ m ∈ range n, w k * w l * w m *
          exp (mem R (min k l) ((t - e * T k) - (t - e * T l)) + mem R (min k m) ((t - e * T k) - (t - e * T m))
            + mem R (min l m) ((t - e * T l) - (t - e * T m))) := by
    apply sum_congr rfl; intro k _; apply sum_congr rfl; intro l _; apply sum_congr rfl; intro m _
    congr 3 <;> ring_nf
  rw [ab, sub_self, zero_add]
  unfold exact3
  rw [← sum_sub_distrib]; congr 1; apply sum_congr rfl; intro k _
  rw [← sum_sub_distrib]; apply sum_congr rfl; intro l _
  rw [← sum_sub_distrib]; apply sum_congr rfl; intro m _
  unfold piece
  have h1 : (t + g - e * T k) - (t - e * T l) = g + e * (T l - T k) := by ring
  have h2 : (t + g - e * T k) - (t - e * T m) = g + e * (T m - T k) := by ring
  have h3 : (t - e * T l) - (t - e * T m) = e * (T m - T l) := by ring
  have h4 : (t - e * T k) - (t + g - e * T l) = -(g - e * (T l - T k)) := by ring
  have h5 : (t - e * T k) - (t + g - e * T m) = -(g - e * (T m - T k)) := by ring
  have h6 : (t + g - e * T l) - (t + g - e * T m) = e * (T m - T l) := by ring
  rw [h1, h2, h3, h4, h5, h6, mem_even hG, mem_even hG, exp_add _ (mem R (min l m) _), exp_add _ (mem R (min l m) _)]; ring

/-- THE WHOLE STATEMENT, from the noise to the arrow. -/
theorem falling_matter_light (hG : Noise μ G R N) {n : ℕ} (hn2 : 2 ≤ n) (hn : n ≤ N) {w T : ℕ → ℝ} {R' : ℕ → ℝ} {g : ℝ}
    (hw : ∀ k, 0 < w k) (hT : StrictMono T) (hR : ∀ i, HasDerivAt (R i) (R' i) g) (hc : ∀ i, ContinuousAt (R i) 0)
    (hfade : ∀ i, R' i < 0) (hless : ∀ i, R i g < R i 0) :
    ∃ d > 0, ∀ e, 0 < e → e < d → ∀ t,
      ∫ ω, (light n w G R (fun k => e * T k) (t + g) ω - light n w G R (fun k => e * T k) t ω) ^ 3 ∂μ < 0 := by
  obtain ⟨d, hd, h⟩ := falling_matter_any_zones hn2 hw hT hR hc hfade hless
  exact ⟨d, hd, fun e h0 h1 t => by rw [light_cubed hG T w hn g e t]; exact h e h0 h1⟩

/-! ## What an observed arrow rules out, whatever the source -/

/-- If the light looks the same when the film runs backwards (the pair now, later has the same law as later, now),
    every odd measure of change averages to zero. No model is assumed. -/
theorem reversible_no_arrow {X Y : Ω → ℝ} (hX : AEMeasurable X μ) (hY : AEMeasurable Y μ)
    (h : μ.map (fun ω => (X ω, Y ω)) = μ.map (fun ω => (Y ω, X ω))) : ∫ ω, (Y ω - X ω) ^ 3 ∂μ = 0 := by
  have m1 : AEStronglyMeasurable (fun p : ℝ × ℝ => (p.2 - p.1) ^ 3) (μ.map (fun ω => (X ω, Y ω))) := by fun_prop
  have m2 : AEStronglyMeasurable (fun p : ℝ × ℝ => (p.2 - p.1) ^ 3) (μ.map (fun ω => (Y ω, X ω))) := by fun_prop
  have a : ∫ ω, (Y ω - X ω) ^ 3 ∂μ = ∫ p, (p.2 - p.1) ^ 3 ∂(μ.map (fun ω => (X ω, Y ω))) := (integral_map (hX.prodMk hY) m1).symm
  have b : ∫ ω, (X ω - Y ω) ^ 3 ∂μ = ∫ p, (p.2 - p.1) ^ 3 ∂(μ.map (fun ω => (Y ω, X ω))) := (integral_map (hY.prodMk hX) m2).symm
  have c : ∫ ω, (X ω - Y ω) ^ 3 ∂μ = - ∫ ω, (Y ω - X ω) ^ 3 ∂μ := by
    rw [← integral_neg]; congr 1; funext ω; ring
  rw [h, ← b, c] at a; linarith

/-- One zone without delay: any light that depends only on the present state of a reversible source, however
    crooked the dependence f, has no arrow. -/
theorem one_zone_no_arrow {E : Type*} [MeasurableSpace E] {U V : Ω → E} (hU : AEMeasurable U μ) (hV : AEMeasurable V μ)
    (h : μ.map (fun ω => (U ω, V ω)) = μ.map (fun ω => (V ω, U ω))) {f : E → ℝ} (hf : Measurable f) :
    ∫ ω, (f (V ω) - f (U ω)) ^ 3 ∂μ = 0 := by
  apply reversible_no_arrow (hf.comp_aemeasurable hU) (hf.comp_aemeasurable hV)
  have F : Measurable (fun p : E × E => (f p.1, f p.2)) := by fun_prop
  have a := AEMeasurable.map_map_of_aemeasurable (μ := μ) F.aemeasurable (hU.prodMk hV)
  have b := AEMeasurable.map_map_of_aemeasurable (μ := μ) F.aemeasurable (hV.prodMk hU)
  have a' : μ.map (fun ω => (f (U ω), f (V ω))) = (μ.map (fun ω => (U ω, V ω))).map (fun p : E × E => (f p.1, f p.2)) := a.symm
  have b' : μ.map (fun ω => (f (V ω), f (U ω))) = (μ.map (fun ω => (V ω, U ω))).map (fun p : E × E => (f p.1, f p.2)) := b.symm
  show μ.map (fun ω => (f (U ω), f (V ω))) = μ.map (fun ω => (f (V ω), f (U ω)))
  rw [a', b', h]

/-- Turned around: a measured arrow proves that the source is not reversible. -/
theorem arrow_means_irreversible {X Y : Ω → ℝ} (hX : AEMeasurable X μ) (hY : AEMeasurable Y μ)
    (h : ∫ ω, (Y ω - X ω) ^ 3 ∂μ ≠ 0) : μ.map (fun ω => (X ω, Y ω)) ≠ μ.map (fun ω => (Y ω, X ω)) :=
  fun e => h (reversible_no_arrow hX hY e)

#print axioms light_cubed
#print axioms falling_matter_light
#print axioms one_zone_no_arrow
#print axioms arrow_means_irreversible
#print axioms many_zones
#print axioms falling_matter_any_zones
end
