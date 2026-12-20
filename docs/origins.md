# Origins · Regional sunwell experiment

## Geological history

Open [the long simulation](../origins.html#history). Start with the default seed of 48, two wells and 500 miles of separation. Choose **West** under **Area**. Compare **First islands**, **350 kyr** and **500 kyr**. By the third date both wells are dark. The land chart follows the whole basin, even when the map is zoomed. In **Emergence**, purple identifies banks that supported exposed land at an earlier 5,000-year sample. The inspector records first emergence, latest submersion and uninterrupted exposure since the most recent emergence. All dates resolve to 5,000 years. The elevation map shows the bed beneath any ice. Land above sea level can still be glaciated or uninhabitable.

**Region and time.** The survey covers one to seven sites spaced 300–3,000 miles apart. Its margin extends at least 180 miles beyond each outer site. Quick, Standard and Fine use a single grid with maximum widths of 192, 384 and 768 cells. To bound the cost on small maps the target finest spacing is about 1.5 miles per cell. The header gives the actual scale. Zooming has no effect on the simulation. At maximum spacing with seven sites even the finest grid is too coarse to resolve small channels. A single well uses nominal spacing to define its surrounding atmospheric reservoir.

Every 5,000 years, the following processes advance together.

1. **Heating and eruption.** The seed sets a sequence of active intervals at each fixed location. The initial pair retains the West and East dates from the reference study. Subsequent intervals last 200,000–400,000 years with gaps of 150,000–350,000 years. Power stays independent of local elevation. The mantle relaxes toward the square root of power over 45,000 years. A separate melt supply responds over 18,000 years. Underwater eruptions are allowed. Four overlapping volcanic shields per episode build unevenly around a central opening. The seed changes their locations with each generation. Emplacement slows as crust accumulates and pressure head decreases at high elevations. Above 1.4 km, the fraction reaching the surface falls linearly to zero at 6.9 km. The remaining melt stays at depth. These rates and thresholds are scenario parameters.
2. **Loading, flexure and subsidence.** The total erupted volume sets a distributed downward load with a weak raised rim. The central and outer smoothing lengths are 32 and 67 miles. Deflection relaxes over 75,000 years. The integrated target uses the density contrast of 2,850 kg/m³ basalt and 3,300 kg/m³ mantle against 1,000 kg/m³ water. The approximation applies this submerged reference ratio across the entire shield. Erosion and sediment redistribution do not yet modify the load footprint. [USGS work on Hawaiian volcanoes](https://pubs.usgs.gov/publication/70222516) and [the uplifted rim](https://www.usgs.gov/news/volcano-watch-deep-earthquakes-and-lithospheric-flexure) motivates the mechanism. The simulation prescribes neither plate motion nor fault directions. This simplified response omits full elastic stresses, intrusions, recycled crust and mantle flow.
3. **Shorelines.** At each step the sea surface adjusts to preserve the initial volume of the buried ocean. The solver adds the area-integrated bed displacement, subtracts the part above water and iterates to convergence. It recalculates after erosion. The calculation assumes a connected sea and measures water as liquid equivalent.
4. **Erosion.** Land cells route a runoff proxy and sediment down the steepest of eight slopes, ordered from high to low. Channel incision increases with slope and the square root of contributing runoff. A fraction of the incoming load continues downstream. Sinks and marine outlets retain the remainder. Creep, steep-slope failure, a cold abrasion term and shore attack add to erosion. These use estimated local radiation, temperature and pressure, with liquid runoff and shore attack disabled below the modeled pressure threshold. The approach draws on [landscape evolution models](https://esurf.copernicus.org/articles/7/67/2019/index.html). The model has no resolved glaciers or tides. **Material eroded** includes repeated removal of previously deposited rock. **Net sediment** is deposition minus removal. Only the latter sums to zero over the basin.

**Atmospheric boundary.** Released CO₂ is averaged over one equal-area disk per hex, with annular sampling of the nominal emitter flux and the local dry-ice equilibrium. This estimate excludes heating by neighboring wells and mantle anomalies in the remote reservoir. It removes the dependence of mean pressure on the mapped rectangle. Atmospheric pressure remains an equilibrium approximation, without a long-term outgassing budget. When all sites go dark the modeled CO₂ refreezes. The two-day or seven-day weather option uses the actual terrain and all visible sources for its radiation field. It starts afresh each date. It does not supply historical rainfall or establish a biome.

**Low-pressure water.** Both studies now use the initial dry column as a conservative phase mask for a short weather run. At or below 611.66 Pa, the modeled [water triple-point pressure](https://webbook.nist.gov/cgi/cbook.cgi?ID=C7732185&Mask=4), exposed columns cannot initiate open-ocean currents. Surface ice can sublime. Precipitation is solid and snow on land can return to vapor. Local vapor loading still affects reported pressure. It cannot turn the initial mask into an evolving ocean within one run.

**Computation.** A CPU worker keeps one forward checkpoint and evaluates the geological steps only inside 150-mile footprints. Remote cells keep their initial submarine topography. Each site has a smooth taper over the outer 30 miles for mantle support and loading. The regular grid stays uniform. Short weather samples use the existing automatic CPU/WebGPU selection, and the original study retains GPU rock evolution. Rewinds, resolution changes and seed changes rebuild the history. Turning weather on or off leaves the terrain unchanged.

**Resolution check.** In the default basin at year 2,000,000, the same histories gave the following rounded results. The difference between Standard and Fine was about 1% of the Fine area and 18% of the Fine cumulative erosion. Interpret small drainage features and removal rates cautiously.

| Cells across | Exposed area (mi²) | Highest bed (m) | Cumulative removal (km³) |
| ---: | ---: | ---: | ---: |
| 192 | 14,626 | 5,582 | 35,836 |
| 384 | 14,405 | 5,674 | 38,800 |
| 576 | 14,265 | 5,729 | 32,871 |

[Generation schedules and pressure](../src/origins/generations.mjs), [landform equations](../src/origins/landforms.mjs), [the time integrator](../src/origins/history.mjs) and [history tests](../tests/history.test.mjs) are separate so that the erosion proxy can later receive long-term climate fields.

## Reference weather study

[Open the study](../origins.html) locally in a desktop browser. Choose **Twin suns → Upper wind** and increase **Eastern power**. The boundary bends around the western plume. Compare Surface wind and Rain & snow there, then visit **West cools → Crust**. Click a point or focus the map and use the arrow keys. Try the West shore near **62 W · 20 N** in **Twin suns → Rain & snow**. The inspector separates liquid rain from snow water equivalent. In **Ocean currents** it shows speed and the upper layer’s daily gain or loss of heat.

Set **Weather run** to 2, 7, 30 or 90 days. The two-day default keeps playback quick. The longer settings test whether an apparent wet or dry patch persists. On **Clouds** or **Rain & snow**, switch between **Last day** and **Daily average**. The average includes the initially dry day. The bars show each day’s precipitation at the selected point. Click a bar or use the slider to read it without changing the map. Day and night temperatures are the two half-day endpoints. Local pressure, winds and currents are end-of-run diagnostics.

For rivers, choose **Twin suns → Watersheds → West · 3×** and run seven weather days. Switch to **West cools → East · 3×** to compare a larger island. Soil colors indicate relative saturation. Channel widths encode the last day's mean discharge. Pond markers indicate water held in depressions. Click a cell or use the arrow keys to trace the active downstream route. The land water balance always covers both wells, even when zoomed.

**Play** advances the study by 5,000 years after each completed map. Pause holds the current frame, including an outstanding calculation. At the last year, Play starts a new run. The full atlas also has playback whenever Evolve is on. It uses the + button’s interval and stops at the end of the visible range. A single Undo returns to the year before playback.

## Regions and history

Choose **1–400 wells**, then jump to **Full light** at year 160,000 for a large, active survey. Try **First thaw** or **Late era** for a patchier distribution of heat. Gold centers indicate live sources. Choose a site in **Area**, or select a point and use **Nearest well**. The inspector gives the closest site's lifetime in thousands of years and its current power relative to a reference 1.5-mile, 3,000 K red emitter.

- A single central source follows the original western history. The default pair spans 336 × 210 miles at three miles per cell. West starts at year 5,000 and goes dark by 255,000. East starts at 65,000 and outlives the study. **Eastern power** changes only this pair. Birth is independent of water depth.
- In larger regions the sites lie on a staggered hexagonal lattice. The seed determines the crust, peak power (0.75–1.25 times the reference), birth dates and lifetimes. One plume begins at 5,000 years. Other births occur in 5,000-year increments through 130,000. A source lasts 190,000–430,000 years including a 15,000-year rise and 20,000-year fade. These are trial histories designed to overlap at 160,000 years. They omit stellar classes, recurrent births and independent clocks.
- Maps grow with spacing and well count. The rectangular simulation grid targets three miles per cell, up to 320 × 200 cells. At 400 wells spaced 110 miles apart the region spans about 2,715 × 1,697 miles at 8.48 miles per cell. Zoom only magnifies this grid. A narrow channel or island can disappear at coarse resolution. Atmospheric mass, mean sea level and freshwater totals apply to the whole closed region. Changing the count or spacing rebuilds the basin.

The study runs independently of the v8 worker and save format.

## Physical assumptions

### Rock

Hot rock can support a broad dome and contribute volcanic material. A triple junction would require three genuine plate boundaries to meet. Subduction would require convergence, sufficient negative buoyancy and a failure mechanism. [USGS on plate boundaries](https://pubs.usgs.gov/gip/dynamic/understanding.html) and the [East African rifts](https://pubs.usgs.gov/gip/dynamic/East_Africa.html) provide useful comparisons.

Each 5,000-year step relaxes local thermal support toward the overlapping plume fields over a 45,000-year timescale. A seeded shield grows on the flanks, with reduced net growth as the volcanic load increases. Heat subsides when a plume dies. The deposited rock persists. Neighboring cells exchange material by conservative slope diffusion. The sea surface is solved against a fixed water-equivalent inventory, assuming connected basins. A repeatable run rebuilds the state from year zero.

The extension map estimates bending strain using the smaller principal curvature of the support field and a 3 km distance from a neutral plane. An index of one marks the assumed local strength threshold. It diagnoses where rock might crack. Fault growth, rock advection, lithosphere recycling and stream erosion remain outside this study. The chosen rates, strengths, scales and thermal support are scenario parameters. A future test for plate formation should track mass flux and stress across the full crust.

### Ocean and atmosphere

An engineered basal flux of **0.5 W/m²** gives a dark radiating surface near −362°F. With conductivity modeled as 651/T, the dark equilibrium ice thickness is approximately 2,099 m. At the initial depth there is still water under the ice. Each column begins with 9,000 kg/m² of solid CO₂ and no appreciable gas. This is a deliberate heat and volatile inventory choice. Reducing basal power can freeze the ocean to its bed.

Each date estimates local frost release using [NIST data for solid CO₂](https://webbook.nist.gov/cgi/cbook.cgi?ID=C124389&Mask=4#Thermo-Phase), with an approximation below the tabulated temperature range. The mass of released CO₂ sets the basin’s mean dry pressure under Earthlike gravity. Local dry pressure falls exponentially with elevation. The weights are normalized to keep the same total mass. Airborne water adds its weight to the local pressure at the end of each half-day. The next half-day uses that pressure when computing saturation and boiling. The survey displays the boiling point at the mean pressure. Local temperatures reflect the pressure used in that half-day’s solve. This diagnostic assumes local column equilibrium before mixing. It omits slow migration to distant cold traps, CO₂ ice insulation, water vapor greenhouse feedback and atmospheric escape. A thawed CO₂ atmosphere cannot support unprotected humans.

Direct radiation uses the v8 isotropic, day-averaged geometric law. Water radiates and uses part of the incident energy for evaporation. At boiling, additional energy goes into vapor while water remains. The boiling point varies with the estimated gas pressure. Phase inventories reset to their equilibrium estimates at each geological snapshot. A sub-triple-point surface cannot sustain exposed liquid. There is no evolving global carbon cycle.

### Ocean transport

Surface drift accelerates toward 2% of the lower wind speed with a 12-hour response time. These are trial settings for the flat world. [NOAA’s overview of the wind-driven upper ocean](https://www.aoml.noaa.gov/phod/docs/2019ENCYC.pdf) gives the terrestrial context. There is no imposed rotational deflection.

Each open-water column has a surface layer and a return layer of equal depth, up to 12 m each. A shared face carries equal volumes in opposite directions, with vertical exchange closing the volume budget in each cell. Shoals slow the flow. Depths below 2 m, ice, boiling regions and coastlines block it. The short run fixes the flow mask at initialization. Deeper water, tides and density currents are outside the experiment. The plotted heat flux includes both horizontal and vertical exchange. The energy check includes the deep return layer, so upwelling and downwelling cannot create heat.

### Circulation

A [sea breeze](https://www.noaa.gov/jetstream/ocean/sea-breeze) provides a terrestrial analogy. Warmer columns create near-surface thermal lows. The Pressure map shows the estimated anomaly in hPa at a common reference elevation. The sample shows local pressure including elevation and airborne water. In the default pair the dashed wind-map line compares the relative strengths of the sources. Air and water can cross it.

The calculation averages the bounded thermal signal over a regional neighborhood, using three separable smoothing passes with a nominal radius of 14 miles. A 1 K increase reduces the relative pressure weight by 0.0001. The model normalizes the resulting dry column masses to preserve the CO₂ inventory. Velocities respond to the resulting horizontal pressure differences over 10 hours. Surface drag increases over steep relief. The upper return flow follows the opposite gradient with less drag. This is a two-layer approximation with diagnostic pressure and prescribed drag. It omits a full momentum equation, rotational forces, atmospheric tides and resolved storms.

Convergence, windward lift and evaporation promote convection. Divergence and lee slopes transfer upper vapor downward and raise the saturation capacity of descending air. The upper layer uses 28% of local pressure. An idealized rising parcel cools according to that pressure ratio raised to 0.22, with a further 5.5 K per km of terrain lift. The [National Weather Service description of cloud development](https://www.weather.gov/source/zhu/ZHU_Training_Page/clouds/cloud_development/clouds.htm) explains the underlying mechanism. Effective layer depths are 1,300 m below and 1,200 m aloft. The model estimates saturation mass from the [vapor pressure over water or ice](https://www.fao.org/4/y7223e/y7223e0i.htm) and the ideal gas law. These simplified layers do not resolve a vertical sounding.

Vapor above saturation forms moving clouds. Condensate falls out over a two-hour timescale. In a dry lower layer, some falling precipitation [evaporates before reaching the surface](https://www.weather.gov/spotterguide/downbursts). This virga restores lower vapor, consumes latent heat and is excluded from surface totals. A two-hour cloud lifetime, the empirical evaporation rates and the pressure response are scenario choices awaiting calibration. Rain and snow are both in millimeters of liquid equivalent. The rain fraction rises linearly from zero at 30.2°F to one at 35.6°F using the local surface temperature. This approximates phase without modeling melting aloft. A warm surface alone cannot generate rain.

A failure in the earlier model left vapor above the West shoreline uncondensed. A fixed ceiling on upper temperature produced nearly uniform moisture capacity where the coast cooled. The regression test visits the 15–85°F land west of center at 160,000 years and checks for warm rain, cold snow and a mixed transition. A separate unsaturated case guards against making precipitation automatic.

The CPU reference and GPU compute shader advance the same four fields in mm of liquid water. They track lower vapor, upper vapor, suspended cloud water and accumulated precipitation. A signed flux shared across each cell border prevents double-counting. Substeps limit the largest combined outgoing fraction to 0.8. At the closed edges, the initial airborne water plus evaporation must equal the final airborne water plus precipitation. The surface counter resets after each 12-hour interval. The two half-day deposits are classified separately and then added to form the daily record. The GPU keeps its work buffers between intervals and returns moisture, phase-change diagnostics and atmospheric heat together. The heat kernel starts from the moisture result and shares one submission and readback with it. The reference CPU path uses the same exchange law. A failed acceleration step is repeated on the CPU with the last valid state.

### Energy and time

Every weather day has two 12-hour intervals. All emitters share the same illustrative clock. Daylight uses twice the daily mean incoming radiation and darkness uses zero. Basal and geothermal heat continue through both intervals. For modeled cloud cover, suspended water of 0.2 mm yields 50% cover. The mean cover during each interval affects the next interval. At full cover the model reflects an additional 44% of the available shortwave energy and reduces effective infrared emissivity by 16%. The [two radiative effects of clouds](https://science.nasa.gov/earth/earth-observatory/clouds-and-radiation/) are well established. Those particular coefficients and the shared clock are experimental.

The surface solve balances heating, radiation, evaporation and heat stored in a finite slab. A phase reservoir accounts for energy at the water freezing point while retaining the original ice and ocean masks. The surface marks water as boiling if it boiled in either half of the final day. A local supply caps evaporation. Land can lose water back to the atmosphere through evaporation. Snowfall releases freezing heat to the air, and snowmelt takes heat from the ground before liquid water evaporates. Shorelines stay fixed during a weather run. Plant uptake and changes to ocean salinity are outside this experiment.

Condensation heats the air where clouds form. Falling drops that evaporate cool it. Elevated land supplies sensible heat left after the lapse adjustment. Opposing winds exchange heat anomalies between neighboring air columns. Their net radiative loss relaxes on a two-day timescale. Each half-day checks absorbed radiation and geothermal input against outgoing radiation and changes in surface, ocean, atmospheric and vapor energy. The model rejects non-finite results and relative water or energy errors above 0.02%.

Each geological date replays a weather run from its own equilibrium estimate. Air motion, heat, ocean momentum, vapor and clouds persist **within** the run. An airless frozen origin uses the same equilibrium for every day. A 5,000-year jump reinitializes the weather so the same date is reproducible when scrubbing or playing. Even a 90-day experiment uses repeating illumination and fixed geology. It does not establish annual rainfall, seasonality or vegetation.

### Catchments and freshwater

Each weather run starts with empty land stores and a finite marine inventory. The model updates these every half-day.

- Snow accumulates as liquid equivalent. Positive energy available above freezing first melts snow at 334 kJ/kg. A wet fraction of land then evaporates from ponds and near-surface soil, limited by available water and heat.
- Rain and meltwater infiltrate according to temperature and available soil space. Steeper slopes hold less than the nominal 150 mm capacity. Recharge builds a groundwater store that feeds base flow on a 25-day response time. [USGS on infiltration and base flow](https://www.usgs.gov/water-science-school/science/infiltration-and-water-cycle) describes the process. The rates are illustrative.
- A [priority flood](https://arxiv.org/abs/1511.04463) finds spill elevations and routes over flats from the coastline inland. Water moves along an eight-neighbor network, favoring the steepest drop. Travel time depends on slope and reach length. Connected cells below a common spill elevation share pond volume. The water level rises from the basin floor, with only the excess crossing the sill. Channels represent cell-scale drainage. The lines and pond symbols are schematic at this resolution.
- Rain over the sea and river discharge refill the marine supply. A land balance checks precipitation against soil, groundwater, channels, ponds, snow, evaporation and freshwater return. The coupled check compares marine losses with direct deposition over the sea, runoff, airborne water and land storage. All volumes use the grid cell area.

The **30-year ice potential** layer asks what would happen if this run's snowfall and available melt energy repeated without seasonal variation. [Glacial ice develops over years of accumulation](https://www.usgs.gov/water-science-school/science/glaciers-things-know). This estimate reserves three annual layers, then converts older compacting snow to ice on a seven-year timescale at 917 kg/m³. It is a sensitivity estimate, excluded from the live water budget. The simulation omits ice flow, calving, glacial erosion, lake freezing and subgrid channels. The short weather run and fixed illumination limit its predictive value.

### Runtime and scale

The worker keeps one forward checkpoint for each terrain backend. Advancing time reuses earlier rock and thermal evolution. Going back or changing terrain inputs replays the relevant terrain from year zero. Output buffers are independent of the checkpoints. Each 8 × 8 GPU tile stores profiles for wells within reach. Both terrain solvers truncate the Gaussian at five thermal length scales (265 mi). The erosion rate per cell decreases with inverse squared cell width above three miles. The GPU retains heat, crust, sediment and peak support through all requested steps. Only the final snapshot crosses back to the CPU.

Liquid columns have compact indices and fixed links through open faces. With GPU enabled, fewer than 2,048 such cells use the CPU because dispatch and readback cost more than the small updates in the test pair. This threshold is a tuning choice and can vary by hardware. Larger masks run the two-layer current and heat calculation on the GPU. Each interval validates the completed step count, physical bounds and basin heat drift before replacing any state. The GPU also advances airborne moisture and heat. The CPU calculates pressure, wind, surface budgets, routing and diagnostics. An invalid accelerated stage falls back independently. The footer identifies the backends and hovering over it reveals timings or an error.

A bracketed Newton iteration solves the implicit water temperature, with bisection available at steep or inventory-limited transitions. Unit tests compare against a separate bisection calculation.

The direct radiation calculation now evaluates one source at a time. With many identical-height sources exactly on grid centers it shares one radial table. Off-grid sources use their true locations. The source benchmark tests 400 emitters over 40,000 cells against direct summation. Work still scales with the number of active emitters times the number of illuminated cells.

## Reproducible comparisons

- At default spacing, power and seed, inspect **Twin suns → Rain & snow** near **62 W · 20 N**. Compare day 2 with day 30. The longer run should reproduce the two-day prefix and show the response to clouds and a changing air and ocean heat inventory.
- Try **West cools** for seven days. Compare precipitation on the western remnant and near the active eastern well.
- The tests compare identical moist flow across a flat control and a 2,600 m ridge. Windward precipitation increases and lee precipitation falls. They separately check the absence of pressure-driven wind over uniform-temperature relief, dry-air evaporation, energy and water balances, and recovery from a lost GPU partway through a run.

## Development

Use Node 22 or newer. The versioned esbuild dependency bundles ES modules, the worker and WGSL into a single local HTML file. Playwright Core is for testing with an installed browser. End users need neither dependency.

```sh
npm ci
npm test
npm run build
npm run check
npm run test:atlas
node scripts/test-origins-browser.cjs --require-gpu
node scripts/benchmark-origins.mjs
node scripts/benchmark-sources.mjs
node scripts/benchmark-regions.mjs
```

The original browser benchmark compares CPU, GPU moisture, GPU moisture and heat, and automatic acceleration after warm-up. To compare revisions, supply paths to a saved baseline.html and the current origins.html. The Node source benchmark covers only the lighting field.

The regional benchmark warms both backends and measures complete worker calculations, excluding message delivery and map drawing. It varies the seed to require a fresh landscape. Set `ATLAS_COUNTS` to a comma-separated list and `ATLAS_ROUNDS` to the number of repetitions. One local headless Edge run on NVIDIA hardware gave these median times at year 160,000 for two weather days with seeds 48–50 and 110-mile spacing.

| Wells | CPU | Automatic | Speedup |
| ---: | ---: | ---: | ---: |
| 2 | 467 ms | 109 ms | 4.3× |
| 19 | 2,411 ms | 410 ms | 5.9× |
| 400 | 3,629 ms | 1,530 ms | 2.4× |

Timings vary with the device, load and weather. The GPU and CPU paths agreed on exposed cell counts in these nine runs. At 400 wells, maximum differences were below 0.007 m in elevation, 0.011 K in temperature, 0.000008 mph in current speed and 0.00083 mm in daily precipitation. Float precision near phase changes and coasts can change the classification of individual cells. At this resolution geographic sampling is a larger limitation.

Run the browser test without the last flag to allow software fallback. Set `ATLAS_BROWSER` to another installed Chromium channel if needed. Hardware tests should see a WebGPU backend in both the test output and the footer. The default test browser is Edge. Compare first use and warm execution separately.

- [Region](../src/origins/region.mjs) defines site histories and scale. [Geology](../src/origins/geology.mjs) owns crust, cooling, hillslopes and the sea-level solve.
- [Device](../src/origins/device.mjs) shares a worker's GPU device across [rock](../src/origins/rock-gpu.mjs), [ocean](../src/origins/sea-gpu.mjs) and [air](../src/origins/gpu.mjs). Pair changes to the CPU equations with matching WGSL updates.
- [Region tests](../tests/regions.test.mjs) cover placement, time, scale, recovery and water balance.
- [Atmosphere](../src/origins/atmosphere.mjs) owns the initial radiation, frost and phase estimates. [Winds](../src/origins/winds.mjs) computes pressure differences, velocities and vertical transfer rates.
- [Radiation](../src/origins/radiation.mjs) sums direct heating from the wells.
- [Drainage](../src/origins/drainage.mjs) builds spill paths and basin geometry. [Hydrology](../src/origins/hydrology.mjs) owns land water and freshwater return. [Watershed maps](../src/origins/rivermap.mjs) show the catchments.
- [Ocean](../src/origins/ocean.mjs) advances currents and layer heat. [Energy](../src/origins/energy.mjs) handles surface exchange, atmospheric heat and the budget check.
- [Transport](../src/origins/transport.mjs) is the reference for [WGSL](../src/origins/transport.wgsl). Update them together. [GPU resources](../src/origins/gpu.mjs) stay outside the numerical model.
- [Model](../src/origins/model.mjs) validates inputs. [Weather](../src/origins/weather.mjs) coordinates the coupled intervals, output budgets and daily series. [Worker](../src/origins/worker.mjs) isolates compute from the UI. The controller replaces obsolete work and ignores stale results.
- [Map](../src/origins/map.mjs) interpolates colors and draws overlays. Point readings always use a discrete cell. [Controller](../src/origins/app.mjs) manages interaction. Edit the source files, then rebuild the checked-in offline page.
- [Unit tests](../tests/origins.test.mjs) exercise phase changes, conservation, reproducibility, plume response and CPU recovery. [Browser checks](../scripts/test-origins-browser.cjs) compare actual computation paths and cover the controls and several viewport sizes.
