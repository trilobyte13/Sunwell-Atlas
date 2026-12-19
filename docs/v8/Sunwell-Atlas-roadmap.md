# Sunwell Atlas · A plan for the next simulation

**Recommendation** — Make the next release a small, testable climate model and a fast way to search for interesting eras. Build its first WebGPU experiment alongside the CPU reference. Add continuous geological history after the water and energy budgets work.

The campaign payoff is a world where a wet coast, a glaciated pass, a drowned city and a forest between neighboring suns each have a history the atlas can explain. The best first experiment is a pair of wells on either side of an ocean, with a mountain barrier that can be raised or removed.

This assessment covers [Sunwell Atlas v8, commit baaa66e](https://github.com/trilobyte13/Sunwell-Atlas/tree/baaa66e). No application changes were made. [Measurements](sunwell-audit-results.json) and a [Node audit script](sunwell-audit.cjs) accompany the plan.

## 1 · What the tests found

### The atmosphere loses its best moisture source

At the standard 256² resolution in **The living plain**, seed 48, 17.7% of the water samples display as steam on Day 91. Of 2,344 water samples at or above 212°F throughout the 24 displayed observations, 1,694 have zero evaporation over the longer climate window. Just 1% of total evaporated water escapes through the map edge. In this world the main problem is internal.

- The [evaporation calculation](https://github.com/trilobyte13/Sunwell-Atlas/blob/baaa66e/index.html#L2118-L2144) only runs over water between 32°F and 212°F. A controlled calm sea at 210.2°F evaporated 163 inches per reference year and rained it all back locally. At 213.8°F both quantities were zero. The simulated sea stays in place in either case.
- Winds follow a smoothed temperature field clipped to −58°F through 122°F. Vapor capacity stops rising at 104°F. Extremely hot water can therefore sit beneath a nearly flat wind field. Converging vapor rains out locally and the upper return stream is dry. No vapor or cloud mass is carried from one interval to the next.
- The system can conserve the water it puts in motion while omitting much of the water that should enter the air. Increasing the wind limit alone produced a poor result.

**Controlled speed comparison** · Same 19 hexes, seed 48, 128², year 0, sun-driven winds and both heat exchanges on. Each year here is 360 Earth days.

| Speed limit | Median local speed¹ | Mean land precipitation | Desert² | Forest² |
|---|---:|---:|---:|---:|
| 12 mph | 3.44 mph | 8.54 in/yr | 54.0% | 14.7% |
| 24 mph | 7.00 mph | 10.62 in/yr | 55.6% | 11.1% |
| 50 mph | 14.94 mph | 13.01 in/yr | 57.8% | 6.9% |

¹ Median across the map of each cell’s mean speed. ² Percent of land classified into the seven groups from desert through tropical forest, excluding ice, tundra, scorched ground and dark refuges. Forest combines boreal, temperate, warm and tropical forest. These results describe the current model. The new world can have different proportions.

### Meeting winds can give you a rain belt or a dry divide

A controlled warm center between two cooler coasts received **230 inches/yr** at the center. Swapping the gradient to put warm water on both sides left the cool center at **zero**. These were fixed temperature fields with wind and water transport active.

I also ran two identical 1.5-mile, 3,000 K suns 100 miles apart above a flat sea, with feedback disabled to isolate transport. Surface air moved toward the suns along the line joining them, and toward the midpoint across that line. The midpoint received **0.28 in/yr**, while a point 6.1 miles east got **242 in/yr**. Doubling grid density gave 0.31 and 246 in/yr at nearly the same locations. The structure survives refinement. Its extreme concentration deserves investigation.

The [current solver](https://github.com/trilobyte13/Sunwell-Atlas/blob/baaa66e/index.html#L1755-L1832) sends air strictly uphill in its temperature field. A surface streamline cannot loop. Equal opposing arrows can yield a zero average at both an intense convergence and a calm point. A useful forecast must distinguish moist ascent, dry subsidence and shear. The [National Weather Service explanation of convergence](https://www.weather.gov/source/zhu/ZHU_Training_Page/Miscellaneous/Divergence/divergence.html) gives the vertical-motion principle. Wind shear alone cannot guarantee rain.

### The terrain already matters

In a fixed temperature gradient, adding a 2,800 m ridge reduced cross-ridge speed from 3.71 to 1.37 mph at the crest. Precipitation immediately upwind rose from 11.2 to 133.4 inches/yr. Four cells downwind it fell from 11.0 to 3.3 inches/yr. This is a useful directional response. The magnitude needs calibration against slope, grid size and atmospheric stability.

The model includes height-dependent cooling, drag across elevation changes and upslope moisture removal. It lacks separate overflow above ridges, valley channeling, descending-air warming and a test for when a mountain blocks only the lower layer. Ocean exchange checks both neighboring cells for connected liquid sea and mixed depth. Its currents lack the momentum to keep flowing around a headland once the local wind changes.

### A desert can mean three different things

The [biome classifier](https://github.com/trilobyte13/Sunwell-Atlas/blob/baaa66e/index.html#L2265-L2286) assigns thermal extremes first. The remaining land uses the fraction of evaporative demand met by soil water. Only periods from 41°F to 113°F count. Zero qualifying demand becomes maximum stress. At 256² the living plain contains 2,843 desert cells, one temperate forest cell, 344 warm forest cells and 13 tropical forest cells. There is no separate rainforest category.

In **First islands**, year 1,000,000 at 128², 128 desert cells received more than 1,000 mm (about 39.4 inches)/yr. All 128 had means at or above 113°F and a moisture score of zero. That preset runs without seasonal climate. In this case lethal heat is being reported as drought. High annual rainfall alone would also be insufficient to establish a forest if the water comes as snow or arrives during a brief flood.

### An empty ocean needs an explicit starting climate

**First islands** starts with no suns and 0.09 W/m² of basal heat. At year zero all 9,832 valid samples were frozen to the bed, all crossed the atmospheric condensation warning threshold and the sampled surface was **−395.8°F**. The atmosphere still behaves as though it were available for circulation.

For a liquid start, I recommend defining “empty” as **no exposed land**. Begin with submerged active wells and a precomputed climate, verify the open-water fraction, then let geology advance. If every well must initially be dark, offer a separate frozen origin with volatile storage and thaw, or specify an engineered heat source with an explicit energy budget. Never require land to emerge before a star can be born.

## 2 · What to accelerate

A local offline Edge worker on the GTX 1080 obtained a hardware NVIDIA Pascal adapter and returned 1,024 correct integer results from a compute shader. This verifies the path on that installation. A speedup for the climate model remains unmeasured. [WebGPU adapter selection](https://developer.mozilla.org/en-US/docs/Web/API/GPU/requestAdapter) depends on the browser and context. Retain a CPU worker for unsupported systems and as a reference.

Two instrumented Node runs per size on this workstation, with 9 active stars and 19 hexes, gave these wall-clock ranges. Browser rendering is excluded.

| Operation | 128² | 256² |
|---|---:|---:|
| Full new climate | 4.98–5.23 s | 21.22–21.63 s |
| Water, wind and heat exchange | 3.51–3.73 s | 15.65–16.27 s |
| Seasonal temperature integration | 0.61–0.63 s | 2.36–2.81 s |
| Basement and land including flooding | 0.09–0.28 s | 0.32–0.66 s |
| Biome classification with water available | 0.002–0.015 s | 0.006–0.062 s |
| Selecting a cached date | 0.07–0.24 s | 0.31–0.48 s |

Some functions contain others. Timings are indicative. The [water loop](https://github.com/trilobyte13/Sunwell-Atlas/blob/baaa66e/index.html#L2020-L2235) took **74–75%** of the standard run. Biomes are cheap. Terrain will matter more once erosion actually accumulates.

| Put on GPU first | Put on GPU later | Keep on CPU initially |
|---|---|---|
| Stellar heating, per-cell thermal storage, air and water fluxes across neighboring cells, vapor and heat updates | Plume uplift, slope erosion, sediment transport, vegetation scoring and summary reductions | Star events, adaptive time steps, priority flood, drainage ordering, route graphs, checkpoints and search decisions |

The existing downwind ordering and reverse return pass have long dependencies. Porting those loops verbatim would keep much of the work serial. Use shared border fluxes and alternating state buffers. Each border exports exactly what its neighbor imports. Keep grids on the GPU, read back small scores during search and retrieve detailed maps only for inspected candidates.

At the standard scale a cell is about 7.2 miles across. A 12 mph wind crosses 600 such cells in 15 days. Treat the 15-day calendar as an output interval. Benchmark a conservative time-stepping method at coarse atmospheric resolution against a finer reference. A faster shader cannot by itself make a 15-day local transport step stable.

## 3 · The build order

### First release · A wet coast that can be explained

1. **Fix phase changes and keep a water inventory.** Track liquid, ice, soil moisture, snow, vapor and cloud water. Hold boiling liquid near the local pressure-dependent boiling temperature while excess heat converts available water to vapor. Limit evaporation by available energy and mass, allow basins to dry, and release latent heat where condensation occurs. [Penn State’s phase-change explanation](https://courses.ems.psu.edu/earth111/node/841) describes the energy requirement. Track water and heat crossing the map boundary, including contributions from the surrounding plain.
2. **Give moisture a path out of the hot zone.** Keep a lower air layer and a free atmosphere above it, each with mass, temperature, humidity and horizontal velocity. Use pressure gradients, drag and momentum. Lift warm moist air, allow droplets and residual vapor to move aloft, then rain or snow after cooling. Allow some precipitation to evaporate on the way down. Make subsiding air warm and dry. No imposed compass winds and no planetary rotation unless the setting supplies it.
3. **Test the same small world on CPU and GPU.** Begin with a single heated ocean, then two wells with movable shorelines and a ridge. Compare the complete update including transfers at 128², 256² and 512². Measure cold startup, steady throughput and peak memory. Proposed adoption gate — at least 3× faster end to end at 256² with the same equations and comparable results. Keep CPU-only execution if performance or compatibility disappoints.

**Pass conditions.** No negative water stores. Water and energy close after radiation and all external sources and sinks are counted. A wet surface continues evaporating through boiling until it dries. A tagged plume can reach a cool inland catchment. Windward rain, descending dry air and high-level crossing respond to ridge height. Check both moist and dry inter-well cases after rotating the terrain and doubling resolution. Compare regional totals and distributions as well as individual cells.

### Second release · Coastal climates and living landscapes

- **Ocean.** Advance a wind-stressed mixed layer with inertia, pressure from the water surface, coastal boundaries, bottom drag and a compensating deeper flow. Let currents turn, mix and upwell. Add density and salinity when long-lived stratification matters. Verify transport through straits, around islands and under partial ice. [NOAA describes the main current drivers](https://oceanservice.noaa.gov/facts/current.html).
- **Clouds and radiation.** Account for cloud shading, ice reflectivity, humidity-dependent greenhouse effects and terrain blocking low suns. Reconcile the existing radial heat redistribution with the new circulation budget. Explicitly reserve any engineered caldera heat. A well’s incident energy should be counted once.
- **Biomes.** Compute plant-usable light, frost-free time, heat injury, growing-season soil supply relative to demand, dry-spell duration, drainage and persistent inundation. Record the limiting factor in the inspector. Distinguish hot sterile ground, cold desert, steppe, seasonal forest, wet temperate forest, tropical rainforest and wetlands. Use actual elapsed days across multiple local cycles. Keep potential vegetation stable through the displayed seasons and let established vegetation lag climate during long simulations. Use [FAO water stress](https://www.fao.org/4/x0490e/x0490e0e.htm) and [Köppen–Geiger maps](https://pmc.ncbi.nlm.nih.gov/articles/PMC6207062/) to check Earthlike test cases.
- **Atmosphere and deep time.** Account for pressure changes, volatile freeze-out and return, well emissions, weathering and storage in oceans or rock. A temperature warning alone cannot tell us how much atmosphere remains. Require a credible water and atmospheric inventory before calling a billion-year run sustainable.

### Third release · Find an era, then replay it

Build a useful **Find an era** preview alongside the climate work. It can search the existing timeline cheaply. Label those results as reconstructed snapshots. For a continuous run, replace the [six-generation terrain reconstruction](https://github.com/trilobyte13/Sunwell-Atlas/blob/baaa66e/index.html#L1217-L1240) and [single river projection](https://github.com/trilobyte13/Sunwell-Atlas/blob/baaa66e/index.html#L2292-L2313) with persistent state.

1. **Define success.** Offer hard constraints and optional preferences. A starting example might seek 20–45% exposed land, two viable settlement regions, one navigable strait, a wet forest, and an abandoned shoreline. Require persistence for a chosen duration. Thresholds are editable campaign decisions.
2. **Advance by events.** Step to births, stellar phase changes, major shoreline shifts or terrain-change limits. Track bedrock, plume support, crustal cooling, sediment, water and ice. Separate direct stellar ablation from mantle uplift. Route erosion into downstream deposits and sea basins. Recompute sea level from water volume or explicitly model exchange with an external ocean.
3. **Use different clocks.** Run short, representative weather windows across local stellar phases. Apply their runoff and erosion rates over limited geological steps. Shorten the step near flooding, rapid brightening or a drainage change. Recheck coarse estimates against shorter runs. One 360-day season cannot represent a well with a 2,922-day cycle.
4. **Screen, verify and save.** Screen cheaply using star events, relief, flood extent and coarse heat. Run full climate only for promising eras and occasional rejected samples to estimate misses. Save ranked candidates with seed, year, settings, model version and the preceding state. Replay finalists at higher resolution from an earlier checkpoint. Confirm that the desired configuration lasts. A persistent search must retain the intervening geology even when it skips detailed weather.
5. **Give the user control.** Stop on first sustained match, elapsed compute budget or maximum year. Show progress, pause, resume and keep the best near misses. In the absence of an exact match, explain which criteria conflicted.

## 4 · A smaller interface

The current atlas has 12 top-level map tabs and 15 Water views. I would give it five main maps, one setup screen and one time control.

| Main map | First view | Secondary views and overlays |
|---|---|---|
| Terrain | Relief and coasts | Geology, uplift, sediment, water depth, old shorelines |
| Climate | Temperature in °F | Light relative to Earth, day length, extremes, growing season, cold traps |
| Water | Annual precipitation and rivers | Soil moisture, ice, ocean currents, surface and upper winds, rising air |
| Biomes | Potential or established vegetation | Why this biome, limiting season, habitable regions |
| History | Changes since a saved date | Drowned land, former settlements, migration windows |

**Always available** — Well markers, grid, route overlay, inspect point, date, search, undo and export. Put local day, year, stellar phase, temperature range, rain, snow, soil moisture and the chief growth constraint in the point inspector. Show crest crossings and sailing seasons when inspecting routes.

**World setup** — Seed, number of hexes, spacing, ocean depth, birth rate, origin and search criteria. Keep the Sun-size scale, stellar population, lifespan compression, local clock overrides, geology and quality settings under Advanced. Preserve the local year longer than the local day.

**Retire from normal use** — Compass winds, manual drift and speed limits, independent heat switches, shared two-group clocks, fixed-template star controls, standalone Wells and Influence tabs, duplicate temperature maps and the one-step river experiment once continuous erosion is working. Keep fixed forcings in regression tests. Move heat flux, moisture budgets, reversal diagnostics and numerical coefficients into a diagnostic panel. Preserve old saves through a versioned compatibility loader and keep the original file intact when upgrading.

**First milestone** — A two-well coastal test world that accounts for boiling, transports moisture aloft, rains on a ridge and reports why each side supports its vegetation. Benchmark it on the GTX 1080 before committing to a general GPU rewrite.

## Reproducing the assessment

Run the [audit script](sunwell-audit.cjs) with Node and the trusted v8 HTML file. The modes are `climate`, `profile`, `origin`, `eligibility`, `ridge` and `pair`. Each mode prints records to the terminal. The profile wraps functions in memory and leaves the files untouched. The separate Edge hardware probe is recorded in the measurements.

```powershell
node docs/v8/sunwell-audit.cjs index.html climate
```

The six seed checks are a targeted sensitivity study. Two additional living-plain seeds, 8 and 1757, placed all land in the scorched class at the standard 360-mile spacing on a 128² grid. Both contained evolved, very luminous suns. Include stellar phase, spacing and available water in the search score. Keep extreme worlds possible.
