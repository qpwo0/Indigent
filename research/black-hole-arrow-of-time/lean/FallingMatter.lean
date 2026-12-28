/-
  Machine-checked proofs for "falling matter leaves an arrow".
  Core Lean only, no library. Light is any repeating pattern of whole numbers,
  so every pattern of fractions is covered too (multiply by a common denominator).
-/

/-- Sum of f 0 + ... + f (n-1). -/
def S : Nat → (Int → Int) → Int
  | 0, _ => 0
  | n + 1, f => S n f + f n

theorem S_congr (n : Nat) {f g : Int → Int} (h : ∀ t, f t = g t) : S n f = S n g := by
  have : f = g := funext h
  rw [this]

theorem S_add (n : Nat) (f g : Int → Int) : S n (fun t => f t + g t) = S n f + S n g := by
  induction n with
  | zero => simp [S]
  | succ k ih => simp only [S, ih]; omega

theorem S_mul (n : Nat) (c : Int) (f : Int → Int) : S n (fun t => c * f t) = c * S n f := by
  induction n with
  | zero => simp [S]
  | succ k ih => simp only [S, ih]; rw [Int.mul_add]

theorem S_neg (n : Nat) (f : Int → Int) : S n (fun t => - f t) = - S n f := by
  induction n with
  | zero => simp [S]
  | succ k ih => simp only [S, ih]; omega

theorem S_step (n : Nat) (f : Int → Int) : S n (fun t => f (t + 1)) = S n f + f n - f 0 := by
  induction n with
  | zero => simp [S]
  | succ k ih =>
    simp only [S, ih]
    have : ((k + 1 : Nat) : Int) = (k : Int) + 1 := by omega
    rw [this]; omega

/-- f repeats after n steps. -/
def Per (n : Nat) (f : Int → Int) : Prop := ∀ t, f (t + n) = f t

theorem shift_nat (n : Nat) (f : Int → Int) (h : Per n f) (k : Nat) :
    S n (fun t => f (t + k)) = S n f := by
  induction k with
  | zero => apply S_congr; intro t; simp
  | succ k ih =>
    have h1 := S_step n (fun t => f (t + k))
    have h2 : f ((n : Int) + k) = f (0 + k) := by
      have := h (0 + k); rw [← this]; congr 1; omega
    have h3 : S n (fun t => f (t + ((k + 1 : Nat) : Int))) = S n (fun t => f (t + 1 + k)) := by
      apply S_congr; intro t; congr 1; omega
    rw [h3]; (try simp only at h1); rw [h1, h2, ih]; omega

/-- An average over a whole period does not depend on where it starts. -/
theorem shift (n : Nat) (f : Int → Int) (h : Per n f) (k : Int) :
    S n (fun t => f (t + k)) = S n f := by
  cases Int.le_total 0 k with
  | inl hk =>
    have e : (k.toNat : Int) = k := Int.toNat_of_nonneg hk
    have := shift_nat n f h k.toNat; rw [e] at this; exact this
  | inr hk =>
    have e : ((-k).toNat : Int) = -k := Int.toNat_of_nonneg (by omega)
    have hp : Per n (fun t => f (t + k)) := by
      intro t; have := h (t + k); try simp only; rw [← this]; congr 1; omega
    have := shift_nat n (fun t => f (t + k)) hp (-k).toNat
    rw [e] at this; rw [← this]; apply S_congr; intro t; congr 1; omega

/-- Cubed change of light over a gap g, added over one beat. Negative: slow rise, fast fall. -/
def M (n : Nat) (x : Int → Int) (g : Int) : Int := S n (fun t => (x (t + g) - x t) ^ 3)

/-- THE HALF-BEAT LAW: beyond half a beat the arrow is the mirror image. -/
theorem mirror (n : Nat) (x : Int → Int) (h : Per n x) (g : Int) : M n x (n - g) = - M n x g := by
  unfold M
  have hp : Per n (fun t => (x (t - g) - x t) ^ 3) := by
    intro t; try simp only
    have a := h (t - g); have b := h t
    have c : t + n - g = t - g + n := by omega
    rw [c, a, b]
  have h1 : S n (fun t => (x (t + (n - g)) - x t) ^ 3) = S n (fun t => (x (t - g) - x t) ^ 3) := by
    apply S_congr; intro t
    have c : t + ((n : Int) - g) = t - g + n := by omega
    rw [c, h (t - g)]
  rw [h1, ← shift n _ hp g, ← S_neg]
  apply S_congr; intro t; try simp only
  have c : t + g - g = t := by omega
  rw [c]; grind

/-- At exactly half a beat there is no arrow at all, whatever the shape of the beat. -/
theorem half_beat (n : Nat) (x : Int → Int) (h : Per n x) (g : Int) (hg : 2 * g = n) : M n x g = 0 := by
  have a := mirror n x h g
  have b : (n : Int) - g = g := by omega
  rw [b] at a; omega

/-- Autocorrelation over one period. -/
def R (n : Nat) (a : Int → Int) (k : Int) : Int := S n (fun t => a t * a (t + k))

/-- Change of light of two zones: outer u(1+a), inner v(1+a, d later)(1+b). -/
def D (u v : Int) (a b : Int → Int) (d g i j sa sb : Int) : Int :=
  (u * (1 + sa * a (i + g)) + v * (1 + sa * a (i + g - d)) * (1 + sb * b (j + g)))
  - (u * (1 + sa * a i) + v * (1 + sa * a (i - d)) * (1 + sb * b j))

/-- Cubed change added over both signs of both disturbances. -/
def D4 (u v : Int) (a b : Int → Int) (d g i j : Int) : Int :=
  D u v a b d g i j 1 1 ^ 3 + D u v a b d g i j (-1) 1 ^ 3 + D u v a b d g i j 1 (-1) ^ 3 + D u v a b d g i j (-1) (-1) ^ 3

theorem point (u v : Int) (a b : Int → Int) (d g i j : Int) :
    D4 u v a b d g i j = 24 * v ^ 2 * (u * (a (i + g) - a i) + v * (a (i + g - d) - a (i - d)))
      * ((b (j + g) - b j) * (a (i + g - d) * b (j + g) - a (i - d) * b j)) := by
  unfold D4 D; grind

theorem per_mul {n : Nat} {f g : Int → Int} (hf : Per n f) (hg : Per n g) : Per n (fun t => f t * g t) := by
  intro t; try simp only; rw [hf t, hg t]

theorem per_shift {n : Nat} {f : Int → Int} (hf : Per n f) (k : Int) : Per n (fun t => f (t + k)) := by
  intro t; try simp only; rw [← hf (t + k)]; congr 1; omega

/-- THE FALLING-MATTER THEOREM for two zones, exact, for every pattern a and b, every travel time d,
    every gap g and every brightness u, v. -/
theorem falling_matter (n m : Nat) (u v : Int) (a b : Int → Int) (ha : Per n a) (hb : Per m b) (d g : Int) :
    S n (fun i => S m (fun j => D4 u v a b d g i j))
      = 24 * u * v ^ 2 * (R m b 0 - R m b g) * (R n a (d + g) - R n a (d - g)) := by
  have B0 : S m (fun j => b j * b j) = R m b 0 := by unfold R; apply S_congr; intro t; simp
  have B1 : S m (fun j => b (j + g) * b (j + g)) = R m b 0 := by
    rw [← B0]; exact shift m (fun t => b t * b t) (per_mul hb hb) g
  have B2 : S m (fun j => b j * b (j + g)) = R m b g := rfl
  have inner : ∀ i, S m (fun j => D4 u v a b d g i j)
      = 24 * v ^ 2 * (u * (a (i + g) - a i) + v * (a (i + g - d) - a (i - d))) * (a (i + g - d) + a (i - d)) * (R m b 0 - R m b g) := by
    intro i
    have e : S m (fun j => D4 u v a b d g i j) = S m (fun j =>
        (24 * v ^ 2 * (u * (a (i + g) - a i) + v * (a (i + g - d) - a (i - d))) * a (i + g - d)) * (b (j + g) * b (j + g))
        + ((24 * v ^ 2 * (u * (a (i + g) - a i) + v * (a (i + g - d) - a (i - d))) * a (i - d)) * (b j * b j)
        + (-(24 * v ^ 2 * (u * (a (i + g) - a i) + v * (a (i + g - d) - a (i - d))) * (a (i + g - d) + a (i - d)))) * (b j * b (j + g)))) := by
      apply S_congr; intro j; rw [point]; grind
    rw [e, S_add, S_add, S_mul, S_mul, S_mul, B0, B1, B2]; grind
  have A1 : S n (fun i => a (i + g) * a (i + g - d)) = R n a (-d) := by
    have := shift n (fun t => a t * a (t + -d)) (per_mul ha (per_shift ha (-d))) g
    unfold R; rw [← this]; apply S_congr; intro t; try simp only
    have c : t + g + -d = t + g - d := by omega
    rw [c]
  have A2 : S n (fun i => a i * a (i - d)) = R n a (-d) := by
    unfold R; apply S_congr; intro t; congr 2
  have A3 : S n (fun i => a (i + g) * a (i - d)) = R n a (d + g) := by
    have := shift n (fun t => a t * a (t + (d + g))) (per_mul ha (per_shift ha (d + g))) (-d)
    unfold R; rw [← this]; apply S_congr; intro t; try simp only
    have c : t + -d + (d + g) = t + g := by omega
    have c2 : t + -d = t - d := by omega
    rw [c, c2, Int.mul_comm]
  have A4 : S n (fun i => a i * a (i + g - d)) = R n a (d - g) := by
    have := shift n (fun t => a t * a (t + (d - g))) (per_mul ha (per_shift ha (d - g))) (g - d)
    unfold R; rw [← this]; apply S_congr; intro t; try simp only
    have c : t + (g - d) + (d - g) = t := by omega
    have c2 : t + (g - d) = t + g - d := by omega
    rw [c, c2, Int.mul_comm]
  have Q1 : S n (fun i => a (i + g - d) * a (i + g - d)) = S n (fun i => a (i - d) * a (i - d)) := by
    have := shift n (fun t => a (t + -d) * a (t + -d)) (per_mul (per_shift ha (-d)) (per_shift ha (-d))) g
    have l : S n (fun i => a (i + g - d) * a (i + g - d)) = S n (fun t => a (t + g + -d) * a (t + g + -d)) := by
      apply S_congr; intro t; congr 2
    rw [l, this]; apply S_congr; intro t; congr 2
  have e2 : S n (fun i => S m (fun j => D4 u v a b d g i j)) = S n (fun i =>
      (24 * u * v ^ 2 * (R m b 0 - R m b g)) * (a (i + g) * a (i + g - d))
      + ((24 * u * v ^ 2 * (R m b 0 - R m b g)) * (a (i + g) * a (i - d))
      + ((-(24 * u * v ^ 2 * (R m b 0 - R m b g))) * (a i * a (i + g - d))
      + ((-(24 * u * v ^ 2 * (R m b 0 - R m b g))) * (a i * a (i - d))
      + ((24 * v ^ 3 * (R m b 0 - R m b g)) * (a (i + g - d) * a (i + g - d))
      + (-(24 * v ^ 3 * (R m b 0 - R m b g))) * (a (i - d) * a (i - d))))))) := by
    apply S_congr; intro i; rw [inner]; grind
  rw [e2, S_add, S_add, S_add, S_add, S_add, S_mul, S_mul, S_mul, S_mul, S_mul, S_mul, A1, A2, A3, A4, Q1]; grind

/-- No travel time: no arrow. -/
theorem no_travel (n m : Nat) (u v : Int) (a b : Int → Int) (ha : Per n a) (hb : Per m b) (g : Int) :
    S n (fun i => S m (fun j => D4 u v a b 0 g i j)) = 0 := by
  rw [falling_matter n m u v a b ha hb 0 g]
  have : R n a (0 + g) = R n a (0 - g) := by
    have := shift n (fun t => a t * a (t + (0 + g))) (per_mul ha (per_shift ha (0 + g))) (-g)
    unfold R; rw [← this]; apply S_congr; intro t; try simp only
    have c : t + -g + (0 + g) = t := by omega
    have c2 : t + -g = t + (0 - g) := by omega
    rw [c, c2, Int.mul_comm]
  rw [this]; simp

/-- SLOW RISE, FAST FALL: if both memories fade (b resembles itself less after g; a resembles itself less
    over the longer time d+g than over d-g) and both zones shine, the arrow is negative. -/
theorem slow_rise_fast_fall (n m : Nat) (u v : Int) (a b : Int → Int) (ha : Per n a) (hb : Per m b) (d g : Int)
    (hu : 0 < u) (hv : 0 < v) (hB : R m b g < R m b 0) (hA : R n a (d + g) < R n a (d - g)) :
    S n (fun i => S m (fun j => D4 u v a b d g i j)) < 0 := by
  rw [falling_matter n m u v a b ha hb d g]
  have p1 : 0 < 24 * u * v ^ 2 := by
    have : 0 < v ^ 2 := Int.pow_pos hv
    exact Int.mul_pos (by omega) this
  have p2 : 0 < R m b 0 - R m b g := by omega
  have p3 : R n a (d + g) - R n a (d - g) < 0 := by omega
  exact Int.mul_neg_of_pos_of_neg (Int.mul_pos p1 p2) p3

/-! ## The fingerprint of travel: the arrow and the colour delay share one factor -/

/-- Cool light s1 a + s2 (a, d later)(...) and hot light h1 a + h2 (...), to the order that counts for pairs:
    cool now times hot after g, minus hot now times cool after g, added over one period. -/
def colour (n : Nat) (s1 s2 h1 h2 : Int) (a : Int → Int) (d g : Int) : Int :=
  S n (fun i => (s1 * a i + s2 * a (i - d)) * (h1 * a (i + g) + h2 * a (i + g - d))
              - (h1 * a i + h2 * a (i - d)) * (s1 * a (i + g) + s2 * a (i + g - d)))

/-- The delay between the colours: brightness contrast times the same bracket as in the falling-matter theorem. -/
theorem colour_law (n : Nat) (s1 s2 h1 h2 : Int) (a : Int → Int) (ha : Per n a) (d g : Int) :
    colour n s1 s2 h1 h2 a d g = (s1 * h2 - s2 * h1) * (R n a (d - g) - R n a (d + g)) := by
  have A3 : S n (fun i => a (i + g) * a (i - d)) = R n a (d + g) := by
    have := shift n (fun t => a t * a (t + (d + g))) (per_mul ha (per_shift ha (d + g))) (-d)
    unfold R; rw [← this]; apply S_congr; intro t
    have c : t + -d + (d + g) = t + g := by omega
    have c2 : t + -d = t - d := by omega
    show a (t + g) * a (t - d) = a (t + -d) * a (t + -d + (d + g))
    rw [c, c2, Int.mul_comm]
  have A4 : S n (fun i => a i * a (i + g - d)) = R n a (d - g) := by
    have := shift n (fun t => a t * a (t + (d - g))) (per_mul ha (per_shift ha (d - g))) (g - d)
    unfold R; rw [← this]; apply S_congr; intro t
    have c : t + (g - d) + (d - g) = t := by omega
    have c2 : t + (g - d) = t + g - d := by omega
    show a t * a (t + g - d) = a (t + (g - d)) * a (t + (g - d) + (d - g))
    rw [c, c2, Int.mul_comm]
  have e : colour n s1 s2 h1 h2 a d g = S n (fun i => (s1 * h2 - s2 * h1) * (a i * a (i + g - d))
      + (-(s1 * h2 - s2 * h1)) * (a (i + g) * a (i - d))) := by
    unfold colour; apply S_congr; intro i; grind
  rw [e, S_add, S_mul, S_mul, A3, A4]; grind

/-- THE FINGERPRINT: arrow times colour contrast = - 24 u v^2 times (new flicker over the gap) times (colour delay).
    Nothing about the noise a, the travel time or the gap is left over. -/
theorem fingerprint (n m : Nat) (u v s1 s2 h1 h2 : Int) (a b : Int → Int) (ha : Per n a) (hb : Per m b) (d g : Int) :
    (s1 * h2 - s2 * h1) * S n (fun i => S m (fun j => D4 u v a b d g i j))
      = - (24 * u * v ^ 2) * (R m b 0 - R m b g) * colour n s1 s2 h1 h2 a d g := by
  rw [falling_matter n m u v a b ha hb d g, colour_law n s1 s2 h1 h2 a ha d g]; grind

/-- If the hot light belongs more to the later zone, cool leads exactly when the arrow is slow rise, fast fall. -/
theorem cool_leads_iff_slow_rise (n m : Nat) (u v s1 s2 h1 h2 : Int) (a b : Int → Int) (ha : Per n a) (hb : Per m b)
    (d g : Int) (hu : 0 < u) (hv : 0 < v) (hB : R m b g < R m b 0) (hc : 0 < s1 * h2 - s2 * h1) :
    0 < colour n s1 s2 h1 h2 a d g ↔ S n (fun i => S m (fun j => D4 u v a b d g i j)) < 0 := by
  rw [falling_matter n m u v a b ha hb d g, colour_law n s1 s2 h1 h2 a ha d g]
  have p0 : 0 < 24 * u * v ^ 2 := Int.mul_pos (by omega) (Int.pow_pos hv)
  have p : 0 < 24 * u * v ^ 2 * (R m b 0 - R m b g) := Int.mul_pos p0 (by omega)
  constructor
  · intro h
    have q : 0 < R n a (d - g) - R n a (d + g) := Int.pos_of_mul_pos_right h (by omega) |> fun x => x
    exact Int.mul_neg_of_pos_of_neg p (by omega)
  · intro h
    apply Int.mul_pos hc
    apply Int.lt_of_not_ge
    intro x
    have : 0 ≤ 24 * u * v ^ 2 * (R m b 0 - R m b g) * (R n a (d + g) - R n a (d - g)) := Int.mul_nonneg (by omega) (by omega)
    omega

/-- One place, two colours: if both colours are scalings of one and the same light, however shaped and however
    irreversible, there is no colour delay. So a delay excludes a single place. -/
theorem one_light_no_delay (n : Nat) (p q : Int) (x : Int → Int) (g : Int) :
    S n (fun i => (p * x i) * (q * x (i + g)) - (q * x i) * (p * x (i + g))) = 0 := by
  have : S n (fun i => (p * x i) * (q * x (i + g)) - (q * x i) * (p * x (i + g))) = S n (fun i => 0 * x i) := by
    apply S_congr; intro i; grind
  rw [this, S_mul]; omega

/-! ## Unmixing the colours -/

/-- Mix the colours: p times cool plus q times hot. The outer zone then has weight p s1 + q h1, the inner zone p s2 + q h2. -/
def mixArrow (n m : Nat) (p q s1 s2 h1 h2 : Int) (a b : Int → Int) (d g : Int) : Int :=
  S n (fun i => S m (fun j => D4 (p * s1 + q * h1) (p * s2 + q * h2) a b d g i j))

/-- Every mixture of colours has the same arrow curve; only its size u v^2 changes. So for any two mixtures and any
    two gaps (and even any two travel times) the cross products agree. -/
theorem same_curve (n m : Nat) (p q p' q' s1 s2 h1 h2 : Int) (a b : Int → Int) (ha : Per n a) (hb : Per m b)
    (d g g' : Int) :
    mixArrow n m p q s1 s2 h1 h2 a b d g * mixArrow n m p' q' s1 s2 h1 h2 a b d g'
      = mixArrow n m p q s1 s2 h1 h2 a b d g' * mixArrow n m p' q' s1 s2 h1 h2 a b d g := by
  unfold mixArrow
  rw [falling_matter n m _ _ a b ha hb d g, falling_matter n m _ _ a b ha hb d g',
      falling_matter n m _ _ a b ha hb d g', falling_matter n m _ _ a b ha hb d g]
  generalize 24 * (p * s1 + q * h1) * (p * s2 + q * h2) ^ 2 = K
  generalize 24 * (p' * s1 + q' * h1) * (p' * s2 + q' * h2) ^ 2 = K'
  generalize R m b 0 - R m b g = B
  generalize R m b 0 - R m b g' = B'
  generalize R n a (d + g) - R n a (d - g) = A
  generalize R n a (d + g') - R n a (d - g') = A'
  simp only [Int.mul_assoc, Int.mul_left_comm, Int.mul_comm]

/-- Cancel the outer place (hot times s1 minus cool times h1): the arrow vanishes at every gap at once. -/
theorem cancel_outer (n m : Nat) (s1 s2 h1 h2 : Int) (a b : Int → Int) (ha : Per n a) (hb : Per m b) (d g : Int) :
    mixArrow n m (-h1) s1 s1 s2 h1 h2 a b d g = 0 := by
  unfold mixArrow
  have e : -h1 * s1 + s1 * h1 = 0 := by grind
  rw [falling_matter n m _ _ a b ha hb d g, e]; grind

/-- Cancel the inner place: the same. -/
theorem cancel_inner (n m : Nat) (s1 s2 h1 h2 : Int) (a b : Int → Int) (ha : Per n a) (hb : Per m b) (d g : Int) :
    mixArrow n m (-h2) s2 s1 s2 h1 h2 a b d g = 0 := by
  unfold mixArrow
  have e : -h2 * s2 + s2 * h2 = 0 := by grind
  rw [falling_matter n m _ _ a b ha hb d g, e]; grind

#print axioms same_curve
#print axioms cancel_outer
#print axioms cancel_inner
/-! ## Why the slow rhythm keeps the time -/

/-- The arrow of the two-zone flow, summed over all phases. -/
def arrow2 (n m : Nat) (u v : Int) (a b : Int → Int) (d g : Int) : Int :=
  S n (fun i => S m (fun j => D4 u v a b d g i j))

/-- The inner (fast) flicker cannot change the sign: slow rise, fast fall holds exactly when the OUTER flicker is more
    alike over d - g than over d + g. The only thing asked of the inner flicker b is that something is new after g. -/
theorem outer_sets_sign (n m : Nat) (u v : Int) (a b : Int → Int) (ha : Per n a) (hb : Per m b) (d g : Int)
    (hu : 0 < u) (hv : 0 < v) (hB : R m b g < R m b 0) :
    arrow2 n m u v a b d g < 0 ↔ R n a (d + g) < R n a (d - g) := by
  unfold arrow2
  rw [falling_matter n m u v a b ha hb d g]
  have p : 0 < 24 * u * v ^ 2 * (R m b 0 - R m b g) :=
    Int.mul_pos (Int.mul_pos (by omega) (Int.pow_pos hv)) (by omega)
  constructor
  · intro h
    apply Int.lt_of_not_ge
    intro x
    have : 0 ≤ 24 * u * v ^ 2 * (R m b 0 - R m b g) * (R n a (d + g) - R n a (d - g)) := Int.mul_nonneg (by omega) (by omega)
    omega
  · intro h
    exact Int.mul_neg_of_pos_of_neg p (by omega)

/-- Two flows with the same outer flicker and travel time but any two inner flickers and any brightness flip together. -/
theorem inner_does_not_matter (n m m' : Nat) (u v u' v' : Int) (a b b' : Int → Int) (ha : Per n a) (hb : Per m b)
    (hb' : Per m' b') (d g : Int) (hu : 0 < u) (hv : 0 < v) (hu' : 0 < u') (hv' : 0 < v')
    (hB : R m b g < R m b 0) (hB' : R m' b' g < R m' b' 0) :
    arrow2 n m u v a b d g < 0 ↔ arrow2 n m' u' v' a b' d g < 0 := by
  rw [outer_sets_sign n m u v a b ha hb d g hu hv hB, outer_sets_sign n m' u' v' a b' ha hb' d g hu' hv' hB']

/-- No flip without a rhythm: if the outer flicker only gets less alike with time up to d + g, travel alone cannot
    reverse the arrow at that gap. (R depends on the size of the gap only.) -/
theorem no_flip_without_rhythm (n m : Nat) (u v : Int) (a b : Int → Int) (ha : Per n a) (hb : Per m b) (d g : Int)
    (hu : 0 < u) (hv : 0 < v) (hB : R m b g < R m b 0) (hd : 0 < d) (hg : 0 < g)
    (even : ∀ s, R n a (-s) = R n a s)
    (falling : ∀ s t, 0 ≤ s → s < t → t ≤ d + g → R n a t < R n a s) :
    arrow2 n m u v a b d g < 0 := by
  rw [outer_sets_sign n m u v a b ha hb d g hu hv hB]
  cases Int.le_total g d with
  | inl h => exact falling (d - g) (d + g) (by omega) (by omega) (by omega)
  | inr h =>
    have e : R n a (d - g) = R n a (g - d) := by
      have := even (g - d); have c : -(g - d) = d - g := by omega
      rw [c] at this; exact this
    rw [e]; exact falling (g - d) (d + g) (by omega) (by omega) (by omega)

#print axioms outer_sets_sign
#print axioms inner_does_not_matter
#print axioms no_flip_without_rhythm
#print axioms fingerprint
#print axioms cool_leads_iff_slow_rise
#print axioms one_light_no_delay
#print axioms mirror
#print axioms half_beat
#print axioms falling_matter
#print axioms no_travel
#print axioms slow_rise_fast_fall
