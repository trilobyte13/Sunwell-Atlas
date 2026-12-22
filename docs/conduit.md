# A Sunwell through time

**Follow-up experiment.** [The magma beneath a Sunwell](magma.md) tests an exposed basin over a pressurized, partially molten feeder. It computes vapor loss and estimates the supply needed as walls collapse. The star turns above the rim in this alternative. [Open the interactive comparison](../studies/magma.html).

[Open the interactive comparison](../studies/conduit.html) · [Heat maps](../studies/thermal.html) · [Recorded calculations](conduit-audit.json)

Try **First giant → Helium burning → Late giant** with G selected. Change the age window to the last 2.5% and switch the chart from diameter to power. The second giant is smaller and hotter than the first. In this example it is also brighter. Choose **Wall heat by depth** to see how much of the light reaches rock at each level. All pages run offline.

## What changes with age?

The scenario uses the Atlas lifetime scale and allows the largest giant to reach 20 times the mature diameter. Every comparison places the four stars at the same fraction of their lives, to the nearest displayed sample. The age slider gives short phases extra screen time. The charts use the actual fraction of life along the horizontal axis.

| Class | Life (yr) | Mature diameter (mi) | Mature temperature (K) | Peak diameter (mi) | Final mouth with aging (mi) | Final mouth held mature (mi) | Lifetime unable to dip | Underground light escaping directly |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| M | 1,000,000 | 3 | 3,300 | 3.36 | 27.7 | 6.4 | 0% | 8.1% |
| K | 300,000 | 7 | 4,600 | 140 | 127.2 | 59.8 | 4.1% | 33.4% |
| G | 100,000 | 10 | 5,800 | 200 | 125.9 | 101.1 | 6.3% | 35.5% |
| F | 45,000 | 13 | 6,500 | 260 | 131.6 | 114.1 | 7.2% | 36.3% |

The final mouth is the diameter at the surface just before the remnant returns. The fixed control holds each star at its mature size and temperature from the start, including during opening. The interference and light columns use the aging run. **Every result assumes that an initial passage exists.** The M star needs help to make that passage in one year.

### At 41% of life

![Four sections across the wells at the G star’s mature stage](conduit/mature.png)

The orange border shows the thermal state of the thin wall layer. The widening upper bowl forms where the light lands repeatedly. Over time, a constriction can shade the deeper rock. The bottom of the model is 150 km down.

### At 97.8% of life

![Wide view at the first giant peak](conduit/wide.png)

[Inspect the same wells at the earlier scale](conduit/giants.png). The G star first fails the clearance test at about year 92,100. At year 97,800 it spans 200 miles over an opening about 122 miles wide. It contracts to 40 miles, fits again, expands to 152 miles and fails again. The rule in this experiment keeps a blocked star above the rim. A real collision would require a separate model. In the setting, this rule could give a civilization two eras without the usual disappearance of its sun.

![Wall heating in the G shaft, by depth and relative age](conduit/heat.png)

The horizontal axis is fraction of life and depth increases downward. Each color represents cycle-averaged heat per meter of depth, integrated around the circumference. The scale is logarithmic. Dark regions can be shadows or very weak illumination. Small steps follow the finite depth slices. This plot measures power, whereas the [thermal sections](thermal.md) show rock temperature and melting.

The M star follows a low-mass track that brightens and turns blueward before contracting, inspired by [Adams and Laughlin](https://sites.astro.caltech.edu/ay1/RevModPhys.69.337.pdf#page=4). It represents one low-mass example. The K and F cases borrow the dimensionless G schedule, scaled to their own size, lifetime and temperature. The G sequence uses the existing [solar experiment](../src/origins/evolution/stellar.mjs), informed by [Schröder and Smith](https://academic.oup.com/mnras/article/386/1/155/977315). The compressed ages, expansion cap, temperature floor and remnant sizes are worldbuilding choices. [Track definitions](../src/landscape/conduit/tracks.mjs) interpolate log diameter and temperature smoothly between explicit milestones. Power is πD²σT⁴ throughout the cycle.

## Can a star reach the surface?

The trial route is a cylinder 150 km deep and 10% wider than the young star. Opening it requires heating each layer to its local liquidus, melting it and lifting the specified fraction to the surface. The remainder is assumed to intrude at the same depth. Compare that cost against the entire forward hemisphere of the young star. Collecting all of that power in the right place would be extremely optimistic.

| Class | Minimum ascent time at full young power | At 1% power |
|---|---:|---:|
| M | 2.28 yr | 228 yr |
| K | 0.63 yr | 63 yr |
| G | 0.25 yr | 25 yr |
| F | 0.16 yr | 16 yr |

For a one-year rise at 1% power every star falls short. An existing weakness, partial melt and displacement by pressurized magma could reduce the excavation cost. A slower ascent also allows more energy to accumulate, although it gives the surrounding rock more time to close. The opening test does not change the post-emergence starting geometry. It identifies which scenarios require an additional mechanism.

### Could the core wait underground?

In [Beneath the Sunwell](../studies/thermal.html), try the two 1,000-year presets and select **Formation**. A four-year ramp at 150 km depth is followed by the indicated wait and then a one-year rise at the selected buried power. The reference is a 10-mile, 5,800 K emitter radiating 52,212 TW at maturity. The following fractions refer to formation alone, including the wait.

| Buried power | Wait | Heat supplied during formation (ZJ) | Fraction above the rock model's capacity |
|---|---:|---:|---:|
| 1% | None | 33 | 0% |
| 100% | None | 3,295 | 68.4% |
| 1% | 1,000 yr | 16,510 | 89.6% |
| 100% | 1,000 yr | 1,650,985 | 99.7% |

One zettajoule is 10²¹ joules. Even a dim, long wait can overwhelm this local heat sink. The rock solver caps each cell at 2,600 K and records the excess separately. Gas, melt transport, ejection and pressure could change the outcome substantially. A short brightening during emergence along an already moving plume is a useful next hypothesis. A persistently bright, deeply confined star would require a way to export enormous amounts of energy.

## What happens to the light and rock?

- **Direct light.** The [ray calculation](../src/landscape/conduit/rays.mjs) integrates the solid angle of the first wall, opening or ledge visible from a point on the axis. It includes shadows from narrower layers. The G example sends 35.5% of its underground radiation straight to the sky. Across its entire life, including the time above the rim, 49.1% goes skyward, 46.1% hits the plane, 4.82% hits the walls and under 0.001% crosses the deep boundary. These are the first destinations. The fate of the remaining wall radiation after uptake is unresolved.
- **Wall heating.** The model assigns 0.1% of incident wall power to rock. This uncertain fraction is the most important control to investigate. At 0.01%, 0.1% and 1%, the G mouth ends up **36, 126 and 361 miles** across. The first and last are sensitivity cases. The default has no observational calibration. Extrapolating a permanent transparent cavity from these values would be unwarranted.
- **Material.** In the G case the initial route removes about 29,245 km³. Later heating removes another 3.28 million km³ and inward creep refills 781,000 km³. The remaining opening occupies about 2.53 million km³. At the chosen 50% split, 1.66 million km³ reaches the surface and the same amount intrudes underground. These totals count rock that can be reworked. Actual island growth depends on deposition, density, subsidence and erosion.
- **Strength and return.** Even with 90% pressure support, 17.5 km of cool wall crosses the illustrative failure threshold. An open, transparent shaft with that much pressure support needs a physical explanation. In the default run the remnant encounters its first constriction at 70 km for M and 140 km for K and G. Forward remnant radiation for a year exceeds the ideal clearing cost in those cases. F has a clear route at 60 layers but a plug at 143.75 km with 120 layers. Its return remains unresolved. Collapse, water, wreckage and far less efficient heat transfer could obstruct any of them.
- **Nearby settlements.** On an airless flat surface absorbing 65% of incident light, the radius where average absorbed flux balances blackbody emission at 212°F grows from 409 miles for mature G to 2,114 miles at the first giant peak and 2,342 miles at the second. At 900-mile spacing this affects multiple neighboring territories. The screen ignores thermal inertia, terrain, neighboring light, steam, atmospheric circulation and ocean currents. Actual boiling and habitable boundaries require a climate calculation.

## How the calculation works

[The integrator](../src/landscape/conduit/study.mjs) averages a sinusoidal trajectory with 32 phase samples in each part of the cycle. The centers spend 10% of each unobstructed cycle below the rim, turning at 32 km. Maximum heights are 90, 440, 1,190 and 2,400 miles for M through F. It checks the full spherical envelope, including the cap below the turn. A failed test lifts the lowest position so the bottom touches the rim. Light uses the center approximation even during partial emergence. The finite disk, scattering, fluid pressure and actual oscillation dynamics remain open questions.

[The wall model](../src/landscape/conduit/wall.mjs) starts with the thermal study's hot geotherm. It stores heat in a 100 m effective layer and relaxes it conductively toward the host rock. The moving front pays for heating, latent heat, lifting work and the increasing area of the wall. The opening is limited to half the stellar spacing in radius. Work beyond that boundary is counted separately. Creep changes radius by exp(−ΔP Δt / 2η) for a Newtonian approximation. The surrounding rock sets most of the viscosity. A separate strength test flags layers cooler than 1,000 K where twice the unsupported pressure exceeds 150 MPa. Neither law represents a full fracture or fluid calculation. [Research on volcanic conduit shape](https://doi.org/10.1016/j.jvolgeores.2004.09.017) motivates examining pressure and erosion together. Extrapolating to fictional stellar scales is highly uncertain.

The two studies answer different questions. The heat maps keep a fixed shaft, prescribe the total trapped heat and calculate transport into the mantle. The aging study moves the wall, computes incident light and records conductive losses into the host without evolving the entire mantle. The latter's uptake applies to light that hits a wall. The former applies uptake to all underground light. Their energy budgets cannot be added.

## Verification and reproduction

The [audit](conduit-audit.json) contains fourteen four-class comparisons and five fixed-temperature heat runs. Doubling depth and ray resolution together or halving the integration step changed final mouth diameters by less than 1.6% and gross removal by less than 2.1%. The largest relative residual across light, wall heat and mass was below 2 × 10⁻¹³. This measures internal consistency. Pressure support and the fate of wall radiation remain much larger uncertainties.

Run from the repository root with the project dependencies installed.

```sh
node scripts/conduit.mjs
node scripts/conduit.mjs --audit
npm run build:landscape
npm run check
npm test
node scripts/test-conduit-browser.cjs
node scripts/test-thermal-browser.cjs
```

The first command writes milestone data to standard output and accepts a JSON settings object as its first argument. The audit command regenerates the recorded comparisons. The offline pages run their calculations in workers. No world generation, climate, terrain or campaign state is changed by these experiments.
