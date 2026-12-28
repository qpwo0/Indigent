/-
  Any number of zones. The first-order part (in the travel times) of the average cubed change of light.
  w: light of each zone. T: when matter reaches it. Sg k, S0 k: summed memories of zones 0..k at the gap and at no gap.
  r k: how fast that summed memory fades at the gap.
-/
import Mathlib.Analysis.SpecialFunctions.Exp
import Mathlib.Analysis.SpecialFunctions.ExpDeriv
import Mathlib.Tactic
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

#print axioms many_zones
#print axioms falling_matter_any_zones
end
