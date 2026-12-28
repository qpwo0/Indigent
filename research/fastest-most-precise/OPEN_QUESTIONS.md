# Open questions

Most likely to break the claim first.

- Q1. Can any change make Indigent the fastest? An interpreter/VM design with step counting and checked arithmetic has a floor; what is it? Close by: build a typed compiled path and measure, or prove the floor.
- Q1: closed 2026-12-28. Indigent cannot be the fastest: the JS VM is bounded by JavaScript (3 to 4 times slower than C here) and Indigent may not compile to C. Shown by construction and measured.
- Q2: open. atan2 is not yet correctly rounded. Needs: the same interval method with atan2's quadrant rules.
- Q3: open, waiting for a decision. May Indigent skip a check it can prove unnecessary? That decides how much faster it can get.
