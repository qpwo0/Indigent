# Simulations in Indigent

Ten simulations, one or more of each kind: physics, particles and fields, randomness and agents,
and systems over time. Each one prints a summary and draws frames with `gor`, which the playground
shows in its 3D and Plot tabs.

    node indigent.js run sim/orbits.ind --scene orbits.jsonl   # the frames: one line of JSON each
    node sim/run_sims.js                                       # all ten, on both VMs, compared

| Program | Kind | What it shows | Check it prints |
|---|---|---|---|
| `balls.ind` | rigid bodies | 24 balls in a box, with gravity, wall bounces and elastic collisions; units checked (m, s, kg) | energy at the start and end: within 0.15% over 2,500 steps |
| `orbits.ind` | N-body gravity | the Sun, four planets and Jupiter, leapfrog steps, AU and years | energy kept to 6 in 10^12 and angular momentum to 2 in 10^14 over 12 years |
| `lorenz.ind` | ODE (RK4) | the Lorenz attractor, and two starts a millionth apart | how far apart the two starts end up (chaos) |
| `spring.ind` | ODE with units | a damped spring, m x'' = -k x - c x', with N, kg, m, s | the largest gap from the exact solution: under 0.1 µm |
| `heat.ind` | PDE | heat spreading over a plate, explicit finite differences | how much heat is still on the plate |
| `ripples.ind` | PDE | the 2D wave equation on a pond, leapfrog in time | the wave energy over time |
| `montecarlo.ind` | Monte Carlo | pi from random points in a cube, with a seeded zar | the estimate, its error and the error expected |
| `boids.ind` | agents | a flock of 90 boids: separation, alignment, cohesion | where the flock's middle is and how spread out it is |
| `epidemic.ind` | equations and agents | an SIR epidemic, as equations (RK4) and as 400 random-walking people | how many caught it in each model |
| `life.ind` | cellular automaton | Conway's Game of Life on a 40 x 40 board that wraps round | how many cells are alive at the end |

Every one gives identical printed text and identical frames on the JavaScript VM and the Java VM,
because `tri` arithmetic, `zar` random numbers and the elementary functions are defined to the
last bit in both.

On the JavaScript VM, the fast path (functions compiled to JavaScript) makes them 1.4 to 3.2 times
faster, with the same results and the same step counts. The two smallest, which take a few
milliseconds, are faster interpreted, because compiling costs more than it saves.
