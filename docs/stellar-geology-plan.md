# Sunwell Atlas · Stellar generations and the growth of continents

Implementation proposal for [Origins](origins.md) at revision `8ae25f6`. The numbers below are starting experiments. The existing Atlas and Origins remain available as controls.

**Phase 1 is available.** Open the [offline two-feeder study](../studies/stellar-geology.html) or read the [methods, results and limitations](stellar-results.md). The study runs in its own worker so it can be evaluated before changing the main history mode. The first tests produced durable islands. They leave continental-scale connectivity and long-term root stability open.

**The passage experiment is available.** [A Sunwell through time](../studies/conduit.html) compares aging stars with constant mature controls. The [evaluation](conduit.md) tests opening, closure, light escape and the cost of lifting rock. It identifies pressure support and wall absorption as priorities before transferring heat or melt to the continental model.

## The decision to test

The [magma and vapor study](magma.md) explores an alternative where the star turns above a shallow basin. Its finite source distinguishes new rock from recycled rock. The next integration step needs a moving rim and a destination for condensed vapor before any of these fluxes can drive continental growth.

Let a nebula live long enough to host many generations. Give it a broad, gentle swell and a finite supply of material. Let each forming star draw material through a deep feeder, which drives local mantle melting and crustal growth. After the star sinks, the surrounding rock can keep changing for millions of years. **Can a sparse succession of stars leave a coherent continent after the last source of heat disappears?**

This gives the world three distinct histories. The nebula determines where stars are likely to form. The cumulative history of their feeders determines where durable land can grow. The living stars determine where people can live today. A coast can pass through all three stages of being a young volcanic island, a settled part of an old plateau and a frozen ruin far from the next light.

### What the geology permits

The fictional assumption is a deep process that can concentrate material, power a miniature emitter and drive mantle upwelling. Ordinary surface heating reaches too little rock. At a [typical thermal diffusivity of 10⁻⁶ m²/s](https://geo.libretexts.org/Courses/University_of_California_Davis/GEL_56%3A_Introduction_to_Geophysics_%28Billen%29/02%3A_Diffusion_and_Darcy%27s_Law/2.02%3A_Geological_Applications_of_the_Diffusion_Equation), the [characteristic diffusion length √(κt)](https://ocw.mit.edu/courses/12-201-essentials-of-geophysics-fall-2004/ch5.pdf#page=7) is roughly **1.8 km in 100,000 years** and **5.6 km in a million years**. The feeder provides the missing connection to depth.

| Process | What the model should do | What could go wrong |
| --- | --- | --- |
| Temporary relief | Warm mantle expands. Lava builds shields. The load bends the crust. Let thermal support decay when supply ends. | A high island can disappear even with erosion disabled. |
| Continental crust | Melting supplies basalt. Where burial, hydration and heat permit, partially remelt basalt to extract lighter, silica-rich crust. Keep the dense residue until it sinks or remains trapped. | Trapped residue and volcanic loads can outweigh the added buoyancy. [Early continent models](https://blogs.egu.eu/divisions/gd/2019/05/08/the-geodynamic-processes-behind-the-generation-of-the-earliest-continents/) illustrate this trade-off. |
| Stable mantle root | Melt extraction can leave relatively buoyant, dry, depleted mantle. Track how much is retained at depth and whether it cools and stiffens. | Depleted material may stay too thin or hot. Earth has several [proposed root-building mechanisms](https://www.frontiersin.org/journals/earth-science/articles/10.3389/feart.2022.966397/full). |
| Later generations | Nearby feeders may join older blocks along their margins. Renewed heating, hydration and strain can weaken an existing root. | [Cratons can be reworked or destroyed](https://agupubs.onlinelibrary.wiley.com/doi/full/10.1029/2019RG000689). Repeated bursts at the same center may be counterproductive. |

Report elevation, composition, root thickness, strength and time since disruption separately. Call a region a **candidate craton** only if its root remains thick, cool and strong through a long quiet interval and a subsequent disturbance. A layered simulation can test those conditions but cannot establish full three-dimensional mechanical stability.

## One reference nebula

**Duration and population.** Start with 100 million years (Myr) of births. Compare 30 and 300 Myr, then follow the last generation through extinction and cooling. Keep the compressed Atlas lifetime anchors of 1,000,000, 300,000, 100,000 and 45,000 years for M, K, G and F stars. Reuse the [Atlas mass and temperature sequence](../README.md#stars-and-formation) with a 10-mile, 5,772 K solar reference. Sample correlated traits within each class. Preserve individual aging curves independently of changes to the birth population.

**A useful scale check.** With the Atlas birth shares normalized and the four anchor lifetimes, mean life is about 0.876 Myr. A steady birth rate of 3.43 per Myr gives about three simultaneous suns on average, yet roughly 343 births over 100 Myr. Across a 3,000 × 2,000 mile region, the current 150-mile geological footprints would sum to about 4 times the regional area over that history, versus 3.5% at any one time. These sums count overlaps, ignore edge losses and say nothing about the width of an actual root. Measure the true overlap and cooling intervals. This is why a sparsely lit world might still build connected continents.

**Where and when.** Use a smooth, irregular density field in continuous world coordinates. Start with a mixture of broad elliptical patches. A seeded event generator draws birth times from a configurable rate per nebula, with optional bursts. Sample positions inside those patches. Include near neighbors and occasional returns near old scars. Let spacing emerge from area, clustering and birth rate. Report nearest-neighbor distances for simultaneous stars against the desired hundreds to thousands of miles. Water depth, coastlines, chart size and resolution never select births. A Sunwell is the scar of an emergence.

**Changing birth mix.** Begin with an unchanging reference distribution. In the evolving variant, weight the same mass distribution by the remaining supply of concentrated material. Test an early excess of F/G births and a late bias toward K/M while allowing overlap throughout. Debit a finite budget for each accepted mass, stop when exhausted and keep M stars common overall. Report births and surviving stars separately by epoch. Compare fixed and evolving populations at equal starting supply. The trend is a setting hypothesis. Defer buried brown dwarfs, remnant recycling and the cosmic clock.

**Fate and energy.** A star forms below the crust, ascends, emerges even underwater, oscillates above the surface for most of its life, fades, stops oscillating and sinks. Leave a finite thermal remnant and a persistent scar. Use isotropic power `L = π D² σ T_eff⁴` in SI units, including aging. Height and occlusion change delivered light. Integrate emitted energy separately from the feeder's heat and material supply. Track energy spent on melting, heat retained, losses and exports. Cap melt by both available rock and available energy. Test whether deep supply follows assembled mass or sustained activity. Their predictions differ most for short-lived bright stars and long-lived dim ones.

## Configurable giant expansion

Use **peak first-giant diameter divided by mature diameter** as the user-facing setting. For a solar analogue the initial experimental value is 20×. Offer 10×, 20×, 30×, 100× and the full 256× reference, with intermediate values. Preserve a separate scale for the mature solar diameter. A 20× setting means a 200-mile first giant at our 10-mile calibration.

- **Phase 1.** [The solar comparison](../studies/stellar-geology.html#giants) uses the reference radius and temperature samples through the late giant stage in [Schröder & Smith, Table 1](https://arxiv.org/pdf/0801.4031#page=3). Keep the main sequence intact. For radius ratios r above 1.37, set the new ratio to `1.37 × (r / 1.37)^p`, where `p = ln(peak / 1.37) / ln(256 / 1.37)`. This keeps the contraction and second expansion. Recompute luminosity from effective area and temperature. Show delivered flux separately. Thermal energy for the feeder is unchanged.
- **Phase 2.** Store the expansion choice in scenario configuration and replay keys. Interpolate continuous mass-dependent tracks. Start with compact blueward evolution below roughly 0.25 solar masses, limited giant expansion across the transition to about 0.5 and fuller giant tracks above it. Treat both boundaries as uncertain, following [Laughlin, Bodenheimer & Adams](https://doi.org/10.1086/304125). Preserve stars that never ignite helium. Use a star's own terminal main-sequence radius and full giant peak to scale the compression. The same setting must leave every full reference track intact at 256×. For stars without giant phases, ignore it. Keep deaths, shrinking remnants and sinking cores separate from the photospheric size.
- **Phase 3.** Integrate the energy in short giant episodes and split steps at peaks, contraction and envelope loss. Check that changing the sampling interval cannot erase an entire peak. Track any change in emitted lifetime energy explicitly. The initial comparison holds stage temperatures and lifetime coordinates fixed. Defer a fixed total fuel alternative.
- **Phase 5.** Test rising minimum heights, declining oscillation amplitude, persistent daylight, partial recovery and a second giant interval. The expanded envelope stays above the surface. Only the compact core has to pass through the old well. Track nearby stars, atmospheric losses, meltwater and the duration of heat exposure. Compare equal histories at each expansion setting before choosing a campaign default.

## Build order

Each stage should produce something we can inspect or rerun independently. Keep the legacy Atlas, the two-well weather study and the existing history preset intact. Add a separate experimental scenario through the existing offline worker and build. Promote it only after the comparisons below.

### 1. Establish controls and a small, falsifiable experiment

- Save reference metrics at seed 48, two wells 500 miles apart, for 160, 255, 350 and 500 thousand years and 2 Myr. Compare erosion enabled and disabled. At each former coastline, show loss due to cooling, flexure, erosion, deposition and sea-level change. Use paired runs to expose interactions.
- Build a small CPU reference with a few vertical layers per map cell. Begin with a cross-section through two prescribed feeders. Use the same column equations on a small two-dimensional map. Keep climate forcing prescribed initially. This lets us change a geological assumption and see its consequences quickly.
- Run the following cases on identical initial rock, sea volume and broad nebular uplift. Match incoming stellar material and energy between B and C. Account for unused heat and material in the control. Use a passive tracer for where retained crust originated.

| Case | Change | Question |
| --- | --- | --- |
| A | Nebula alone | How much temporary and lasting support comes from the background? |
| B | Add star-driven heating, basalt, loading and cooling | How far can volcanic construction alone get us? |
| C | Enable differentiation, dense residue removal and mantle depletion | How much extra support survives cooling? |
| D | Repeat C with the second feeder at the center, one feeder radius away, then several radii away | Is there a range where old blocks connect and remain strong? |

**Check the required rock volume first.** The [current basement](../src/origins/geology.mjs) averages about 3.9 km below sea level. For a broad submerged column in local isostatic balance with fixed sea level, an added thickness H raises the bed by roughly `H × (ρ_mantle − ρ_added) / (ρ_mantle − ρ_water)`. Using 3,300 and 1,000 kg/m³ for mantle and water, reaching sea level takes about **20 km of additional basalt** at 2,850 kg/m³ or **15 km of additional light crust** at an illustrative 2,700 kg/m³. This idealized check omits root buoyancy, flexure, sediment and sea-level feedback. Compare that requirement to the actual volume produced before tuning any uplift.

**First decision.** Plot sections and maps at peak heat, final extinction, then 10, 100 and 300 Myr later. Continue if appreciable thermal support remains. Also compute an immediate cold diagnostic by removing thermal anomalies on a copy and equilibrating the loads. Keep that diagnostic distinct from the time-evolved result. Measure retained light crust by mass, cold buoyant support integrated over area, largest connected stable block, exposed land and ocean depth. Use a common initial datum and track sea-level movement. Define cold support as the bed-height difference from the unmodified cold basement at the same location after load compensation.

Compare changes from the same initial state. The net stellar contribution is the difference between C and A. The incremental benefit of differentiation and root evolution is C minus B. Seek a majority of the net gain in cold support from stellar activity across seeds, alongside connected foundations that survive cooling. Report signed changes when net growth is negligible or negative. If the result is only islands, examine the volume of rock processed, how much dense residue escaped and whether depleted mantle accumulated at depth. Test lateral thickening in a local cross-section before adding regional plate dynamics. Avoid raising the whole nebula to force success.

### 2. Replace fixed sites with a reproducible history

- Add a versioned scenario, stellar tracks and a catalog generator alongside [generations.mjs](../src/origins/generations.mjs). Store nebula ID, seed, physical extent, supply, enrichment history and birth rate. Give every star its own ID, parent, coordinates, formation, emergence, death and sinking dates, track parameters, feeder budget and two oscillation periods.
- Key random draws by seed, nebula, candidate ID and trait. Freeze the accepted catalog for paired comparisons. Sort simultaneous transitions by time, event type and stable ID. A zero birth rate lets current stars finish. Extending the requested end date must preserve the earlier history.
- Use a fixed physical basin and a surrounding margin. Keep the numerical grid independent of the population. Replace the per-site hex reservoir in the new path with area-based gas inventory. Benchmark larger margins to detect artificial edge effects. Keep the archived scars separate from the list of active sources and cooling rock.

**Pass when** replay, rewind, zoom, resolution changes and changing the initial ocean depth preserve the same events. Check burst timing, mass consumption, class shares by epoch and the fraction of time with no live stars. Handle submerged births and an empty catalog.

### 3. Run overlapping generations on a regional grid

[History](../src/origins/history.mjs) currently concatenates the cell lists of fixed sites. [Landforms](../src/origins/landforms.mjs) assumes 150-mile footprints with at least 300 miles between centers. Overlap could count the same land twice and apply physical updates multiple times.

1. Bin nearby feeders by map tile. Sum their heat and requested material fluxes into each column in a stable order. Integrate small footprints over cell area and normalize in physical units. Keep a separate radiation calculation for distant stars.
2. Advance each column once per interval. Limit combined extraction by available stocks. Transfer mass among fertile mantle, depleted residue, basalt, light crust, dense residue and sediment. Record deep inflows and returns explicitly. Derive thickness from mass and density. Include cooling, loss of weakened roots and compaction where relevant.
3. Compute buoyancy and flexure consistently from column density and changes in load, including erosion and sediment. Count compensation once. Solve the water level, move sediment conservatively, then update loads and water level again. Keep cooling, drainage and downstream deposition active beyond the last lit footprint.
4. Split at physical events and integrate rapidly changing parts of each stellar track. Use bounded steps for active rock and erosion, analytic cooling for quiet periods where valid. The existing 5,000-year interval gives only nine steps across a reference F lifetime. Compare with halved steps. Keep snapshot requests independent of the integration schedule.

**Pass when** reversing the star list, splitting one prescribed forcing into two coincident halves, crossing a tile boundary or changing output frequency leaves the solution within tolerance. Compare 192, 384 and 768 cells across the same basin. Report cells across the narrowest feeder. Suppress claims about unresolved shorelines and vents.

### 4. Accelerate the measured bottlenecks

Instrument from stage 1. Move the first expensive, stable calculation to WebGPU as soon as its CPU reference passes. The [recorded regional weather benchmarks](origins.md#development) show 2.4–5.9× worker speedups on one device. Long geological history currently runs on the CPU. Measure that workload independently.

| Start on CPU | First WebGPU candidates | Move only after profiling |
| --- | --- | --- |
| Events, random draws, budgets, sparse tile lists, checkpoint selection | Source accumulation, local melting and cooling, density, flexure stencils and reductions for sea level | River routing, depression filling, sparse erosion and small updates |
| Float64 reference, global audit and test comparisons | Conservative neighbor fluxes, radiation averages and existing air and ocean transport | Any step requiring frequent transfers or sorting |

Reuse [device.mjs](../src/origins/device.mjs) and the worker. Store fields as typed arrays with one array per quantity. Batch multiple steps on the device, use separate read and write buffers for neighbor updates and read back only summaries or requested snapshots. Include inactive tiles with residual heat or incoming sediment. Keep whole-basin water and load accounting. Start with uniform resolution.

Use integer event times and CPU double precision for cumulative budgets. Test small changes to large GPU fields over long runs for rounding drift. Rebase anomalies or accumulate residuals if needed. On [device loss](https://developer.mozilla.org/en-US/docs/Web/API/GPUDevice/lost), discard uncommitted work, resume from the last validated checkpoint on CPU and disclose the fallback. Include a test for interruption halfway through a batch. Select acceleration by [measured total time](https://webgpufundamentals.org/webgpu/lessons/webgpu-timing.html) including upload, synchronization and readback. Keep the CPU path for small or unsupported runs.

### 5. Bring back climate, biomes and the campaign map

- Start under ice with a liquid ocean below, nitrogen and oxygen in the air and most CO₂ frozen. Treat total pressure and CO₂ partial pressure separately in phase changes, heat storage and transport. Check the dark energy budget before tuning ice or rain. The current 0.5 W/m² basal flux alone has a bare radiating temperature of about 55 K. If the scenario requires a warmer floor, quantify the necessary background radiation or atmospheric insulation and account for its energy.
- Give each star a daily cycle of 8–256 hours and a seasonal cycle of 1–2,922 Earth days, strictly longer than its day. Sample joint phases of nearby stars and use actual time windows where beats matter. Check duration of darkness and continuous light, rim obstruction and illumination relative to Earth. Keep temperature displays in °F.
- Estimate runoff, ice and weathering over geological intervals with a calibrated approximation. Validate against detailed weather at selected epochs. Include terrain, upper and lower winds, moisture convergence, rain shadows and ocean heat transport. Test the West coast at 160,000 years, a boiling sea beside cool land and two competing suns. Track how much evaporated water returns to land, sea, ice or storage.
- Classify potential biomes from multi-season temperature, moisture balance, extremes and growing season. Record time since thaw or flooding separately. A newly exposed coast can support forest climatically long before trees arrive.
- Show the first comparison maps early. For regular play keep seed, extent, rate, date, playback and detail visible. Offer elevation, cold support, root strength, scar age, illumination and biome maps. Let the inspector explain what changed at a point. Offer a bounded search for epochs meeting chosen land, climate or connectivity criteria, with progress, cancellation and reproducible bookmarks. Search samples the history without changing it.

## Engineering and verification

**Module boundaries.** Keep the current ES modules, offline build and worker. Put the new path under `src/origins/evolution/`. Separate catalog generation, stellar tracks, column physics, spatial updates, time integration and diagnostics. Let [model.mjs](../src/origins/model.mjs) validate the scenario and [worker.mjs](../src/origins/worker.mjs) own scheduling and device resources. Pass explicit state and forcing to numerical routines. Keep DOM, GPU handles and randomness out of the column equations. Add matching CPU and WGSL fixtures for every accelerated operation.

**Fast iteration.** Version the scenario, parameter table, catalog and checkpoint layout. Name units and bounds at the boundary. Preserve the input seed, model version and parameter values with each run. Cache the catalog independently of terrain and cache weather independently of display options. Keep a memory-bounded set of checkpoints with a cursor into the event list. Replay from the nearest compatible one. Cancel obsolete requests at batch boundaries and reject stale results. Validate that cold starts and resumed runs agree. Preserve old saves under their original model.

| Workload | What to record |
| --- | --- |
| Every edit | Single-column, overlapping pair, empty and exhausted nebula, erosion-off and mass-balance tests. Aim for a focused suite under 5 seconds locally. |
| Short preview | 192 cells wide, 2 Myr, 1–7 simultaneous stars. Target under 1 second for a warm preview on the reference machine. Measure before committing to a budget. |
| Scientific comparison | 30, 100 and 300 Myr plus cooling. Use matched seeds, doubled resolution and halved time steps. Report variation across seeds separately from numerical error. |
| Performance and scale | Time 2, 20, 100 and 400 concurrent sources, separately from hundreds of archived scars. Test fixed area and fixed source density separately. Record hardware, cold start, warm median and p95, first visible map, rewind, peak memory, transfers and simulated Myr per second. |

Start from the existing CPU history limits of 10⁻⁹ relative water error and 10⁻⁶ relative sediment error with a small absolute floor. Audit rock, heat and gas transfers separately. Compare continuous fields and totals before thresholded maps. Flag changes above 5% in retained crust, connected area or sediment export under refinement for investigation, with absolute errors near zero. Require GPU drift to be small compared with discretization error and enforce independent conservation bounds. These are proposed checks, subject to evidence from the reference runs.

Run `npm test`, `npm run build`, `npm run check` and `npm run test:atlas` for integrated releases. Exercise the offline page in forced CPU and automatic modes and run `node scripts/test-origins-browser.cjs --require-gpu` on supported hardware. Keep performance reports separate from portable correctness tests.

**Phase 1 follow-up.** [After the third sun](../studies/third-generation.html) now compares quiet, reheated and protected foundations with and without imposed lateral shortening. It adds a tracer, a north–south section, a transient stellar heating calculation and a separate 36-source shape survey. The [measurements and maps](third-generation.md) identify excessive relief and overly regular landforms. The survey uses prescribed cohorts. A supply-limited Phase 2 catalog remains separate.

**Landscape experiment.** [Land in motion](../studies/landscape.html) compares lower-crustal flow, routed sediment, movement of stellar melt and spatially changing fracture pathways. The [paired evaluation](landscape.md) shows improved upper elevations, excessively smooth interiors and unresolved sediment convergence. A separate five-source experiment tests how chains raise the ocean floor.

**Rifting experiment.** [Heat and rifting](../studies/rift.html) adds a finite reserve for axial rock, a moving sheet with a crustal age tracer, paired normal faults and an upper-crust export limit. It tests coexisting stars independently from old scars. The [audit](rift.md) covers thermal transport, living separations, valley width and convergence. All three studies use prescribed histories. The supply-limited population generator remains open.

**Thermal experiment.** [Beneath the Sunwell](../studies/thermal.html) couples emitter luminosity and phase durations to a radial and vertical enthalpy model. The [evaluation](thermal.md) compares background heat, phase changes, secular cooling, brief burial and repeated returns to the same shaft. Keep the rift experiment's fixed supply as a separate control. The new study limits the available energy explicitly but does not yet extract or transport rock into the crust.

**Next decision.** Resolve how magma, gas and ejecta export heat from the conduit. Couple the retained heat and available melt to the geological model with a single ledger. Test whether buoyancy stresses and spatially varying strength can localize faults without prescribing a continuous belt. Compare failed rifts and sustained opening and track separate age cohorts as they diverge. Match climate and geology in the same snapshots before setting a spacing rule.
