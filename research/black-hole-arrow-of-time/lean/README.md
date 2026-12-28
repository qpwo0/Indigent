# Machine-checked proofs (Lean 4)
Checked 27 December 2026. No `sorry`, only Lean's three standard axioms.

FallingMatter.lean - core Lean, no library. Lean 4.24.0 and 4.36.0.
- mirror, half_beat: the half-beat law, for every repeating pattern.
- falling_matter: the exact two-zone theorem, for every pair of patterns, travel time, gap and brightness.
- no_travel: without travel time there is no arrow.
- slow_rise_fast_fall: if both memories fade, the arrow is negative.
Patterns are whole numbers; fractions follow by a common denominator, real numbers by continuity (this last step is not in the file).

ManyZones.lean - Lean 4.36.0 with Mathlib.
- many_zones: the leading part is negative for two or more zones, any brightness, any strength.
- exact3_deriv: that part really is the slope of the exact average at zero travel time.
- falling_matter_any_zones: so for all short enough travel times the exact average is negative: slow rise, fast fall.
FromNoise.lean - Lean 4.36.0 with Mathlib. Contains ManyZones.lean and goes further.
- light_cubed: the average cubed change of the light IS exact3, derived from the noise. The hand derivation is no longer needed.
- falling_matter_light: the whole chain in one statement. Starting point: independent, steady Gaussian noises (every weighted sum of values at three times is a centred normal variable). End: slow rise, fast fall for all short enough travel times.
- reversible_no_arrow, one_zone_no_arrow, arrow_means_irreversible: what an arrow rules out, with no model of the source.

Added to FallingMatter.lean on 27 December 2026: colour_law, fingerprint, cool_leads_iff_slow_rise, one_light_no_delay, same_curve, cancel_outer, cancel_inner (4.24.0 and 4.36.0).
Inwards.lean - Lean 4.36.0 with Mathlib: shining_means_falling, outwards_needs_power, deeper_is_faster, hotter_is_deeper, cool_first_means_inwards, any_record_is_one_flare.

FixedDelay.lean - core Lean, both versions: same_delay_at_every_speed, two_delays_exclude_one.

Added to FallingMatter.lean on 28 December 2026 (4.24.0 and 4.36.0): outer_sets_sign, inner_does_not_matter, no_flip_without_rhythm. In the two-zone model with ADDED flicker, the slow outer flicker and the travel time alone set the sign, and without a rhythm in the outer flicker the arrow never reverses.
Limit of these three: they do NOT carry over to flicker that multiplies. There, travel alone reverses the arrow in about 14% of random made-up cases (see PREDICTIONS_three_open_points.md, M1).

Equations.lean - Lean 4.36.0 with Mathlib, 28 December 2026: outer_far, outer_near, closed_form (the curve for fading memories), f_le_gstar, f_anti, near_mono (where the arrow is strongest), delay_peaks_at_T, outer_rhythm, rhythm_flips_at_half, outer_damped, damped_flip, short_travel, one_clock. Written out in ../equations/EQUATIONS.md.

What Lean cannot check: that a real black hole is such a flow.
Run: `lean FallingMatter.lean`; in a project with Mathlib: `lake env lean FromNoise.lean`.
Also: indigent/half_beat_law.ind checks the half-beat law exactly in Indigent (200 of 200 random patterns, 2509 gaps).
