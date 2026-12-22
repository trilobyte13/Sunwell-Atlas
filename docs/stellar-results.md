# Land after the last sun · Phase 1

[Open the experiment](../studies/stellar-geology.html) · [Giant expansion](../studies/stellar-geology.html#giants) · [Implementation plan](stellar-geology-plan.md)

**The two feeders left durable islands. A continental root remains an open question.** In the reference run, adding differentiation and mantle depletion increased cold support by 16.7% relative to basalt alone. The exposed area after cooling more than doubled. The two largest land areas came from placing the second feeder close to the first. Only the coincident pair met the strong-root criterion at seed 48, and only over a fraction of its land area.

## Observations

A 1,200 × 750 mile basin, seed 48, 192 × 120 cells, 20 km peak equivalent basalt per pulse. Both pulses have the same available mass and processing energy. The first ends at 1 Myr and the second at 41 Myr. The last column measures the largest connected candidate root, including submerged areas. Results are rounded.

| Case | Spacing (mi) | Land at 41 Myr (mi²) | Land at 341 Myr (mi²) | Final cold support (km³) | Strong root (mi²) |
| --- | ---: | ---: | ---: | ---: | ---: |
| A · Nebula only | — | 0 | 0 | 0 | 0 |
| B · Basalt | 150 | 11,875 | 586 | 358,191 | 0 |
| C · Differentiation | 150 | 14,609 | 1,484 | 418,116 | 0 |
| D0 · Coincident | 0 | 18,945 | 12,344 | 390,382 | 938 |
| D1 · One radius | 75 | 19,180 | 10,117 | 401,161 | 0 |
| D4 · Four radii | 300 | 13,945 | 2,617 | 423,813 | 0 |

Spacing is between successive generations. The two feeders never operate together. The close cases test the return of activity near an old scar. They impose no spacing rule on simultaneously living suns.

**Interpretation.** The more widely separated pair supported a greater volume but distributed it over a wider area, much of it submerged. Concentrating material could raise land even as reheating stripped depleted mantle. The reference C case retained 2.67 × 10¹⁷ kg of light crust. It lost almost 90% of its exposed area between extinction and final cooling. The nebula is assigned only transient lift in this test. Its zero cold support follows from that assumption. The informative comparison for permanence is C against B.

### Sensitivity

- Seeds 48, 49 and 50 all produced more cold support and surviving land in C than B. For D0 the largest strong root ranged from 625 to 4,102 mi². Only seed 49 had a qualifying D1 root. D4 at seed 50 ended entirely underwater. Three seeds show sensitivity and cannot establish frequencies.
- At widths 96, 192 and 384 the C case retained 1,875, 1,484 and 1,523 mi². Its integrated support varied by less than 0.01%. The B shoreline shifted from 586 to 537 mi² between the last two grids, over the 5% investigation threshold. At 192 cells this island covers just 15 cells. Treat the area as approximate. The 96-cell D0 strong root is also poorly resolved.
- Halving the active step from 50 to 25 kyr at width 192 changed C support by under 0.01%, C land by one cell and D0 qualifying area by zero cells. Across the sweep the largest relative residual in the three conservation checks was below 3 × 10⁻¹⁴. These checks address the numerical discretization and bookkeeping. They cannot establish physically correct rates.
- Maximum remaining thermal lift in the reference cases at 341 Myr was below 3 mm. No extra cooling interval was needed for these inputs.

## Why did the original West coast disappear?

The [paired legacy controls](stellar-controls.json) use the original two wells, 500 miles apart, seed 48 and width 384. Between 255 and 350 kyr, 279 previously exposed West cells were underwater by the later date. Across this same set the mean bed height relative to sea fell 1,284 m.

| Contribution to relative bed height | Mean change (m) |
| --- | ---: |
| Cooling | −978 |
| Additional emplacement | +191 |
| Flexural subsidence | −546 |
| Erosion | −21 |
| Deposition | +38 |
| Falling sea level | +31 |

When erosion and sediment transport stopped at 255 kyr, **278 of 279** were still submerged at 350 kyr. When disabled from the beginning, 271 of these locations were underwater. The second comparison starts with a different coastline. Erosion rates elsewhere still need independent calibration.

The file includes 160, 255, 350, 500 and 2,000 kyr. Transition rows compare endpoints, so intermediate emergence can be missed. Positive cooling terms indicate warming. The erosion term is gross local cut and deposition is the net sediment change plus that cut. All terms reconcile per cell. West and East use the two halves of the basin.

## What the model assumes

- [Columns](../src/origins/evolution/columns.mjs) store mass per area and energy per area. Each cell receives a finite source parcel and energy allocation. At most 20% melts. Partial remelting depends on burial and a fixed hydration proxy. Dense residue leaves on a 5 Myr timescale. New depleted material can be retained and subsequently stripped. The tracer records first-generation light crust. B exports all residual mantle. The balance covers the feeder's processing cost, stored sensible heat and cooling loss. The common nebular swell and stellar radiation are prescribed externally.
- [The experiment](../src/origins/evolution/experiment.mjs) normalizes a Gaussian pulse with a 75-mile radius, truncated at four radii. Its simplified local load response uses a submerged density contrast even at exposed elevations. It includes delayed compensation, without a lateral elastic plate. Cooling, foundering and the changing equilibrium load are integrated analytically between pulses. The cold diagnostic removes thermal support and equilibrates loading while retaining existing stocks. Actual future bed heights also reflect further loss of dense residue.
- The 360 m nebular swell decays once the last pulse ends. The model conserves liquid-equivalent water in a connected ocean. New columns have prescribed hydration and zero surface transport to isolate construction. Erosion is measured separately in the legacy controls. Surface heat, ice flow, faults, lateral mantle transport and dynamic climate are outside this comparison.
- At least 40 km of retained root, 75% stiffened mass and under 100 m of stellar thermal lift qualify a column for the four-connected root diagnostic. These are exploratory thresholds. A later disturbance and mechanically resolved deformation are needed before calling a block a craton.
- [The solar comparison](../src/origins/evolution/stellar.mjs) samples a single solar analogue. It adjusts radius and emitted power while holding stage temperatures fixed. The relative power at the full first giant is about 2,706× using the tabulated rounded radius and temperature and the Atlas solar calibration. A 200-mile reference center rises when needed to maintain 5 miles of clearance. The light calculation excludes atmosphere, rim, time averaging and absorption. The two geological pulses are prescribed independently of all six solar snapshots.

## Reproduce

Open the bundled study directly. For development run the following commands from the repository root with the existing development dependencies installed.

```sh
node scripts/stellar-study.mjs --seed 48 --width 192 --depth 20 --expansion 20
node scripts/stellar-study.mjs --width 384 --expansion 256
node scripts/stellar-study.mjs --refine 2
node scripts/stellar-study.mjs --controls
node scripts/stellar-study.mjs --cells
npm run build:stellar -- --controls
npm test
npm run check
node scripts/test-stellar-study.cjs
```

The first three commands print JSON with the six cases, ages, integrated budgets and stellar calculations. Use widths 48, 96, 192, 384 or 768. Depth is in km and refinement divides the active step by 1, 2 or 4. The controls option prints the fixed legacy comparison. The cells option emits one JSON record per drowned cell with signed changes in metres and map coordinates in miles. The build command refreshes the offline page and the saved controls. The browser test uses Edge by default and accepts ATLAS_BROWSER.

**Next experiment.** Reheat the cooled candidate roots with an identical third pulse, include a matched case with stripping disabled and compare a simple lateral thickening model. This can distinguish growth that persists through another event from a transient concentration of material.
