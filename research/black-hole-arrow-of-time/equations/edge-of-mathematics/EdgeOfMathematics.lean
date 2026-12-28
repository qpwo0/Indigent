/-
Current edge of mathematics: machine-checked proofs.
Lean 4.36.0 with Mathlib v4.36.0. Known theorems, credited in EQUATIONS.md; none is claimed as new.
Every theorem rests only on propext, Classical.choice and Quot.sound.
Check with:  lake env lean EdgeOfMathematics.lean
-/
import Mathlib

set_option linter.all false
set_option linter.unusedSimpArgs false
set_option linter.deprecated false

namespace Edge

/-! ## Jacobian counterexample, Strassen, 3-4-1, union-closed (one element), three lonely runners -/
section Jacobiancoun

/-! Jacobian conjecture, dimension three -/
section Jacobian
variable {K : Type*} [Field K]
def f1 (x y z : K) : K := (1+x*y)^3*z + y^2*(1+x*y)*(4+3*x*y)
def f2 (x y z : K) : K := y + 3*x*(1+x*y)^2*z + 3*x*y^2*(4+3*x*y)
def f3 (x y z : K) : K := 2*x - 3*x^2*y - x^3*z
open MvPolynomial in
noncomputable def P : Fin 3 → MvPolynomial (Fin 3) ℚ :=
  ![(1+X 0*X 1)^3*X 2 + (X 1)^2*(1+X 0*X 1)*(4+3*X 0*X 1),
    X 1 + 3*X 0*(1+X 0*X 1)^2*X 2 + 3*X 0*(X 1)^2*(4+3*X 0*X 1),
    2*X 0 - 3*(X 0)^2*X 1 - (X 0)^3*X 2]
open MvPolynomial in
theorem jacobian_det : (Matrix.of fun i j => pderiv j (P i)).det = -2 := by
  have h3 : ∀ j : Fin 3, pderiv j (3 : MvPolynomial (Fin 3) ℚ) = 0 := fun j => by
    exact_mod_cast (pderiv j).map_natCast 3
  have h4 : ∀ j : Fin 3, pderiv j (4 : MvPolynomial (Fin 3) ℚ) = 0 := fun j => by
    exact_mod_cast (pderiv j).map_natCast 4
  have h2 : ∀ j : Fin 3, pderiv j (2 : MvPolynomial (Fin 3) ℚ) = 0 := fun j => by
    exact_mod_cast (pderiv j).map_natCast 2
  rw [Matrix.det_fin_three]
  simp [P, Derivation.leibniz, Derivation.leibniz_pow, pderiv_X, h2, h3, h4]
  ring
theorem collision :
    (f1 (0:ℚ) 0 (-1/4), f2 (0:ℚ) 0 (-1/4), f3 (0:ℚ) 0 (-1/4)) = (-1/4, 0, 0) ∧
    (f1 (1:ℚ) (-3/2) (13/2), f2 (1:ℚ) (-3/2) (13/2), f3 (1:ℚ) (-3/2) (13/2)) = (-1/4, 0, 0) ∧
    (f1 (-1:ℚ) (3/2) (13/2), f2 (-1:ℚ) (3/2) (13/2), f3 (-1:ℚ) (3/2) (13/2)) = (-1/4, 0, 0) := by
  refine ⟨?_, ?_, ?_⟩ <;> norm_num [f1, f2, f3]
end Jacobian

/-! Strassen, noncommutative entries -/
theorem strassen {R : Type*} [Ring R] (a b c d e f g h : R) :
    let m1 := (a+d)*(e+h); let m2 := (c+d)*e; let m3 := a*(f-h); let m4 := d*(g-e)
    let m5 := (a+b)*h; let m6 := (c-a)*(e+f); let m7 := (b-d)*(g+h)
    m1+m4-m5+m7 = a*e+b*g ∧ m3+m5 = a*f+b*h ∧ m2+m4 = c*e+d*g ∧ m1-m2+m3+m6 = c*f+d*h := by
  refine ⟨?_, ?_, ?_, ?_⟩ <;> noncomm_ring

/-! The 3-4-1 inequality -/
theorem three_four_one (t : ℝ) : 0 ≤ 3 + 4*Real.cos t + Real.cos (2*t) := by
  rw [Real.cos_two_mul]; nlinarith [sq_nonneg (1 + Real.cos t)]

/-! Union-closed families holding a singleton or a pair -/
theorem singleton_half {α : Type*} [DecidableEq α] (F : Finset (Finset α))
    (hF : ∀ A ∈ F, ∀ B ∈ F, A ∪ B ∈ F) (x : α) (hx : {x} ∈ F) :
    F.card ≤ 2 * (F.filter (x ∈ ·)).card := by
  have h : (F.filter (x ∉ ·)).card ≤ (F.filter (x ∈ ·)).card := by
    apply Finset.card_le_card_of_injOn (fun S => S ∪ {x})
    · intro S hS
      simp only [Finset.coe_filter, Set.mem_ofPred_eq] at hS ⊢
      exact ⟨hF _ hS.1 _ hx, by simp⟩
    · intro S hS T hT hST
      simp only [Finset.coe_filter, Set.mem_ofPred_eq] at hS hT
      have := congrArg (fun U => U.erase x) hST
      simpa [Finset.union_comm _ {x}, ← Finset.insert_eq, Finset.erase_insert hS.2, Finset.erase_insert hT.2] using this
  have := Finset.card_filter_add_card_filter_not (s := F) (x ∈ ·)
  omega

/-! Three lonely runners: speeds a, b coprime, time m/(a+b) -/
theorem lonely_three (a b : ℕ) (ha : 0 < a) (hb : 0 < b) (h : Nat.Coprime a b) :
    ∃ m : ℕ, (a+b ≤ 3*(m*a % (a+b)) ∧ 3*(m*a % (a+b)) ≤ 2*(a+b)) ∧
             (a+b ≤ 3*(m*b % (a+b)) ∧ 3*(m*b % (a+b)) ≤ 2*(a+b)) := by
  have hc : Nat.Coprime a (a+b) := by simpa using h
  obtain ⟨m, hm⟩ : ∃ m, m*a % (a+b) = (a+b)/2 := by
    obtain ⟨k, hk⟩ := Nat.exists_mul_mod_eq_one_of_coprime hc (by omega)
    refine ⟨k*((a+b)/2), ?_⟩
    have : k*((a+b)/2)*a = (a*k)*((a+b)/2) := by ring
    rw [this, Nat.mul_mod, hk.2, one_mul, Nat.mod_mod, Nat.mod_eq_of_lt (by omega)]
  refine ⟨m, ⟨by omega, by omega⟩, ?_⟩
  have hs : (m*a + m*b) % (a+b) = 0 := by rw [← Nat.mul_add]; simp
  have hlt := Nat.mod_lt (m*b) (show 0 < a+b by omega)
  rw [Nat.add_mod, hm] at hs
  have hd := Nat.dvd_of_mod_eq_zero hs
  obtain ⟨c, hc⟩ := hd
  have : c = 1 := by
    rcases c with _ | _ | c
    · simp at hc; omega
    · rfl
    · have := Nat.mul_le_mul_left (a+b) (show 2 ≤ c+1+1 by omega)
      omega
  subst this
  constructor <;> omega

end Jacobiancoun

/-! ## Jacobian: what still holds; union-closed (pair); zeta on Re s = 1; sharp lonely runner; halting times; Blichfeldt -/
section Jacobianwhat

/-! What still holds for the Jacobian question -/
theorem keller_dim_one {K : Type*} [Field K] [CharZero K] (p : Polynomial K) (a : K)
    (h : Polynomial.derivative p = Polynomial.C a) : ∃ b, p = Polynomial.C a * Polynomial.X + Polynomial.C b := by
  refine ⟨p.coeff 0, ?_⟩
  ext n
  rcases n with _ | _ | n
  · simp
  · have := congrArg (fun q => q.coeff 0) h
    simp [Polynomial.coeff_derivative] at this
    simp [this, Polynomial.coeff_C]
  · have := congrArg (fun q => q.coeff (n+1)) h
    simp [Polynomial.coeff_derivative, Polynomial.coeff_C] at this
    have h2 : ((n:K)+1+1) ≠ 0 := by exact_mod_cast (Nat.succ_ne_zero (n+1))
    simp [Polynomial.coeff_C, Polynomial.coeff_X]
    tauto

/-- A map of degree at most two, `F v = B v v + L v + c` with `B` symmetric. Its derivative at `m`
is `w ↦ 2 B m w + L w`. If that never kills a nonzero vector, `F` never sends two points to one. -/
theorem quadratic_injective {K V W : Type*} [Field K] [CharZero K] [AddCommGroup V] [Module K V]
    [AddCommGroup W] [Module K W] (B : V →ₗ[K] V →ₗ[K] W) (L : V →ₗ[K] W) (c : W)
    (hB : ∀ u v, B u v = B v u)
    (hJ : ∀ m w, (2:K) • B m w + L w = 0 → w = 0) :
    Function.Injective (fun v => B v v + L v + c) := by
  intro p q h
  have key : (2:K) • B ((2:K)⁻¹ • (p+q)) (p-q) + L (p-q) = 0 := by
    have h' : B p p + L p = B q q + L q := by simpa using h
    simp only [map_smul, LinearMap.smul_apply, smul_smul]
    rw [mul_inv_cancel₀ two_ne_zero, one_smul]
    simp only [map_add, map_sub, LinearMap.add_apply, hB q p]
    have : B p p + L p - (B q q + L q) = 0 := by rw [h']; abel
    rw [← this]; abel
  exact sub_eq_zero.mp (hJ _ _ key)

/-! Pair case -/
theorem pair_half {α : Type*} [DecidableEq α] (F : Finset (Finset α))
    (hF : ∀ A ∈ F, ∀ B ∈ F, A ∪ B ∈ F) (x y : α) (hxy : {x, y} ∈ F) :
    F.card ≤ 2 * (F.filter (x ∈ ·)).card ∨ F.card ≤ 2 * (F.filter (y ∈ ·)).card := by
  have h : (F.filter (fun S => ¬(x ∈ S ∨ y ∈ S))).card ≤ (F.filter (fun S => x ∈ S ∧ y ∈ S)).card := by
    apply Finset.card_le_card_of_injOn (fun S => S ∪ {x, y})
    · intro S hS
      simp only [Finset.mem_coe, Finset.mem_filter] at hS ⊢
      exact ⟨hF _ hS.1 _ hxy, by simp, by simp⟩
    · intro S hS T hT hST
      simp only [Finset.mem_coe, Finset.mem_filter, not_or] at hS hT
      have hST' : S ∪ {x, y} = T ∪ {x, y} := hST
      ext z
      have := Finset.ext_iff.mp hST' z
      simp only [Finset.mem_union, Finset.mem_insert, Finset.mem_singleton] at this
      constructor
      · intro hz
        have h1 : z ≠ x := fun e => hS.2.1 (e ▸ hz)
        have h2 : z ≠ y := fun e => hS.2.2 (e ▸ hz)
        tauto
      · intro hz
        have h1 : z ≠ x := fun e => hT.2.1 (e ▸ hz)
        have h2 : z ≠ y := fun e => hT.2.2 (e ▸ hz)
        tauto
  have h1 := Finset.card_filter_add_card_filter_not (s := F) (fun S => x ∈ S ∨ y ∈ S)
  have h2 := Finset.card_union_add_card_inter (F.filter (x ∈ ·)) (F.filter (y ∈ ·))
  rw [← Finset.filter_or, ← Finset.filter_and] at h2
  omega

/-! No zeros on Re s = 1 (from Mathlib) -/
theorem zeta_line_one (t : ℝ) : riemannZeta (1 + t * Complex.I) ≠ 0 :=
  riemannZeta_ne_zero_of_one_le_re (by simp)

/-! The lonely runner bound is sharp: speeds 1..k -/
theorem lonely_sharp (k : ℕ) (hk : 0 < k) (t : ℝ) :
    ∃ m : ℕ, 0 < m ∧ m ≤ k ∧ |m * t - round (m * t)| ≤ 1 / (k + 1) :=
  Real.exists_nat_abs_mul_sub_round_le t hk

/-! No computable bound on halting times -/
open Nat.Partrec Code in
theorem no_computable_time_bound :
    ¬ ∃ S : Code → ℕ, Computable S ∧ ∀ c x, x ∈ eval c 0 → x ∈ evaln (S c) c 0 := by
  rintro ⟨S, hS, h⟩
  apply ComputablePred.halting_problem 0
  have hc : Computable fun c => (evaln (S c) c 0).isSome :=
    (Primrec.option_isSome.to_comp).comp
      (primrec_evaln.to_comp.comp ((hS.pair Computable.id).pair (Computable.const 0)))
  refine ComputablePred.computable_iff.mpr ⟨_, hc, ?_⟩
  funext c
  apply propext
  constructor
  · intro hd
    exact Option.isSome_iff_exists.mpr ⟨_, h c _ (Part.get_mem hd)⟩
  · intro hs
    obtain ⟨x, hx⟩ := Option.isSome_iff_exists.mp hs
    exact Part.dom_iff_mem.mpr ⟨x, evaln_sound hx⟩

/-! Blichfeldt's inequality: soft balls never pile up to more than 2 -/
theorem blichfeldt {ι H : Type*} [Fintype ι] [Nonempty ι] [NormedAddCommGroup H] [InnerProductSpace ℝ H]
    (c : ι → H) (x : H) (hsep : ∀ i j, i ≠ j → 2 ≤ ‖c i - c j‖) :
    ∑ i, (2 - ‖c i - x‖^2) ≤ 2 := by
  classical
  set d := fun i => c i - x
  obtain ⟨m, hmd⟩ : ∃ m : ℝ, m = ((Fintype.card ι : ℕ) : ℝ) := ⟨_, rfl⟩
  have hm : 0 < m := by rw [hmd]; exact_mod_cast Fintype.card_pos
  have e1 : ∑ i, ∑ j, ‖c i - c j‖^2 = 2*m*∑ i, ‖d i‖^2 - 2*‖∑ i, d i‖^2 := by
    have : ∀ i j, ‖c i - c j‖^2 = ‖d i‖^2 - 2*inner ℝ (d i) (d j) + ‖d j‖^2 := by
      intro i j
      rw [← norm_sub_sq_real]; congr 2; simp [d]
    simp_rw [this, Finset.sum_add_distrib, Finset.sum_sub_distrib, ← Finset.mul_sum]
    rw [← real_inner_self_eq_norm_sq (∑ i, d i), sum_inner]
    simp_rw [inner_sum]
    simp [hmd, Finset.mul_sum]; ring_nf; rw [Finset.sum_mul]; ring
  have e2 : 4*(m*m - m) ≤ ∑ i, ∑ j, ‖c i - c j‖^2 := by
    have : ∀ i j, (4:ℝ) - (if i = j then 4 else 0) ≤ ‖c i - c j‖^2 := by
      intro i j
      split_ifs with hij
      · simp
      · nlinarith [hsep i j hij]
    calc 4*(m*m-m) = ∑ i : ι, ∑ j : ι, ((4:ℝ) - (if i = j then 4 else 0)) := by
          simp [hmd, Finset.sum_sub_distrib]; ring
      _ ≤ _ := Finset.sum_le_sum fun i _ => Finset.sum_le_sum fun j _ => this i j
  have e3 : 2*(m-1) ≤ ∑ i, ‖d i‖^2 := by
    have := sq_nonneg ‖∑ i, d i‖
    have h : m*(2*(m-1)) ≤ m*∑ i, ‖d i‖^2 := by nlinarith
    exact le_of_mul_le_mul_left h hm
  rw [Finset.sum_sub_distrib]
  simp only [Finset.sum_const, Finset.card_univ, nsmul_eq_mul]
  rw [← hmd]
  change m*2 - ∑ i, ‖d i‖^2 ≤ 2
  linarith

end Jacobianwhat

/-! ## Cycle double covers -/
section Cycledoublec

/-! The cycle double cover theorem for cubic graphs that carry the eight-flow.
A cubic multigraph is given by three half-edges at each vertex, `e v i` naming the edge of half-edge `i` at `v`;
each edge has exactly two half-edges. -/
abbrev V3 := Fin 3 → ZMod 2
def dot (a b : V3) : ZMod 2 := a 0 * b 0 + a 1 * b 1 + a 2 * b 2
def nz (a : V3) : ZMod 2 := if a = 0 then 0 else 1
set_option maxRecDepth 100000 in
set_option maxHeartbeats 4000000 in
set_option synthInstance.maxHeartbeats 2000000 in
set_option synthInstance.maxSize 4096 in
theorem parity : ∀ p1 p2 h1 h2 : V3, p1 ≠ 0 → p2 ≠ 0 → p1 + p2 ≠ 0 →
    dot h1 p1 = 0 → dot h2 p2 = 0 → dot (h1+h2) (p1+p2) = 0 →
    dot h1 p2 = nz h1 + nz h2 + nz (h1+h2) := by decide +kernel

variable {V E : Type*} [Fintype V] [Fintype E] [DecidableEq V] [DecidableEq E]

/-- the label proposed for half-edge `i` at `v`, up to the edge's own label -/
def nb (φ : E → V3) (e : V → Fin 3 → E) (v : V) (i : Fin 3) : V3 := φ (e v (i+1))

theorem dual_form (f : (E → V3) →ₗ[ZMod 2] ZMod 2) :
    ∃ h : E → V3, ∀ y, f y = ∑ a, dot (h a) (y a) := by
  refine ⟨fun a k => f (Pi.single a (Pi.single k 1)), fun y => ?_⟩
  have hy : y = ∑ a, ∑ k, y a k • (Pi.single a (Pi.single k 1) : E → V3) := by
    funext b l
    simp only [Finset.sum_apply, Pi.smul_apply, smul_eq_mul]
    rw [Finset.sum_eq_single b, Finset.sum_eq_single l]
    · simp
    · intro k _ hk; simp [Pi.single_apply, hk.symm]
    · simp
    · intro a _ ha; simp [Pi.single_apply, ha.symm]
    · simp
  conv_lhs => rw [hy]
  simp only [map_sum, map_add, map_smul, smul_eq_mul, dot, Fin.sum_univ_three]
  exact Finset.sum_congr rfl fun a _ => by ring

theorem dot_add_left (a b c : V3) : dot (a+b) c = dot a c + dot b c := by simp [dot]; ring
theorem dot_add_right (a b c : V3) : dot a (b+c) = dot a b + dot a c := by simp [dot]; ring
theorem dot_comm' (a b : V3) : dot a b = dot b a := by simp [dot]; ring
theorem dot_sum_right {ι} (s : Finset ι) (a : V3) (g : ι → V3) :
    dot a (∑ i ∈ s, g i) = ∑ i ∈ s, dot a (g i) := by
  classical
  induction s using Finset.induction with
  | empty => simp [dot]
  | insert i s hi ih => rw [Finset.sum_insert hi, Finset.sum_insert hi, dot_add_right, ih]
theorem dot_nondeg (a : V3) (h : ∀ b, dot b a = 0) : a = 0 := by
  revert h; revert a; decide

theorem zmod2_cases : ∀ q : ZMod 2, q = 0 ∨ q = 1 := by decide

set_option maxHeartbeats 2000000 in
/-- The system for the vertex values always has a solution. -/
theorem system_solvable (e : V → Fin 3 → E)
    (h2 : ∀ a, (Finset.univ.filter fun d : V × Fin 3 => e d.1 d.2 = a).card = 2)
    (φ : E → V3) (hφ : ∀ a, φ a ≠ 0) (hflow : ∀ v, φ (e v 0) + φ (e v 1) + φ (e v 2) = 0) :
    ∃ (t : V → V3) (r : E → ZMod 2), ∀ a,
      ∑ d ∈ Finset.univ.filter (fun d : V × Fin 3 => e d.1 d.2 = a), (t d.1 + nb φ e d.1 d.2) = r a • φ a := by
  let T : ((V → V3) × (E → ZMod 2)) →ₗ[ZMod 2] (E → V3) :=
    { toFun := fun x a => ∑ d ∈ Finset.univ.filter (fun d : V × Fin 3 => e d.1 d.2 = a), x.1 d.1 + x.2 a • φ a
      map_add' := by
        intro x y; funext a
        simp only [Prod.fst_add, Prod.snd_add, Pi.add_apply, Finset.sum_add_distrib, add_smul]; abel
      map_smul' := by
        intro c x; funext a
        simp only [Prod.smul_fst, Prod.smul_snd, Pi.smul_apply, RingHom.id_apply, smul_add, Finset.smul_sum, smul_eq_mul, mul_smul] }
  let c : E → V3 := fun a => ∑ d ∈ Finset.univ.filter (fun d : V × Fin 3 => e d.1 d.2 = a), nb φ e d.1 d.2
  have hc : c ∈ LinearMap.range T := by
    by_contra hn
    obtain ⟨f, hf1, hf2⟩ := Submodule.exists_le_ker_of_notMem hn
    obtain ⟨h, hh⟩ := dual_form f
    have hT : ∀ x, f (T x) = 0 := fun x => hf2 (LinearMap.mem_range_self T x)
    have regroup : ∀ g : V × Fin 3 → V3,
        ∑ a, dot (h a) (∑ d ∈ Finset.univ.filter (fun d : V × Fin 3 => e d.1 d.2 = a), g d)
          = ∑ v, ∑ i, dot (h (e v i)) (g (v, i)) := by
      intro g
      rw [← Fintype.sum_prod_type' (f := fun v i => dot (h (e v i)) (g (v, i)))]
      rw [← Finset.sum_fiberwise (s := Finset.univ) (g := fun d : V × Fin 3 => e d.1 d.2)]
      refine Finset.sum_congr rfl fun a _ => ?_
      rw [dot_sum_right]
      refine Finset.sum_congr rfl fun d hd => ?_
      rw [(Finset.mem_filter.mp hd).2]
    -- the functional kills each edge label
    have hperp : ∀ a, dot (h a) (φ a) = 0 := by
      intro a
      have := hT (0, Pi.single a 1)
      rw [hh] at this
      rw [Finset.sum_eq_single a] at this
      · simpa [T] using this
      · intro b _ hb; simp [T, Pi.single_apply, hb, dot]
      · simp
    -- and sums to zero at each vertex
    have hvert : ∀ v, h (e v 0) + h (e v 1) + h (e v 2) = 0 := by
      intro v
      apply dot_nondeg
      intro b
      have := hT (Pi.single v b, 0)
      rw [hh] at this
      have e1 : ∀ a, T (Pi.single v b, 0) a = ∑ d ∈ Finset.univ.filter (fun d : V × Fin 3 => e d.1 d.2 = a), (Pi.single v b : V → V3) d.1 := by
        intro a; simp [T]
      simp_rw [e1] at this
      rw [regroup (fun d => (Pi.single v b : V → V3) d.1)] at this
      rw [Finset.sum_eq_single v] at this
      · simp only [Pi.single_eq_same, Fin.sum_univ_three] at this
        rw [dot_comm', dot_add_left, dot_add_left]; exact this
      · intro w _ hw; simp [Pi.single_apply, hw, dot]
      · simp
    apply hf1
    rw [hh]
    refine (regroup (fun d => nb φ e d.1 d.2)).trans ?_
    have hS : ∀ v, ∑ i, dot (h (e v i)) (nb φ e v i) = ∑ i, nz (h (e v i)) := by
      intro v
      have h3 : h (e v 2) = h (e v 0) + h (e v 1) := by
        have := hvert v
        have h' := eq_neg_of_add_eq_zero_right this
        rw [h']; funext k; simp [CharTwo.neg_eq]
      have p3 : φ (e v 2) = φ (e v 0) + φ (e v 1) := by
        have h' := eq_neg_of_add_eq_zero_right (hflow v)
        rw [h']; funext k; simp [CharTwo.neg_eq]
      have q0 := hperp (e v 0)
      have q1 := hperp (e v 1)
      have q2 := hperp (e v 2)
      have key := parity (φ (e v 0)) (φ (e v 1)) (h (e v 0)) (h (e v 1)) (hφ _) (hφ _)
        (p3 ▸ hφ (e v 2)) q0 q1 (by rw [← h3, ← p3]; exact q2)
      simp only [Fin.sum_univ_three, nb]
      change dot (h (e v 0)) (φ (e v 1)) + dot (h (e v 1)) (φ (e v 2)) + dot (h (e v 2)) (φ (e v 0)) = _
      rw [h3, ← key, p3]
      rw [h3, p3] at q2
      simp only [dot_add_left, dot_add_right] at q2 ⊢
      rw [q0, q1] at *
      have z : ∀ a b : ZMod 2, 0 + b + (a + 0) = 0 → a + (b + 0) + (0 + b) = a := by decide
      exact z _ _ q2
    simp_rw [hS]
    rw [← Fintype.sum_prod_type' (f := fun v i => nz (h (e v i)))]
    rw [← Finset.sum_fiberwise (s := Finset.univ) (g := fun d : V × Fin 3 => e d.1 d.2)]
    refine Finset.sum_eq_zero fun a _ => ?_
    rw [Finset.sum_congr rfl (g := fun _ => nz (h a)) (fun d hd => by rw [(Finset.mem_filter.mp hd).2])]
    rw [Finset.sum_const, h2 a, two_nsmul]
    exact CharTwo.add_self_eq_zero _
  obtain ⟨⟨t, r⟩, htr⟩ := hc
  refine ⟨t, r, fun a => ?_⟩
  have := congrFun htr a
  simp only [T, c, LinearMap.coe_mk, AddHom.coe_mk] at this
  rw [Finset.sum_add_distrib, ← this]
  funext k
  have z : ∀ a b : ZMod 2, a + (a + b) = b := by decide
  simp only [Pi.add_apply]; exact z _ _

/-- Cycle double cover, cubic case with the eight-flow as input: every edge gets a set of exactly two of the
eight labels, and at each vertex each label occurs an even number of times (0 or 2). For each label the edges
carrying it therefore form disjoint loops, and every edge lies in exactly two of these eight families. -/
theorem cycle_double_cover (e : V → Fin 3 → E)
    (h2 : ∀ a, (Finset.univ.filter fun d : V × Fin 3 => e d.1 d.2 = a).card = 2)
    (φ : E → V3) (hφ : ∀ a, φ a ≠ 0) (hflow : ∀ v, φ (e v 0) + φ (e v 1) + φ (e v 2) = 0) :
    ∃ P : E → Finset V3, (∀ a, (P a).card = 2) ∧
      ∀ v s, Even (Finset.univ.filter fun i : Fin 3 => s ∈ P (e v i)).card := by
  obtain ⟨t, r, ht⟩ := system_solvable e h2 φ hφ hflow
  -- both ends of an edge propose the same pair
  have agree : ∀ a, ∃ x : V3, ∀ v i, e v i = a → t v + nb φ e v i = x ∨ t v + nb φ e v i = x + φ a := by
    intro a
    obtain ⟨d1, d2, hne, hs⟩ := Finset.card_eq_two.mp (h2 a)
    refine ⟨t d1.1 + nb φ e d1.1 d1.2, fun v i hvi => ?_⟩
    have hm : (v, i) ∈ (Finset.univ.filter fun d : V × Fin 3 => e d.1 d.2 = a) := by simp [hvi]
    rw [hs] at hm
    have hr := ht a
    rw [hs, Finset.sum_pair hne] at hr
    rcases Finset.mem_insert.mp hm with h | h
    · left; rw [← h]
    · have h' := Finset.mem_singleton.mp h
      rw [← h'] at hr
      have z : ∀ x y p : V3, ∀ q : ZMod 2, x + y = q • p → y = x ∨ y = x + p := by
        intro x y p q hq
        have hy : y = x + q • p := by
          rw [← hq]; funext k
          have : ∀ a b : ZMod 2, b = a + (a + b) := by decide
          exact this _ _
        have hq2 := zmod2_cases q
        rcases hq2 with h | h <;> subst h
        · left; simpa using hy
        · right; simpa using hy
      exact z _ _ _ _ hr
  choose x hx using agree
  refine ⟨fun a => {x a, x a + φ a}, fun a => ?_, fun v s => ?_⟩
  · apply Finset.card_pair
    intro h; exact hφ a (by simpa using h.symm)
  · have pair : ∀ i, s ∈ ({x (e v i), x (e v i) + φ (e v i)} : Finset V3) ↔
        (s = t v + nb φ e v i ∨ s = t v + nb φ e v i + φ (e v i)) := by
      intro i
      simp only [Finset.mem_insert, Finset.mem_singleton]
      have dbl : ∀ u w : V3, u + w + w = u := by
        intro u w; funext k
        have : ∀ a b : ZMod 2, a + b + b = a := by decide
        exact this _ _
      rcases hx _ v i rfl with h | h
      · rw [h]
      · rw [h, dbl]; tauto
    simp_rw [pair]
    have p3 : φ (e v 2) = φ (e v 0) + φ (e v 1) := by
      have h' := eq_neg_of_add_eq_zero_right (hflow v)
      rw [h']; funext k; simp [CharTwo.neg_eq]
    have fin : ∀ p q u : V3, p ≠ 0 → q ≠ 0 → p + q ≠ 0 →
        Even (Finset.univ.filter fun i : Fin 3 =>
          (u = (![q, p+q, p] i) ∨ u = (![q, p+q, p] i) + (![p, q, p+q] i))).card := by
      decide +kernel
    have mv : ∀ s t w : V3, s = t + w ↔ s + t = w := by
      intro s t w
      constructor
      · rintro rfl; funext k
        have : ∀ a b : ZMod 2, a + b + a = b := by decide
        exact this _ _
      · rintro rfl; funext k
        have : ∀ a b : ZMod 2, a = b + (a + b) := by decide
        exact this _ _
    have := fin (φ (e v 0)) (φ (e v 1)) (s + t v) (hφ _) (hφ _) (p3 ▸ hφ (e v 2))
    have cong : (Finset.univ.filter fun i : Fin 3 => (s = t v + nb φ e v i ∨ s = t v + nb φ e v i + φ (e v i)))
        = (Finset.univ.filter fun i : Fin 3 =>
          (s + t v = (![φ (e v 1), φ (e v 0) + φ (e v 1), φ (e v 0)] i) ∨
           s + t v = (![φ (e v 1), φ (e v 0) + φ (e v 1), φ (e v 0)] i) + (![φ (e v 0), φ (e v 1), φ (e v 0) + φ (e v 1)] i))) := by
      apply Finset.filter_congr
      intro i _
      fin_cases i
      · change (s = t v + φ (e v 1) ∨ s = t v + φ (e v 1) + φ (e v 0)) ↔
          (s + t v = φ (e v 1) ∨ s + t v = φ (e v 1) + φ (e v 0))
        rw [add_assoc, mv, mv]
      · change (s = t v + φ (e v 2) ∨ s = t v + φ (e v 2) + φ (e v 1)) ↔
          (s + t v = φ (e v 0) + φ (e v 1) ∨ s + t v = φ (e v 0) + φ (e v 1) + φ (e v 1))
        rw [p3, add_assoc (t v), mv s (t v) (φ (e v 0) + φ (e v 1)), mv s (t v) (φ (e v 0) + φ (e v 1) + φ (e v 1))]
      · change (s = t v + φ (e v 0) ∨ s = t v + φ (e v 0) + φ (e v 2)) ↔
          (s + t v = φ (e v 0) ∨ s + t v = φ (e v 0) + (φ (e v 0) + φ (e v 1)))
        rw [p3, add_assoc (t v), mv s (t v) (φ (e v 0)), mv s (t v) (φ (e v 0) + (φ (e v 0) + φ (e v 1)))]
    rw [cong]; exact this

end Cycledoublec

/-! ## Kakeya sets over finite fields -/
section Kakeyasetsov

open MvPolynomial in
/-! Kakeya sets over a finite field (Dvir) -/
theorem coeff_prod_top {F ι : Type*} [Field F] [DecidableEq ι] (S : Finset ι) (f : ι → Polynomial F) (m : ι → ℕ)
    (h : ∀ i ∈ S, (f i).natDegree ≤ m i) :
    (∏ i ∈ S, f i).natDegree ≤ ∑ i ∈ S, m i ∧
    (∏ i ∈ S, f i).coeff (∑ i ∈ S, m i) = ∏ i ∈ S, (f i).coeff (m i) := by
  induction S using Finset.induction with
  | empty => simp
  | insert i S hi ih =>
    have hS := ih fun j hj => h j (Finset.mem_insert_of_mem hj)
    have h0 := h i (Finset.mem_insert_self _ _)
    rw [Finset.prod_insert hi, Finset.sum_insert hi, Finset.prod_insert hi]
    refine ⟨Polynomial.natDegree_mul_le_of_le h0 hS.1, ?_⟩
    rw [Polynomial.coeff_mul_add_eq_of_natDegree_le h0 hS.1, hS.2]

theorem sum_multichoose (n q : ℕ) :
    ∑ d ∈ Finset.range (q+1), n.multichoose d = (n+1).multichoose q := by
  induction q with
  | zero => simp
  | succ q ih => rw [Finset.sum_range_succ, ih, Nat.multichoose_succ_succ]; ring

open MvPolynomial in
theorem dvir {F : Type} [Field F] [Fintype F] [DecidableEq F] (n : ℕ) (K : Finset (Fin n → F))
    (hK : ∀ b : Fin n → F, ∃ a : Fin n → F, ∀ t : F, a + t • b ∈ K) :
    (Fintype.card F + n - 1).choose n ≤ K.card := by
  classical
  obtain ⟨q, hq⟩ : ∃ q, Fintype.card F = q + 1 := ⟨Fintype.card F - 1, by have := Fintype.card_pos (α := F); omega⟩
  by_contra hlt
  push Not at hlt
  let D : Finset (Fin n →₀ ℕ) := (Finset.range (q+1)).biUnion fun d => Finset.finsuppAntidiag Finset.univ d
  have hDmem : ∀ s, s ∈ D ↔ ∑ i, s i ≤ q := by
    intro s; simp [D, Finset.mem_finsuppAntidiag, Nat.lt_succ_iff]
  have hDcard : D.card = (Fintype.card F + n - 1).choose n := by
    rw [Finset.card_biUnion]
    · simp_rw [Finset.card_finsuppAntidiag_nat_eq_multichoose]
      rw [Finset.card_univ, Fintype.card_fin, sum_multichoose, Nat.multichoose_eq, hq]
      have : n + 1 + q - 1 = q + n := by omega
      rw [this, show q + 1 + n - 1 = q + n by omega]
      exact Nat.choose_symm_add
    · intro a _ b _ hab
      rw [Function.onFun, Finset.disjoint_left]
      intro s h1 h2
      simp only [Finset.mem_finsuppAntidiag] at h1 h2
      exact hab (h1.1.symm.trans h2.1)
  -- a nonzero polynomial of degree at most q that vanishes on K
  let ev : (D → F) →ₗ[F] (K → F) :=
    { toFun := fun w x => ∑ s : D, w s * ∏ i, x.1 i ^ s.1 i
      map_add' := by intro u v; funext x; simp [add_mul, Finset.sum_add_distrib]
      map_smul' := by intro c v; funext x; simp [Finset.mul_sum, mul_assoc] }
  have hker : LinearMap.ker ev ≠ ⊥ := by
    apply LinearMap.ker_ne_bot_of_finrank_lt
    rw [Module.finrank_fintype_fun_eq_card, Module.finrank_fintype_fun_eq_card, Fintype.card_coe, Fintype.card_coe, hDcard]
    exact hlt
  obtain ⟨w, hw, hw0⟩ := Submodule.exists_mem_ne_zero_of_ne_bot hker
  let c : (Fin n →₀ ℕ) → F := fun s => if h : s ∈ D then w ⟨s, h⟩ else 0
  let supp := D.filter fun s => c s ≠ 0
  have hsupp : supp.Nonempty := by
    obtain ⟨s, hs⟩ := Function.ne_iff.mp hw0
    exact ⟨s.1, by simp [supp, c]; exact hs⟩
  have hvan : ∀ x ∈ K, ∑ s ∈ D, c s * ∏ i, x i ^ s i = 0 := by
    intro x hx
    have := congrFun (LinearMap.mem_ker.mp hw) ⟨x, hx⟩
    simp only [ev, LinearMap.coe_mk, AddHom.coe_mk, Pi.zero_apply] at this
    rw [← Finset.sum_coe_sort]
    simpa [c] using this
  -- top degree
  obtain ⟨s0, hs0, hmax⟩ := Finset.exists_max_image supp (fun s => ∑ i, s i) hsupp
  set d := ∑ i, s0 i
  have hdq : d ≤ q := (hDmem s0).mp (Finset.mem_filter.mp hs0).1
  -- the top part vanishes in every direction
  have htop : ∀ b : Fin n → F, ∑ s ∈ D.filter (fun s => ∑ i, s i = d), c s * ∏ i, b i ^ s i = 0 := by
    intro b
    obtain ⟨a, ha⟩ := hK b
    let l : Fin n → Polynomial F := fun i => Polynomial.C (a i) + Polynomial.C (b i) * Polynomial.X
    have hl : ∀ i, (l i).natDegree ≤ 1 := fun i => by
      rw [show l i = Polynomial.C (b i) * Polynomial.X + Polynomial.C (a i) from add_comm _ _]
      exact Polynomial.natDegree_linear_le
    have hl1 : ∀ i, (l i).coeff 1 = b i := fun i => by simp [l, Polynomial.coeff_C]
    have hp : ∀ s : Fin n →₀ ℕ, ∀ i ∈ Finset.univ, ((l i) ^ s i).natDegree ≤ s i := fun s i _ => by
      simpa using Polynomial.natDegree_pow_le_of_le (s i) (hl i)
    let g : Polynomial F := ∑ s ∈ D, Polynomial.C (c s) * ∏ i, (l i) ^ s i
    have hgdeg : g.natDegree ≤ d := by
      apply Polynomial.natDegree_sum_le_of_forall_le
      intro s hs
      by_cases h0 : c s = 0
      · simp [h0]
      · refine (Polynomial.natDegree_C_mul_le _ _).trans ((coeff_prod_top _ _ _ (hp s)).1.trans ?_)
        exact hmax s (Finset.mem_filter.mpr ⟨hs, h0⟩)
    have hg0 : g = 0 := by
      apply Polynomial.eq_zero_of_natDegree_lt_card_of_eval_eq_zero g (f := fun t : F => t) Function.injective_id
      · intro t
        have := hvan _ (ha t)
        simp only [g, Polynomial.eval_finsetSum, Polynomial.eval_mul, Polynomial.eval_C, Polynomial.eval_prod, Polynomial.eval_pow]
        rw [← this]
        refine Finset.sum_congr rfl fun s _ => ?_
        congr 1
        refine Finset.prod_congr rfl fun i _ => ?_
        simp only [l, Polynomial.eval_add, Polynomial.eval_mul, Polynomial.eval_C, Polynomial.eval_X, Pi.add_apply, Pi.smul_apply, smul_eq_mul]
        rw [mul_comm]
      · omega
    have hc : g.coeff d = 0 := by rw [hg0]; simp
    rw [← hc, Polynomial.finsetSum_coeff, Finset.sum_filter]
    refine Finset.sum_congr rfl fun s hs => ?_
    rw [Polynomial.coeff_C_mul]
    have hco := coeff_prod_top _ _ _ (hp s)
    split_ifs with h
    · rw [← h, hco.2]
      congr 1
      refine Finset.prod_congr rfl fun i _ => ?_
      have := Polynomial.coeff_pow_of_natDegree_le (hl i) (m := s i)
      rw [mul_one] at this
      rw [this, hl1]
    · by_cases h0 : c s = 0
      · simp [h0]
      · have hle := hmax s (Finset.mem_filter.mpr ⟨hs, h0⟩)
        have : (∏ i, (l i) ^ s i).natDegree < d := lt_of_le_of_lt hco.1 (lt_of_le_of_ne hle h)
        rw [Polynomial.coeff_eq_zero_of_natDegree_lt this, mul_zero]
  -- so it is the zero polynomial, although it holds the term s0
  let P : MvPolynomial (Fin n) F := ∑ s ∈ D.filter (fun s => ∑ i, s i = d), monomial s (c s)
  have hcoeff : ∀ s, P.coeff s = if s ∈ D.filter (fun s => ∑ i, s i = d) then c s else 0 := by
    intro s; simp only [P, MvPolynomial.coeff_sum, MvPolynomial.coeff_monomial]; rw [Finset.sum_ite_eq']
  have hP : P = 0 := by
    apply eq_zero_of_eval_eq_zero
    · intro v
      rw [← htop v]
      simp only [P, map_sum, eval_monomial]
      refine Finset.sum_congr rfl fun s _ => ?_
      rw [Finsupp.prod_fintype _ _ (by simp)]
    · rw [mem_restrictDegree]
      intro s hs i
      rw [mem_support_iff, hcoeff] at hs
      split_ifs at hs with h
      · have h1 := (Finset.mem_filter.mp h).2
        have := Finset.single_le_sum (f := fun i => s i) (fun _ _ => Nat.zero_le _) (Finset.mem_univ i)
        omega
      · exact absurd rfl hs
  have : P.coeff s0 = c s0 := by
    have hm : s0 ∈ D.filter (fun s => ∑ i, s i = d) := Finset.mem_filter.mpr ⟨(Finset.mem_filter.mp hs0).1, rfl⟩
    rw [hcoeff]; simp only [hm, if_true]
  rw [hP] at this
  exact (Finset.mem_filter.mp hs0).2 (by rw [← this]; simp)

end Kakeyasetsov

/-! ## Ramsey numbers -/
section Ramseynumber

/-! Ramsey numbers: upper bound -/
theorem ramsey_upper {V : Type*} [DecidableEq V] (G : SimpleGraph V) [DecidableRel G.Adj] :
    ∀ n s t : ℕ, s + t = n → ∀ S : Finset V, (s+t).choose s ≤ S.card →
      ∃ T ⊆ S, (G.IsClique T ∧ T.card = s+1) ∨ (Gᶜ.IsClique T ∧ T.card = t+1) := by
  intro n
  induction n with
  | zero =>
    intro s t h S hS
    obtain rfl : s = 0 := by omega
    obtain rfl : t = 0 := by omega
    obtain ⟨v, hv⟩ := Finset.card_pos.mp (by simpa using hS)
    exact ⟨{v}, by simpa using hv, Or.inl (by simp)⟩
  | succ n ih =>
    intro s t h S hS
    have hpos : 0 < S.card := lt_of_lt_of_le (Nat.choose_pos (by omega)) hS
    obtain ⟨v, hv⟩ := Finset.card_pos.mp hpos
    rcases s with _ | s
    · exact ⟨{v}, by simpa using hv, Or.inl (by simp)⟩
    rcases t with _ | t
    · exact ⟨{v}, by simpa using hv, Or.inr (by simp)⟩
    have hc : (s+1+(t+1)).choose (s+1) = (s+(t+1)).choose s + (s+1+t).choose (s+1) := by
      rw [show s+1+(t+1) = (s+t+1)+1 by ring, Nat.choose_succ_succ, show s+(t+1) = s+t+1 by ring, show s+1+t = s+t+1 by ring]
    let A := (S.erase v).filter (G.Adj v)
    let B := (S.erase v).filter (fun w => ¬ G.Adj v w)
    have hAB : A.card + B.card = S.card - 1 := by
      rw [← Finset.card_erase_of_mem hv]; exact Finset.card_filter_add_card_filter_not _
    have hAS : A ⊆ S := (Finset.filter_subset _ _).trans (Finset.erase_subset _ _)
    have hBS : B ⊆ S := (Finset.filter_subset _ _).trans (Finset.erase_subset _ _)
    have : (s+(t+1)).choose s ≤ A.card ∨ (s+1+t).choose (s+1) ≤ B.card := by omega
    rcases this with hA | hB
    · obtain ⟨T, hT, h1 | h1⟩ := ih s (t+1) (by omega) A hA
      · refine ⟨insert v T, Finset.insert_subset hv (hT.trans hAS), Or.inl ⟨?_, ?_⟩⟩
        · rw [Finset.coe_insert]
          exact h1.1.insert fun w hw _ => (Finset.mem_filter.mp (hT hw)).2
        · rw [Finset.card_insert_of_notMem, h1.2]
          intro hvT; have := (Finset.mem_filter.mp (hT hvT)).1; simp at this
      · exact ⟨T, hT.trans hAS, Or.inr h1⟩
    · obtain ⟨T, hT, h1 | h1⟩ := ih (s+1) t (by omega) B hB
      · exact ⟨T, hT.trans hBS, Or.inl h1⟩
      · refine ⟨insert v T, Finset.insert_subset hv (hT.trans hBS), Or.inr ⟨?_, ?_⟩⟩
        · rw [Finset.coe_insert]
          exact h1.1.insert fun w hw hne => by
            rw [SimpleGraph.compl_adj]; exact ⟨hne, (Finset.mem_filter.mp (hT hw)).2⟩
        · rw [Finset.card_insert_of_notMem, h1.2]
          intro hvT; have := (Finset.mem_filter.mp (hT hvT)).1; simp at this

theorem fact_sq (k : ℕ) (hk : 3 ≤ k) : 4 * 2^k < (k.factorial)^2 := by
  induction k, hk using Nat.le_induction with
  | base => decide
  | succ k hk ih =>
    rw [Nat.factorial_succ, mul_pow, pow_succ]
    have : 2 ≤ (k+1)^2 := by nlinarith
    calc 4*(2^k*2) = 2*(4*2^k) := by ring
      _ < 2*(k.factorial)^2 := by omega
      _ ≤ _ := Nat.mul_le_mul_right _ this

theorem count_small (n k : ℕ) (hk : 3 ≤ k) (hn : n^2 ≤ 2^k) : n.choose k * 2 < 2^(k.choose 2) := by
  have h1 : n.choose k * k.factorial ≤ n^k := by
    have := Nat.descFactorial_eq_factorial_mul_choose n k
    rw [mul_comm, ← this]; exact Nat.descFactorial_le_pow n k
  have h2 : (n^k)^2 ≤ 2^(k*k) := by
    calc (n^k)^2 = (n^2)^k := by ring
      _ ≤ (2^k)^k := Nat.pow_le_pow_left hn k
      _ = _ := by rw [← pow_mul]
  have hC : 2 * k.choose 2 + k = k*k := by
    have := Nat.triangle_succ (k-1)
    rw [Nat.choose_two_right]
    have h := Nat.div_mul_cancel (Nat.even_mul_pred_self k).two_dvd
    obtain ⟨j, rfl⟩ : ∃ j, k = j+1 := ⟨k-1, by omega⟩
    simp only [Nat.add_sub_cancel] at h ⊢
    nlinarith
  have hf := fact_sq k hk
  have hfp : 0 < (k.factorial)^2 := by positivity
  apply lt_of_pow_lt_pow_left₀ 2 (by positivity)
  apply Nat.lt_of_mul_lt_mul_right (a := (k.factorial)^2)
  calc (n.choose k * 2)^2 * (k.factorial)^2 = 4*(n.choose k * k.factorial)^2 := by ring
    _ ≤ 4*(n^k)^2 := Nat.mul_le_mul_left _ (Nat.pow_le_pow_left h1 2)
    _ ≤ 4*2^(k*k) := Nat.mul_le_mul_left _ h2
    _ = (2^(k.choose 2))^2 * (4*2^k) := by rw [← hC, pow_add]; ring
    _ < _ := Nat.mul_lt_mul_of_pos_left hf (by positivity)

/-- Erdős 1947: if n² ≤ 2^k and k ≥ 3, some two-colouring of the pairs of n points has no k points
all of whose pairs share a colour. -/
theorem ramsey_lower (n k : ℕ) (hk : 3 ≤ k) (hn : n^2 ≤ 2^k) :
    ∃ c : Sym2 (Fin n) → Bool, ∀ S : Finset (Fin n), S.card = k →
      ∀ b, ∃ x ∈ S, ∃ y ∈ S, x ≠ y ∧ c s(x, y) ≠ b := by
  classical
  by_contra hcon
  push Not at hcon
  let N := Fintype.card (Sym2 (Fin n))
  let P : Finset (Fin n) → Finset (Sym2 (Fin n)) := fun S => S.offDiag.image Sym2.mk.uncurry
  have hPc : ∀ S, (P S).card = S.card.choose 2 := fun S => by
    simpa [P, Function.uncurry] using Sym2.card_image_offDiag S
  let bad : Finset (Fin n) × Bool → Finset (Sym2 (Fin n) → Bool) := fun x =>
    Fintype.piFinset fun e => if e ∈ P x.1 then {x.2} else Finset.univ
  have hbad : ∀ x, (bad x).card * 2^((P x.1).card) = 2^N := by
    intro x
    rw [Fintype.card_piFinset]
    have : ∀ e, (if e ∈ P x.1 then ({x.2} : Finset Bool) else Finset.univ).card = if e ∈ P x.1 then 1 else 2 := by
      intro e; split_ifs <;> simp
    simp_rw [this]
    rw [Finset.prod_ite]
    simp only [Finset.prod_const_one, one_mul, Finset.prod_const]
    rw [← pow_add]
    congr 1
    have := Finset.card_filter_add_card_filter_not (s := (Finset.univ : Finset (Sym2 (Fin n)))) (· ∈ P x.1)
    rw [Finset.filter_mem_eq_inter, Finset.univ_inter, Finset.card_univ] at this
    omega
  have hcover : (Finset.univ : Finset (Sym2 (Fin n) → Bool)) ⊆
      ((Finset.univ.powersetCard k) ×ˢ (Finset.univ : Finset Bool)).biUnion bad := by
    intro c _
    obtain ⟨S, hS, b, hb⟩ := hcon c
    simp only [Finset.mem_biUnion, Finset.mem_product, Finset.mem_powersetCard, Finset.mem_univ, and_true]
    refine ⟨(S, b), ⟨Finset.subset_univ _, hS⟩, ?_⟩
    simp only [bad, Fintype.mem_piFinset]
    intro e
    split_ifs with he
    · simp only [P, Finset.mem_image, Finset.mem_offDiag, Prod.exists] at he
      obtain ⟨x, y, ⟨hx, hy, hxy⟩, rfl⟩ := he
      simpa using hb x hx y hy hxy
    · simp
  have h1 := (Finset.card_le_card hcover).trans Finset.card_biUnion_le
  rw [Finset.card_univ, Fintype.card_fun, Fintype.card_bool] at h1
  have h2 : (∑ x ∈ (Finset.univ.powersetCard k) ×ˢ (Finset.univ : Finset Bool), (bad x).card) * 2^(k.choose 2)
      = (n.choose k * 2) * 2^N := by
    rw [Finset.sum_mul, Finset.sum_congr rfl (g := fun _ => 2^N)]
    · simp [Finset.card_product, Finset.card_powersetCard]
    · intro x hx
      have hx' := (Finset.mem_powersetCard.mp (Finset.mem_product.mp hx).1).2
      rw [← hbad x, hPc, hx']
  have h3 := count_small n k hk hn
  have h4 : 2^N * 2^(k.choose 2) ≤ (n.choose k * 2) * 2^N := by
    rw [← h2]; exact Nat.mul_le_mul_right _ h1
  have h5 : 0 < 2^N := by positivity
  have h6 : (n.choose k * 2) * 2^N < 2^(k.choose 2) * 2^N := Nat.mul_lt_mul_of_pos_right h3 h5
  have : 2^N * 2^(k.choose 2) = 2^(k.choose 2) * 2^N := mul_comm _ _
  linarith

end Ramseynumber

end Edge

#print axioms Edge.jacobian_det
#print axioms Edge.collision
#print axioms Edge.keller_dim_one
#print axioms Edge.quadratic_injective
#print axioms Edge.parity
#print axioms Edge.system_solvable
#print axioms Edge.cycle_double_cover
#print axioms Edge.dvir
#print axioms Edge.ramsey_upper
#print axioms Edge.ramsey_lower
#print axioms Edge.singleton_half
#print axioms Edge.pair_half
#print axioms Edge.three_four_one
#print axioms Edge.zeta_line_one
#print axioms Edge.blichfeldt
#print axioms Edge.strassen
#print axioms Edge.lonely_three
#print axioms Edge.lonely_sharp
#print axioms Edge.no_computable_time_bound
