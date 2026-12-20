# Origins · Experimental two-well model

[Open the study](../origins.html) locally in a desktop browser. Choose **Twin suns → Upper wind** and increase **Eastern power**. The boundary bends around the western plume. Compare Surface wind and Rain & snow there, then visit **West cools → Crust**. Click a point or focus the map and use the arrow keys. Try the West shore near **62 W · 20 N** in **Twin suns → Rain & snow**. The inspector separates liquid rain from snow water equivalent. In **Ocean currents** it shows speed and the upper layer’s daily gain or loss of heat.

**Play** advances the study by 5,000 years after each completed map. Pause holds the current frame, including an outstanding calculation. At the last year, Play starts a new run. The full atlas also has playback whenever Evolve is on. It uses the + button’s interval and stops at the end of the visible range. A single Undo returns to the year before playback.

The study is independent of the v8 worker and save format. It explores one 336 × 210 mile region at three miles per cell. Its two illustrative 1.5-mile, 3,000 K sources have prescribed histories. West begins at 5,000 years and goes dark by 255,000. East begins at 65,000. Neither birth depends on being above water.

## Physical assumptions

### Rock

Hot rock can support a broad dome and contribute volcanic material. A triple junction would require three genuine plate boundaries to meet. Subduction would require convergence, sufficient negative buoyancy and a failure mechanism. [USGS on plate boundaries](https://pubs.usgs.gov/gip/dynamic/understanding.html) and the [East African rifts](https://pubs.usgs.gov/gip/dynamic/East_Africa.html) provide useful comparisons.

Each 5,000-year step relaxes local thermal support toward the overlapping plume fields over a 45,000-year timescale. A seeded shield grows on the flanks, with reduced net growth as the volcanic load increases. Heat subsides when a plume dies. The deposited rock persists. Neighboring cells exchange material by conservative slope diffusion. The sea surface is solved against a fixed water-equivalent inventory, assuming connected basins. A repeatable run rebuilds the state from year zero.

The extension map estimates bending strain using the smaller principal curvature of the support field and a 3 km distance from a neutral plane. An index of one marks the assumed local strength threshold. It diagnoses where rock might crack. Fault growth, rock advection, lithosphere recycling and stream erosion remain outside this study. The chosen rates, strengths, scales and thermal support are scenario parameters. A future test for plate formation should track mass flux and stress across the full crust.

### Ocean and atmosphere

An engineered basal flux of **0.5 W/m²** gives a dark radiating surface near −362°F. With conductivity modeled as 651/T, the dark equilibrium ice thickness is approximately 2,099 m. At the initial depth there is still water under the ice. Each column begins with 9,000 kg/m² of solid CO₂ and no appreciable gas. This is a deliberate heat and volatile inventory choice. Reducing basal power can freeze the ocean to its bed.

Each date estimates local frost release using [NIST data for solid CO₂](https://webbook.nist.gov/cgi/cbook.cgi?ID=C124389&Mask=4#Thermo-Phase), with an approximation below the tabulated temperature range. The mass of released CO₂ sets the basin’s mean dry pressure under Earthlike gravity. Local dry pressure falls exponentially with elevation. The weights are normalized to keep the same total mass. Airborne water adds its weight to the local pressure at the end of each day. The next day uses that pressure when computing saturation and boiling. The survey displays the boiling point at the mean pressure. Local temperatures reflect the pressure used in that day’s solve. This diagnostic assumes local column equilibrium before mixing. It omits slow migration to distant cold traps, CO₂ ice insulation, water vapor greenhouse feedback and atmospheric escape. A thawed CO₂ atmosphere cannot support unprotected humans.

Direct radiation uses the v8 isotropic, day-averaged geometric law. Water radiates and uses part of the incident energy for evaporation. At boiling, additional energy goes into vapor while water remains. The boiling point varies with the estimated gas pressure. Phase inventories reset to their equilibrium estimates at each geological snapshot. A sub-triple-point surface cannot sustain exposed liquid. There is no evolving global carbon cycle.

### Ocean transport

Surface drift accelerates toward 2% of the lower wind speed with a 12-hour response time. These are trial settings for the flat world. [NOAA’s overview of the wind-driven upper ocean](https://www.aoml.noaa.gov/phod/docs/2019ENCYC.pdf) gives the terrestrial context. There is no imposed rotational deflection.

Each open-water column has a surface layer and a return layer of equal depth, up to 12 m each. A shared face carries equal volumes in opposite directions, with vertical exchange closing the volume budget in each cell. Shoals slow the flow. Depths below 2 m, ice, boiling regions and coastlines block it. The short run fixes the flow mask at initialization. Deeper water, tides and density currents are outside the experiment. The plotted heat flux includes both horizontal and vertical exchange. The energy check includes the deep return layer, so upwelling and downwelling cannot create heat.

### Circulation

The [heliopause](https://science.nasa.gov/missions/voyager-program/whats-it-like-where-voyager-is/) suggests a pressure-balance analogy. Here buoyant atmospheric columns spread aloft and draw surface air inward. Each plume contributes a radial vector with magnitude weighted by source strength and distance. The dashed line traces equal influence between the two sources. It is permeable, carries no special physics and need not follow a precipitation maximum. The prescribed flow is a proxy for momentum balance. It cannot predict turbulence, shock fronts or actual surface pressure gradients.

The wind field accounts for height differences across each cell border. Lower air experiences stronger drag than upper air. Convergence, terrain lift and evaporation move vapor up. The upper layer uses 28% of local pressure. An idealized rising parcel cools according to that pressure ratio raised to 0.22, with a further 5.5 K per km of terrain lift. The [National Weather Service description of cloud development](https://www.weather.gov/source/zhu/ZHU_Training_Page/clouds/cloud_development/clouds.htm) explains the underlying mechanism. Effective layer depths are 1,300 m below and 1,200 m aloft. The model estimates saturation mass from the [vapor pressure over water or ice](https://www.fao.org/4/y7223e/y7223e0i.htm) and the ideal gas law. These simplified layers do not resolve a vertical sounding.

Vapor above saturation forms moving clouds. Condensate falls out over a two-hour timescale. The plotted precipitation covers **the second 24 hours**, after a day for the initially dry atmosphere to accumulate water. Rain and snow are both in millimeters of liquid equivalent. The rain fraction rises linearly from zero at 30.2°F to one at 35.6°F using the local surface temperature. This approximates phase without modeling melting aloft. A warm surface alone cannot generate rain.

A failure in the earlier model left vapor above the West shoreline uncondensed. A fixed ceiling on upper temperature produced nearly uniform moisture capacity where the coast cooled. The regression test visits the 15–85°F land west of center at 160,000 years and checks for warm rain, cold snow and a mixed transition. A separate unsaturated case guards against making precipitation automatic.

The CPU reference and GPU compute shader advance the same four fields in mm of liquid water. They track lower vapor, upper vapor, suspended cloud water and accumulated precipitation. A signed flux shared across each cell border prevents double-counting. Substeps limit the largest combined outgoing fraction to 0.8. At the closed edges, the initial airborne water plus evaporation must equal the final airborne water plus precipitation. Only the precipitation counter resets between days.

### Energy and time

Condensation heats the air where the cloud forms. Elevated land supplies the sensible heat left after the lapse adjustment. Counterflowing winds exchange a portion of the two air columns’ heat anomalies while preserving their mass. This limits local overheating and affects the next day’s saturation. The energy balance compares absorbed radiation and geothermal input with outgoing radiation and changes in ocean heat, air heat and latent energy in vapor. The model rejects non-finite results and relative water or energy errors above 0.02%.

Each geological snapshot replays the two weather days independently. Ocean momentum, ocean heat, airborne water and atmospheric heat persist **within** that run. A 5,000-year jump reinitializes them. This allows scrubbing and playback to give the same answer. The study omits runoff, water loss from the geological inventory, seasons and long-term air–sea feedback. The displayed day cannot establish annual rainfall or a biome.

## Development

Use Node 22 or newer. The versioned esbuild dependency bundles ES modules, the worker and WGSL into a single local HTML file. Playwright Core is for testing with an installed browser. End users need neither dependency.

```sh
npm ci
npm test
npm run build
npm run check
npm run test:atlas
node scripts/test-origins-browser.cjs --require-gpu
```

Run the browser test without the last flag to allow software fallback. Set `ATLAS_BROWSER` to another installed Chromium channel if needed. Hardware tests should see a WebGPU backend in both the test output and the footer. The default test browser is Edge. Compare first use and warm execution separately.

- [Geology](../src/origins/geology.mjs) owns sites, crust, cooling, hillslopes and the sea-level solve.
- [Atmosphere](../src/origins/atmosphere.mjs) owns radiation, frost, phase changes, velocities and shared flux coefficients.
- [Ocean](../src/origins/ocean.mjs) advances currents and layer heat. [Energy](../src/origins/energy.mjs) handles surface exchange, atmospheric heat and the budget check.
- [Transport](../src/origins/transport.mjs) is the reference for [WGSL](../src/origins/transport.wgsl). Update them together. [GPU resources](../src/origins/gpu.mjs) stay outside the numerical model.
- [Model](../src/origins/model.mjs) validates inputs and output budgets. [Worker](../src/origins/worker.mjs) isolates compute from the UI. The controller replaces obsolete work and ignores stale results.
- [Map](../src/origins/map.mjs) interpolates colors and draws overlays. Point readings always use a discrete cell. [Controller](../src/origins/app.mjs) manages interaction. Edit the source files, then rebuild the checked-in offline page.
- [Unit tests](../tests/origins.test.mjs) exercise phase changes, conservation, reproducibility, plume response and CPU recovery. [Browser checks](../scripts/test-origins-browser.cjs) compare actual computation paths and cover the controls and several viewport sizes.
