# Sunwell Atlas • Project handoff

**Resume here.** Open [Clouds above the well](../studies/column.html) and read [the column findings](column.md). The current question is whether a luminous well can be buried for months while an inhabited coast experiences both tolerable temperatures and visible darkness. Compare the F winter harbor and G coast. Begin at 0.30%, 0.35% and 0.40% of the isotropic scattering response and compare the finer run. These are sensitivity settings. The true response has not been determined. The main Atlas, the [earlier climate study](../studies/climate.html) and the [first atmospheric controls](plume.md) are unchanged.

## Latest investigation · atmospheric column

The [recorded results](column-audit.json) cover 12 trials at each of two sites. [Source sampler](../src/landscape/column/source.mjs) → [rising air](../src/landscape/column/air.mjs) → [cloud optics](../src/landscape/column/light.mjs) → [regional replay](../src/landscape/column/study.mjs). The calculation keeps finite heat storage, net thermal radiation, return flow, outward transport, water from incoming air and a separate entrained mineral fraction. It preserves the prior clear-air durations. It compares no cloud, attenuation only and variable escape of redirected light from the cloud. The report recomputes uninterrupted spans from the original light samples for each slider position.

- The F harbor now gives 42–91°F on land and open water. The G coast gives 7–65°F and 1.06 m peak ice. The prior forced 50 K outflow and constant 10% basin heat assignments are controls. The column instead solves for a warmer inlet under prescribed circulation. The coastal climate has no feedback into the column's imposed moisture supply.
- At the F site the local disk still disappears for about 146 days. The clear model gives 0.096 lux at midwinter. Attenuation alone gives 0.028 lux. Only about 0.35% of the full calculated scattered contribution brings midwinter up to 0.1 lux. At 0.35% the longest night changes from 75 to 146 days when resolution doubles. At 0.30% both runs keep about 146 days. At 0.40% both lose them all. G reaches its midwinter threshold around 0.56%. The slider measures the fraction of the isotropic response that reaches the coast. It is independent of the fraction of basin heat absorbed.
- The first condensation level is near 15–15.5 km in a column forced to 16 km. This is the biggest physical caveat. A lower top could eliminate the water cloud. The mixed air is cold enough for ice. The study approximates condensate as liquid equivalent and uses a single optical screen. It lacks a finite water inventory, buoyancy-limited rise, mixed-phase particle physics, cloud radiative feedback and multiple scattering. Do not report the full isotropic response as a predicted sky brightness.
- Regenerate the data with `node scripts/column.mjs` followed by `node scripts/column-report.mjs` to refresh the offline page. Editing the report template alone requires only the second command. Check with `node --test tests/column.test.mjs tests/plume.test.mjs tests/climate.test.mjs` and `node scripts/test-column-browser.cjs`. The 22 targeted tests passed. The older 139-test baseline predates this extension. Keep new modules, archive, report, documentation and tests together when saving the working tree.

## Preserve the work

The working repository is `C:\Users\trilo\Claude\Sunwell-Atlas`. This is the authoritative copy. At handoff the branch is `main`, six commits ahead of the local origin tracking ref. The last local commit is `8ae25f6`, repeated eruptions, flexure, erosion and emergence. **Substantial later work is still uncommitted**, including studies, source, tests and reports. A clean checkout of HEAD alone will miss it. Preserve the working tree and check `git status -sb` before touching it. No new push was requested for these investigations. Earlier roadmap and audit files in Worldbuilding are historical.

The site works from disk. Begin with [README](../README.md), [Atlas](../index.html), [geological history](../origins.html#history) and the [historical studies](../studies/index.html). The later standalone experiments below test alternatives before adoption. They do not all run inside the main map. Keep this distinction clear when describing the current simulator.

## Setting and design intent

- Pathfinder 1e high fantasy inside a far-future simulation. Baseline humans, other life and AI inhabitants generally have no knowledge of the substrate. Keep internal physics consistent once the great exceptions are granted. No specific PF1e cosmology or rules changes were locked down by these experiments.
- A vast, flat plane of unknown extent with oceans, distant hinterlands, successive habitable corridors and ruins left behind as conditions change. Preserve the possibility of regions with prolonged sunlight or darkness. Treat travel between stellar regions as an analogue of interstellar travel.
- Earlier concepts combined the Thaw Road, hollow lakes and hexagonal districts. **Retire fixed hexes for stellar births.** A deep, long-lived nebula lifts the crust somewhat and hosts stochastic groups of births across generations. Stellar activity should do most of the lasting continental work. The class mix may evolve with the nebula. Birth can occur under water or rock. Land emerging is a consequence, never a prerequisite.
- Stars are engineered luminous objects, isotropic and intrinsically bright even as they descend. Their spectral classes, sizes and aging draw on real stars with compressed scales. Mature G reference is 10 miles in diameter and 5,800 K. M stars change slowly with late brightening. Larger stars can expand greatly. Keep expansion configurable. A spent core stops oscillating and sinks. Recycling, losses, a cosmic clock, submerged brown dwarfs and the physical oscillator are open ideas.
- Local days range from 8 to 256 hours. Seasonal cycles range from 1 to 2,922 Earth days and must exceed their own day. Stars can have independent phases. Seasonal burial can last days, weeks or months even though daily motion continues. Temperatures for readers are in °F and distances to stars in miles. Keep SI for the solver.
- Aim for hundreds of stars separated on the order of hundreds to thousands of miles, subject to the heat budget. Start from an ice-covered liquid ocean. The intended atmosphere has a nitrogen and oxygen background, with CO₂ initially frozen. Some older experiments use a CO₂-only calculation. Do not treat that as the final inventory. No magical retaining wall or automatic heat recovery is assumed.
- Favor measured plausibility, fast iteration, maintainable small modules, deterministic experiments and tests. Prefer sun-driven circulation and seasonally averaged biomes. GPU acceleration is valuable for large repeated grids. Retain CPU references. Adaptive resolution and full 3D fluid simulation were deferred pending better base geology and climate.

## What was built and where

| Area | State and continuation point |
|---|---|
| Atlas and origins | The older Atlas covers stellar distributions, illumination, temperatures, terrain and biomes. [Origins](origins.md) grew into an ice-ocean history experiment with replay, two atmospheric layers, moisture and precipitation, drainage, ocean heat transport, erosion and WebGPU paths. The dry West-coast case near year 160,000 motivated precipitation fixes. Inspect [source](../src/origins) for the implementation in each path. |
| Stars and continents | [Plan](stellar-geology-plan.md), [stellar results](stellar-results.md) and [third generation](third-generation.md) cover overlapping histories, changing stars, cratonic roots, coastal shape, surface heating, loading and resolution. Examine whether buoyant land survives cooling. A chain of plumes does not by itself prove a spreading ridge or plate subduction. |
| Landscape and rifting | [Landscape](landscape.md) compares spreading, sediment movement, fractures and surface melting. [Rifting](rift.md) tests spacing, displacement between generations, lower crustal flow and faulting. Treat Earth analogies as hypotheses. Check for circular islands, overly fast erosion and sensitivity to grid spacing before adoption. |
| Heat and ascent | [Thermal](thermal.md) separates conduction from transported heat, cold and warm mantle cases. [Conduit](conduit.md) follows all four classes through aging and expansion. A high source temperature alone cannot make conduction rapid over many miles. Long-distance activity requires a heat transport mechanism or a warm interior. |
| Molten basins | [Magma](magma.md) explores pressure, supply, vaporization, lava export and collapse. [Descent](descent.md) follows the finite luminous disk, opening, liquid closure, optical scattering and light at a distance. The scorched region may be sacrificed. The coast and the long-term material balance are the constraints. |
| Long seasons | [Season](season.md) tracks daily and seasonal motion, radial magma exchange, delayed upwelling, stored heat, spill, vapor and up to two neighbors. The reference 80-day burial at 500 miles stays above 0.1 lux. At 1,000 miles a lone G well gives almost 80 dark days, offset M winter about 59.5, opposite M winter zero. A 256-hour day and 2,922-day year gave about 640 hidden days. |
| Surface climate | [Climate](climate.md) adds area-conserving radial atmospheric heat transport, a land and air column, ocean sensible heat, latent heat and ice. It uses a **single** mature well with a repeated forcing year, independent of the world generator. [39 runs](climate-audit.json) compare class, mixing, capture, greenhouse retention, optical depth, duration and resolution. |

## Numerical anchors and caveats

Each duration below is the longest continuous interval at or below 0.1 lux within the longest burial, with the entire disk hidden. The annual low often occurs weeks after first light. Land temperatures are regional estimates.

| Reference site | Night | Low during night | Yearly range | Peak ice |
|---|---:|---:|---:|---:|
| G, 900 mi, 360 d, inland | 80 d | −40°F | −45 to 116°F | — |
| G, same, 70% sea and 50 m mixed layer | 80 d | 2°F | −6 to 60°F | 1.59 m |
| F, 1,061 mi, 360 d, 50 m | 74 d | 45°F | 37 to 91°F | 0 |
| F, 1,061 mi, 720 d, 50 m | 146 d | 20°F | 3 to 104°F | 1.00 m |
| F winter harbor, 720 d, 150 m | 146 d | 46°F | 37 to 89°F | 0 |

Winter harbor uses a 24 h day, 150% swing, 245 km basin radius, 70% sea, 12 prior climate cycles, air diffusivity 0.1 km²/s, effective IR emissivity 0.61 and basal flux 0.5 W/m². The climate assigns 10% of lake and plume **radiation** to outside air with a 150 km exponential length. This is a sensitivity parameter. Visible optical depth 0.1 is separate. No conversion of lux into heat is valid here. Doubling resolution and doubling prior cycles independently preserved open water. Turning off basin capture produced a 7°F annual low and 0.13 m of ice. The result is conditional.

The site screen defaults to at least 30 dark days, annual temperatures between 0 and 104°F, no boiling, less than 1 K annual land and water drift and less than 10 cm net ice change. This tests preferences and numerical drift. It cannot establish a viable settlement. The climate omits terrain, neighboring light, storms, precipitation, horizontal ocean currents, atmospheric chemistry and feedback from vapor. The earlier weather engine includes some of these separately. Very cold estimates can invalidate the assumed atmosphere. Long-term melt resupply, vapor return and the ultimate source and sink of energy still need closure.

## Reproduction and model entry points

Use Node 22 and the project's locked npm dependencies. In the repository root, install with `npm ci` only if dependencies are missing. Generated pages are bundled from source. Edit the modules and page templates, then rebuild.

```sh
npm run build:landscape
npm run check
npm test
node scripts/test-season-browser.cjs
node scripts/test-climate-browser.cjs
node scripts/climate.mjs '{"type":"F","yearDays":720,"depth":150}'
```

The CLI takes one JSON argument. PowerShell 7 or a POSIX shell preserves the quoting shown. Use `node scripts/climate.mjs --audit` or `node scripts/season.mjs --audit` only to regenerate the corresponding checked comparisons. The browser scripts use installed Edge through Playwright. The prior baseline passed build checks, 139 tests and both offline browser suites. The four new plume tests pass separately with `node --test tests/plume.test.mjs`. The expensive audits need not run on every edit.

The core path is [stellar clocks](../src/landscape/season/clocks.mjs) → [contacts](../src/landscape/season/events.mjs) → [well](../src/landscape/season/sun.mjs) and [basin](../src/landscape/season/basin.mjs) → [forcing](../src/landscape/climate/forcing.mjs) → [energy balance](../src/landscape/climate/balance.mjs) → [site analysis](../src/landscape/climate/study.mjs). Use [the climate tests](../tests/climate.test.mjs) as examples.

## Next work in priority order

1. Determine whether a wet cloud can reach the simulated heights. Replace prescribed ascent and unlimited moist inflow with buoyancy, entrainment, momentum, neutral-height stopping and finite moisture. Compare top heights of 10, 12, 14, 16 and 18 km. Report water demand, evaporation cost, liquid and ice, and the mineral-only control.
2. Constrain directional light. Resolve a finite cloud's illuminated underside, sides, gaps and optical depth with multiple scattering. Include obscuration of the hot plume. Measure how much light escapes at small elevation angles, then compare with the sensitive thresholds in the recorded runs. Preserve separate heat and photon accounts.
3. Couple air and water mass to weather, precipitation, terrain and neighboring wells. Test wind convergence and seasonal darkness under independent clocks. Check erosion, land persistence, vapor return and seasonally averaged biomes before adoption in the main map.
