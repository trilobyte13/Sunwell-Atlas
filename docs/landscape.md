# Land in motion · Comparing stellar geology

[Offline study](../studies/landscape.html) · [Chain experiment](../studies/landscape.html#chain) · [Numerical audit](landscape-audit.json) · [Earlier foundation tests](third-generation.md)

## Working interpretation

**A Sunwell could sit over a plume-like feeder. Closely spaced feeders can build a volcanic ridge. Demonstrating crustal spreading needs a separate test.**

The Atlas uses a 75-mile characteristic feeder radius. Its 150-mile width is about 241 km, measured across the points where the original Gaussian delivery falls to 1/e of the central value. Upper-mantle plume widths depend on how they are defined. One [study of sheared plumes](https://agupubs.onlinelibrary.wiley.com/doi/full/10.1029/2004GC000749) estimates about 160–400 km. A newly arriving [plume head](https://www.sciencedirect.com/science/article/pii/002449379390035B) can be much broader. Compare the feeder at depth with a conduit. The hole through the crust and the visible photosphere have their own dimensions.

[Models of early cratonic roots](https://www.frontiersin.org/journals/earth-science/articles/10.3389/feart.2022.966397/full) include melt extraction by mantle upwellings and subsequent thickening. [Plume-driven rebuilding](https://www.nature.com/articles/s41586-021-03395-5) and [plume-related erosion of old roots](https://www.nature.com/articles/s41467-019-13871-2) are both credible analogues. The model retains depletion, cooling, strengthening and disruption as separate processes. The terrestrial evidence leaves room for more than one route to stable continents.

## Same births, six successive models

Each row is an average over seeds 48–53 at 192 × 120 cells, 10 miles per cell. Each history has the same 36 births as the previous survey and ends at 511 Myr. The final 300 Myr have no stellar births. Areas and percentiles are calculated from native cells. The 95th percentile is computed over exposed land in each run before averaging. Compactness describes the largest connected island. It approaches 1 for a circle.

| Stage | Highest point (km) | 95th (km) | Land (mi²) | Shelf (mi²) | Compactness |
| --- | ---: | ---: | ---: | ---: | ---: |
| 0 · Original fracture-guided construction | 10.28 | 7.34 | 214,967 | 8,667 | 0.38 |
| 1 · Add gravitational spreading | 6.32 | 5.63 | 229,833 | 6,350 | 0.44 |
| 2 · Add rivers and sediment | 6.12 | 5.36 | 247,367 | 6,000 | 0.60 |
| 3 · Add mobile surface melt | 6.11 | 5.35 | 247,517 | 6,083 | 0.60 |
| 4 · Change fracture pathways | 6.24 | 5.46 | 237,817 | 6,700 | 0.55 |
| 5 · Test stress-sensitive spreading | 6.76 | 5.56 | 235,783 | 7,067 | 0.55 |

### Assessment by stage

**0 and 1 · Gravity.** Spreading made the largest improvement in peak heights. The original survey produced a 12.65 km high point at seed 51. Spreading lowered it to 6.38 km. The trade-off is clear in the maps. Broad peaks lose most of their smaller ridges. Simple viscous flow transmits too much of the surface slope to depth.

**2 · Drainage.** The model routes displaced mass to basins and marine fans. The submerged shelf within 200 m of sea level became smaller on average even while land grew. Some deposited material crossed the shoreline. The strong increase in compactness indicates that sediment also fills too many small coastal indentations. Shelf area is sensitive to cell size. The runoff control scales an assumed wet duration. It supplies no evidence that a dark, frozen region actually has rivers throughout its history.

**3 · Stellar light.** An average 74,412 km³ of melt moved over the entire sequence, counting repeated movement. The mean highest point changed by about 9 m and mean land by 150 mi². Even a modest regional effect could bury valleys or destroy settlements locally. The dry calculation treats submerged rock as shielded and uses the surface at the end of each pulse. It omits steam, fluid mixing, crust formation on flows and vapor loss. At large expansion factors these omissions dominate the answer.

**4 · Structure.** A preferred direction bends and branches spatially. Reused pathways retain a weakening signal with a 65 Myr decay time. Total source mass stays fixed. This restored some embayments in the ensemble but made seed 48 rounder. The prescribed weakness influences where magma is emplaced. Mechanical fault slip is still absent.

**5 · Resistance at low stress.** This alternative preserves more relief under the same fractures. Seed 49 retains a bay and eastern peninsula. Seed 51 retains a narrow western connection and a more plausible central highland. The smooth domes and lack of branching valleys are still conspicuous. The evidence favors keeping this comparison available and testing a mechanically distinct upper crust before choosing final rates.

![Seed 49 compares the original two fracture directions with the full stress-sensitive run](landscape/survey-49.png)

![Seed 51 compares the old summit with the reduced highland and western land connections](landscape/survey-51.png)

## Can a line of wells build a ridge?

The separate experiment spaces five identical sources along an east–west line. They start 2 Myr apart and each delivers material for 1 Myr. All other settings remain fixed. The two branches use stages 3 and 4 with radial and preferentially aligned delivery respectively. The axial profile measures final height relative to initial bed elevation, both referenced to their contemporary sea levels. The minimum along the line tests how much the weakest sampled connection rose. A screening threshold of 1 km is a plotting choice. It is independent of how much of the line emerges.

| Spacing (mi) | Radial minimum (m) | Aligned minimum (m) | Aligned axis emerged |
| ---: | ---: | ---: | ---: |
| 75 | 4,737 | 5,326 | 100% |
| 150 | 3,144 | 3,435 | 88% |
| 300 | 113 | 174 | 11% |
| 450 | −77 | −38 | 7% |

[At 150 miles](landscape/chain-150.png) there is substantial connected relief even in the radial case. Alignment raises the lowest segment and joins much more land. [At 300 miles](landscape/chain-300.png) both cases leave deep gaps. Negative changes at 450 miles include sea-level rise elsewhere in the closed basin. These four spacings do not establish a universal cutoff. The 75-mile test deliberately overlaps footprints. Only one source is active at a time.

A [mid-ocean ridge](https://oceanexplorer.noaa.gov/ocean-fact/mid-ocean-ridge/) creates ocean floor across a divergent boundary. A plume can help localize [rifting in an extending region](https://www.sciencedirect.com/science/article/pii/S0040195117301245). The present test has no independent horizontal plate separation, crustal replacement at the axis or age bands moving away from it. It supports an elongated volcanic rise. For Sunwells spaced hundreds to thousands of miles apart, a physically interesting next test would let the larger nebular upwelling stretch a weak belt and permit dikes to connect isolated sources. An otherwise identical run without extension would test causation.

## Physical assumptions and numerical limits

- [Lower crust](../src/landscape/spreading.mjs) uses the gravitational channel-flow scaling ρgH³/(12η). The mobile layer starts above 16 km of added rock and its effective thickness saturates at 14 km. Mobility fades with cooling. The reference viscosity is 3 × 10²⁰ Pa s. A [weak lower crust](https://academic.oup.com/gji/article/210/2/1070/3820905) motivates the range. The alternative multiplies mobility by the squared ratio of estimated shear stress to 5 MPa, capped at 1. [Power-law flow](https://www.sciencedirect.com/science/article/abs/pii/S1367912019301324) motivates testing stress sensitivity. The chosen thresholds are hypotheses. The model moves rock beneath the surface with local compensation and does not transport deep heat or mantle roots along with it.
- [River routing](../src/landscape/rivers.mjs) reuses priority-flood drainage and a [stream-power incision approximation](https://onlinelibrary.wiley.com/doi/abs/10.1002/esp.3462) proportional to the square root of contributing area times slope, with a coefficient of 2.5 per Myr. Erosion reaches loose sediment first. An assumed 8 km swept valley width limits the area cut on coarse grids. The experiment assigns 0.1 Myr of wet time per pulse and a 0.2% background allowance in quiet intervals. Depressions retain sediment. Marine outlets distribute it within 55 km through connected wet cells. The model does not yet simulate a full water cycle.
- [Surface melt](../src/landscape/lava.mjs) uses [transient dry-rock heating](third-generation.md) and requires a mobile fraction. Below a ratio of 0.35 between maximum liquid-equivalent thickness and deepest melt front it stays put. The moving fraction flows downhill with an illustrative 24 km deposition scale and stops at a local low or the first wet cell. [Lava mobility](https://www.usgs.gov/programs/VHP/lava-flows-destroy-everything-their-path) also depends on composition, discharge and cooling. These unresolved properties make this an end-member test.
- [Rock accounting](../src/landscape/rock.mjs) checks each lithology separately against the identical deep history. Surface movement redistributes the two constituents in proportion. Sediment retains the parent density. The water solver uses a connected basin. Shelf includes all submerged cells within 200 m of sea level. Gross moved quantities can exceed final inventories because subsequent events rework deposits. The [solver](../src/landscape/survey.mjs) advances the surface after each 1 Myr delivery and during quiet intervals, with shorter internal steps for fast flow. Deep forcing remains independent of altered surface loading.
- **Convergence.** For seed 48, stage 4 at widths 192 and 384 gave 222,000 and 223,825 mi² of land, with peak heights 5,848 and 5,860 m. Gross erosion changed from 1.50 to 1.78 million km³, about 19%. Halving quiet and emplacement steps at width 192 changed area by less than 0.1%. The aligned 150-mile axial minimum changed from 3,435 to 3,447 m at double resolution. At 300 miles it changed from 174 to 154 m. Water and lithology residuals stayed below 10⁻⁹. Closed budgets do not imply a converged sediment rate.
- **Defect fixed.** The shared [drainage priority queue](../src/origins/drainage.mjs) was using a cell index as a heap position. A tributary could deliver sediment after its receiver had already been processed. A regression checks downstream ordering on 31 small basins. The project also checks unassigned sediment after each routing pass.

## Reproduce and extend

Open the offline page directly or run these commands with the existing dependencies.

```sh
node scripts/landscape.mjs --seed 49 --width 192
node scripts/landscape.mjs --spacing 150
node scripts/landscape.mjs --audit
node scripts/landscape.mjs --reference
npm run build:landscape
npm test
npm run check
node scripts/test-landscape-browser.cjs
```

The audit emits the full comparison as JSON. Reference generation refreshes cached maps for seeds 48, 49 and 51 and four chain spacings. Rebuild the page after refreshing the cache. Only cached display fields are rounded to 0.1 m. Metrics use full precision. Custom inputs run the same CPU equations in a replaceable worker. Fine grids are intentionally slower. Shared deep histories and thermal profiles reduce repeated work. Independent source, transport, measurement and rendering modules allow a future GPU backend to be compared with the CPU results.

**Priority for the next test.** Couple deformation to a resistant upper crust with discontinuous faults. Measure ridge continuity and local relief at fixed physical distances. Resolve coarse river area scaling before tuning runoff. This will help distinguish genuine geological valleys from numerical smoothing.
