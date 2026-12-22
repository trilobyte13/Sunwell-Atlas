# Heat and rifting

[Offline comparison](../studies/rift.html) · [Numerical results](rift-audit.json) · [Earlier volcanic chains](landscape.md)

## How to read this experiment

Start with the standard 900-mile spacing. Switch from land to mantle warming and fault displacement. Choose the center area to inspect the faulted island, and toggle earlier sites to see how frequently it has been reworked. Switch to the cooled epoch to see how much survives. Under the stellar examples, change the height and spacing together or vary them one at a time. The land statistics always cover the full domain.

**The strongest result is a separation of scales.** Sparse lights can share a long-lived warm zone underground. Heat alone left high islands. Adding imposed extension to the weak belt generally lowered those islands and produced a faulted trough, with a thin zone of new basalt. Even in the shared case there are deep ocean gaps. The model provides no evidence of a self-sustaining spreading center yet.

![Local and transported mantle heat in the seventh generation](rift/heat.png)

![Residual displacement across the imposed normal faults](rift/fault.png)

### What might work in the setting

Core temperature and emitter temperature describe different reservoirs. The photosphere radiates, while the feeder transports hot rock from depth. With a [rock diffusivity of about 10⁻⁶ m²/s](https://geo.libretexts.org/Courses/University_of_California_Davis/GEL_56%3A_Introduction_to_Geophysics_%28Billen%29/02%3A_Diffusion_and_Darcy%27s_Law/2.02%3A_Geological_Applications_of_the_Diffusion_Equation), the characteristic length √(κt) is only 1.78 km in 100,000 years, 5.62 km in 1 Myr and 56.2 km in 100 Myr. It describes conduction into rock. The reach of light through air uses a separate inverse-square calculation with an incidence factor.

A plausible fictional connection is that a nebula feeds several mantle upwellings along the same inherited weakness. [Channelized melt transport](https://agupubs.onlinelibrary.wiley.com/doi/full/10.1002/2016GC006454) has been proposed for terrestrial plume–ridge interaction over substantial distances. [Plume-driven rift models](https://agupubs.onlinelibrary.wiley.com/doi/full/10.1029/2025JB033048) also admit failed rifts. Buoyancy, duration and initial strength matter. These analogues motivate testing a broad thermal footprint. They do not establish its width or transport efficiency here.

## What happens at playable distances?

The controlled survey spans 3,840 × 1,200 miles with three sources per generation for seven generations. The sources are jittered independently around a gently curving belt. Their projected separation is at least 80% of the setting. Only the last three contribute light in the active snapshot. Previously active sites can be arbitrarily close. The initial seafloor, locations, 21 feeder allocations and water inventory are identical across four cases. The last stellar generation is sampled on the post-emplacement surface at model time 31 Myr. The other snapshot follows 60 Myr with no further forcing or light.

Across seeds 48–53 at the nominal 900 miles, the average distance to the nearest **living** neighbor was 880 miles. The closest encounter was 773 miles. These are controlled cohorts, so these values cannot predict a future random nebular population.

| Case | Mean opening along belt | Least opening, averaged over seeds | Mean summit | Mean 40-mile land relief |
| --- | ---: | ---: | ---: | ---: |
| Local heat | 0 | 0 | 7.99 km | 1,566 m |
| Local heat with imposed strain | 36.38 km | 14 m | 6.30 km | 1,234 m |
| Shared heat | 0 | 0 | 7.80 km | 1,542 m |
| Shared heat with imposed strain | 40.44 km | 7,097 m | 6.17 km | 1,218 m |

At seed 48 the weakest segment in the shared case opened 37.34, 17.94, 7.09, 1.39 and 0.22 km for respective settings of 450, 650, 900, 1,200 and 1,500 miles. Small positive values are inevitable with smooth tails and the specified strain law. The minimum measures accumulated horizontal movement along the imposed belt. It is independent of exposure to air or continuity of replacement basalt.

![Active terrain around the central site. Small rings show earlier sites.](rift/central.png)

**Shape assessment.** The main islands have appreciable relief, bays and smaller satellites. Repeated births at the same three locations still produce an overly regular chain. The center zoom shows parallel cuts continuing offshore. Their regularity reflects the prescribed fault geometry and cross-belt transport. The model still produces smooth, rounded interiors with few branching valleys. There is no autonomous rupture, plate rotation or subduction. The test also lacks any ongoing distal plate sink beyond the compensating shortening of the outer margins.

### What if old wells fill the gaps?

The staggered variant translates each older generation along the belt. It keeps the same lateral spacing within each cohort and the same three final locations. With the 900-mile setting across seeds 48–50, the shared, extending cases changed as follows.

| Mean of three histories | Clustered | Staggered |
| --- | ---: | ---: |
| Least opening along belt | 7.15 km | 26.32 km |
| Land at last generation | 127,567 mi² | 63,500 mi² |
| Land after cooling | 119,533 mi² | 33,000 mi² |

The wider distribution warmed the gaps but diluted the supply of buoyant rock. Old sites repeatedly receiving new material were much better at remaining above sea level. An irregular mix of returns and migrating wells would be a useful next population test.

![A separate 650-mile K-class quick run with staggered earlier wells marked](rift/staggered.png)

## Light and land

The stars in each run have identical, fixed mature properties. The heat input to the mantle is deliberately held constant across stellar classes. The screen uses 50% visibility, 65% absorption and an isotropic emitter at a specified lit height. Each cell sums contributions from all living suns before solving σT⁴ = absorbed flux. The simple screen compares with the radiated power at 32°F, 122°F and 212°F. It predicts neither a daily maximum nor a climate. The 32–122°F interval is deliberately broad. Greenhouse warming, day length, ice, pressure, transport, giant phases and local habitability need a coupled climate run. The earlier [dry surface melting experiment](third-generation.md) is separate.

| Seed 48 with shared heat and extension | Nominal spacing | Height while lit | Land at 32–122°F | Land above 122°F |
| --- | ---: | ---: | ---: | ---: |
| M, 3 mi at 3,300 K | 900 mi | 90 mi | 30.9% | 0% |
| M, same emitter | 900 mi | 200 mi | 0% | 0% |
| K, 7 mi at 4,600 K | 900 mi | 200 mi | 0% | 100% |
| K, same emitter | 650 mi | 440 mi | 44.6% | 55.4% |
| K, same emitter | 900 mi | 440 mi | 100% | 0% |
| G, 10 mi at 5,772 K | 900 mi | 1,190 mi | 45.5% | 54.5% |
| G, same emitter | 1,500 mi | 1,190 mi | 100% | 0% |
| F, 13 mi at 6,500 K | 900 mi | 2,400 mi | 66.2% | 33.8% |
| F, same emitter | 1,500 mi | 2,400 mi | 100% | 0% |

These deliberately varied heights are sensitivity tests. They are not a new oscillation rule. At 200 miles height even 1,500 miles of spacing left every exposed cell above the hot threshold in both the G and F examples. Islands sit near their sources. Increasing the distance between stars can cool a midpoint while the islands remain overheated. At a fixed height and diameter the intrinsic luminosity is unchanged by position.

## Numerical design and code review

- [Thermal forcing](../src/landscape/rift/forcing.mjs) assigns 35% of residual heat by default to overlapping, area-normalized footprints. Their two radii grow from 75 miles at 80 and 25 km/Myr, saturating at 340 and 125 miles along and across the belt. The decay time is 18 Myr for both heat stores. Equal feeders get equal shares of the pooled transported energy. This is a parameterized envelope for mantle flow. It conserves integrated heat but does not solve a mantle velocity field, feedback on differentiation or lateral transport of buried roots.
- [Plate motion](../src/landscape/rift/plate.mjs) uses 7 km of inherited oceanic crust. The imposed full opening rate is at most 6 mm/yr by default. It scales with ΔT/(ΔT+80 K), resistance from strong roots and an edge taper. ΔT is a layer-mean proxy over 150 km. Cross-belt fluxes move the sheet, added rock, sediment and the birth-time moment of the new basalt. The outer velocity vanishes. The two inward-dipping 55° normal faults share the unfilled heave. A 16% transient throw relaxes over 7 Myr with balanced shoulder and trough offsets. [Partitioning between dikes and fault slip](https://www.nature.com/articles/nature03358) motivates the experiment. The fault positions and partition coefficients are prescribed.
- [Coupling](../src/landscape/rift/model.mjs) reserves 15% of the mantle parcel before processing the rest in the column solver. New axial rock is limited by the corresponding potential basalt yield and the extensional gap. Unused reserve is counted as unavailable after each pulse. Its heat and work are outside the active column budget. The heat invariant applies to the processed portion only. Age is a mass-weighted tracer of axial basalt, with cells under 1 m suppressed on the age map. The cooling phase continues lower-crustal spreading without imposed extension. The tracer does not resolve individual layers.
- [Lower-crust flow](../src/landscape/spreading.mjs) now limits export across all four faces to material above the 16 km lid threshold in this study. It uses a depth-averaged lithology and leaves previous survey controls reproducible. The older [serial survey](../src/landscape/survey.mjs) rejects overlapping pulses that previously advanced the clock incorrectly. The new coupled experiment sums three simultaneous deliveries before advancing one interval.
- [River incision](../src/landscape/rivers.mjs) weights contributing area by an illustrative local wet fraction during 40,000 years per pulse. Dark or intensely heated cells contribute no local runoff, but can receive upstream water. Gross erosion can include reworked sediment. The old 8 km swept valley width applied equally to headwaters and trunks. The new width scales with the square root of wet contributing area up to 8 km at 10,000 km². [Channel-width scaling](https://esurf.copernicus.org/articles/10/875/2022/index.html) motivates the exponent. The conversion to a swept valley is an assumption. Sediment transport distance also uses a fixed physical reference length. The original six-stage study retains its earlier drainage law as a historical control.

### Checks and remaining uncertainty

At 10 versus 5 miles per cell across seeds 48–50, gross erosion changed by 2.4–3.7% in the shared, extending case. For seed 48 the earlier fixed-width trial changed by 33%. Halving the time step changed gross erosion by 1.6% at seed 48. Fine grids still resolve steeper scarps. Treat local relief, small islands and shoreline detail with caution. Global convergence of relief or climate has not been established.

The offline study uses a cancellable CPU worker with transferable maps. All four cases share the same expensive deep-column and illumination calculations. Layer changes, markers and zoom are display operations. One local Node run took 0.59 s at 192 cells, 2.6 s at 384 and 13.2 s at 768. Machine load was significant in later trials, with the fine grid taking up to 53 s. Use the quick grid for exploring settings and the finer grids for checking a selected case. Automated checks cover the split donor at the axis, rock and heat invariants, identical zero-forcing controls, chronology, age transport, replay, light superposition and resolution. The largest reported relative residual for heat redistribution, either surface lithology, the plate or water across 38 runs was below 6 × 10⁻¹². The original GPU climate solver remains separate.

```sh
node scripts/rift.mjs
node scripts/rift.mjs --audit
npm run build:landscape
npm run check
npm test
node scripts/test-rift-browser.cjs
```

**Next test.** Remove the prescribed continuous weakness. Use local strength, load and differential stress to determine where a fault can slip. Test whether gaps actually fail and whether enough young rock is emplaced to sustain a spreading center. Couple stellar altitude and oscillation to atmospheric and ocean transport before selecting any permanent stellar spacing.
