# Sunwell Atlas

An offline worldbuilding atlas for a flat, hexagonal world whose small, isotropic suns rise from wells. Compare climates, find routes across the dark, and look for former coastlines where a settlement might have been lost.

Open [index.html](index.html) in a modern desktop browser. No installation, server, account or network connection is required. The **Field guide** explains the maps. Open the [14 earlier design studies](studies/index.html) for the original concepts and experiments. Those studies retain their own historical assumptions and units.

## First experiments

1. Start in **The living plain**. Compare **Illumination → Climate mean** with **Selected day**. Click a point and use the plot to move through the shared calendar.
2. Under **Selected hex → Edit local periods**, try an 8-hour rise and fall with a 1-day year, then 256 hours with a 2,922-day year. The two periods belong to the hex and survive stellar rebirth. **Use seed** restores them. Choose **Seasons → Local daylight** to see the combined contribution of neighboring suns.
3. Change the observation date and compare **Temperature**, **Water & ice** and **Biomes**. Seasonal ice and temperature change. The biome classification remains fixed until the underlying climate changes.
4. Choose **First islands · Ocean start**. Compare year 0 and year 1,000,000 in **Terrain → Geology**. Inspect the same well before and after extinction. Try a different birth rate or erosion time with the same seed. **History → Drowned sites** highlights places worth exploring for ruins.
5. Use **Save / export** to download the world as JSON, the map as PNG, or observations as CSV. Changes stay in memory until saved. Version 6 reads world formats 1–5. Existing seeds and clock settings carry forward. Biomes can change because moisture is now modeled on worlds with terrain.

## Calendars and light

A reference year is 360 Earth days of 24 hours each. The timeline advances in reference years. A well's local year is one full seasonal oscillation. By default the living plain samples whole hours uniformly from 8 to 256, then samples whole Earth days uniformly from the shortest valid year through 2,922. A year must exceed one local rotation. A 24-hour day requires at least 2 Earth days per year. A 256-hour day requires 11. Very short years can have only one or two sunrises. That is a deliberate possibility.

- **Heat** uses half-hour visibility samples summed into 15-day energy intervals. Thermal storage, water depth, freezing and elevation affect the temperature. The 24 points in the plot cover one reference year. Each point shows one 24-hour daylight observation and the thermal result of its 15-day interval. Very short cycles can repeat between observations.
- **Biomes** use the last 2,925 days of modeled climate after 720 days of warm-up when local periods are enabled. Each calculation holds stellar age and terrain fixed. This covers at least one cycle of every well. It cannot encompass every alignment of neighboring wells. Shared-clock examples use a repeating 360-day year. With seasonal climate disabled, the model uses steady equinox conditions.
- **Daylight** counts half-hour bins in which any qualifying sun is up. Overlap counts once. The living plain starts at a 20 W/m² threshold for useful daylight, measured as reference absorbed flux. This storytelling choice can be changed in **Seasonal climate**. The threshold does not remove energy from the heat calculation.
- **Illumination** adds incident stellar energy before absorption and heat transport. It excludes ground heat. The reference is [Earth's mean incoming solar energy](https://earth.gsfc.nasa.gov/climate/projects/solar-irradiance/science), 1,361 ÷ 4 = 340.25 W/m². Two points with equal energy can have very different day lengths. An M star and an F star also produce different amounts of visible light at equal total energy. The Atlas does not yet estimate illuminance in lux or light available to plants.

The interface and climate exports use Fahrenheit. Stellar surface inputs and physical condensation thresholds retain kelvin. The hex CSV column `annual_mean_F` averages the available climate window. The seasonal CSV has 24 rows per selected sample.

## Wind and water

Select **The rain shadow**. With the initial sample in hex #01 selected, switch **Wind to** from West to East and compare the precipitation chart, soil moisture and biome. Open **Wind & water** to change the wind speed, humidity arriving at the edge of the map and root-zone storage. North is up. Arrows point downwind.

| Water map | Quantity |
| --- | --- |
| Annual precipitation | Mean rain and snowfall combined in inches of water per 360-day year |
| 15-day precipitation | Total for the highlighted calendar interval, also shown by the selected point's bars |
| Evaporation & plants | Annual evaporation from open water or actual evapotranspiration from soil |
| Soil moisture | Mean fraction of root-zone capacity occupied by water |
| Snowpack | Mean depth of liquid water held as snow on land |
| Surface runoff | Annual excess rain and meltwater produced locally |
| River flow | Mean discharge from upstream runoff in m³/s |
| Erosion & deposits | Net bed change under the displayed climate in mm/year |

The seasonal CSV adds precipitation and the water equivalent of snowfall. The hex CSV includes annual precipitation and evapotranspiration over the entire hex, soil storage and runoff over dry land, peak discharge, mean bed change, wind settings and any applied river shaping. The map and chart always refer to individual samples. A hex average may span mountains, deserts and open sea.

### How it works

1. **Vapor transport.** A prescribed prevailing wind crosses each row or column. Air bends toward warmer adjoining cells and mixes sideways. Temperature limits the amount of vapor air can carry. Lifting over high ground and cooling increase precipitation. The [Mojave rain shadow](https://www.nps.gov/jotr/learn/nature/deserts.htm) is an Earth analogue. Zero incoming humidity isolates sources inside the map. At zero speed, evaporation returns locally. This is a simplified transport model without a pressure solver. The existing stellar heat redistribution control remains independent.
2. **Water on land.** Temperature and wind set a bounded evaporative demand. Open water feeds the air. Frozen water supplies no vapor. Rain and snow are partitioned between 30.2 and 35.6°F. Warm intervals melt accumulated snow. After immediate runoff, water fills the root zone and any excess drains away. Inspired by [FAO's soil water balance](https://www.fao.org/4/X0490E/x0490e0e.htm), the model limits plant water use to available soil moisture. Biomes respond to the fraction of demand met in growing conditions, 41–113°F. The thresholds and coefficients are worldbuilding choices.
3. **Time and cost.** Soil and snow receive 24 warm-up steps. With independent clocks, the water model samples one temperature per 45 days for the first 2,565 days, then all 24 thermal steps of the final year. The earlier samples use half-degree kelvin bins with bounded extremes. Shared clocks repeat the reference climate. The time slider reuses the full water calculation. Reversing the wind normally reuses temperatures. Short storms, brief thaws, and sub-grid channels remain unresolved.
4. **Drainage and rock.** A priority flood finds outlets and gives a downstream order on the four-neighbor grid. [Surface runoff](https://www.usgs.gov/water-science-school/science/surface-runoff-and-water-cycle) accumulates into mean discharges. Partly filled lakes trap inflow. Full lakes can spill. Discharge and slope set an illustrative incision rate. Sediment settles preferentially on low gradients, in lakes and at the sea. Water and sediment leaving the boundary are accounted for separately.

### River shaping experiment

Choose **1,000**, **5,000** or **25,000 years** under **Wind & water**. This projects one step from the original terrain with the initial climate held fixed. The same duration applies across the grid and is reduced if any bed would change by more than 50 m. The Atlas then recalculates flooding, temperatures, precipitation, biomes and routes. **Erosion & deposits** shows the resulting rates. The point inspector reports the applied bed change separately.

The experiment leaves the stellar timeline and earlier history unchanged. Moving the timeline or changing the controls starts from the original terrain at that date. Choose **Original terrain** to restore it. The History survey excludes this experiment. A projection takes an extra climate calculation.

## Stars and formation

The birth sampler integrates a [Kroupa-style mass distribution](https://academic.oup.com/mnras/article/429/2/1725/1048250) over four approximate mass ranges. The percentages describe new births among these four classes only. Long-lived stars accumulate in snapshots. Reference diameters and temperatures are interpolated together from a simplified [dwarf sequence](https://www.pas.rochester.edu/~emamajek/EEM_dwarf_UBVIJHK_colors_Teff.txt).

| Birth class | Solar masses | Birth share | Reference diameter, mi | Reference temperature, K |
| --- | ---: | ---: | ---: | ---: |
| M | 0.08–0.58 | 84.44% | 1.05–5.98 | 2,400–3,890 |
| K | 0.58–0.89 | 8.87% | 5.98–8.33 | 3,890–5,325 |
| G | 0.89–1.10 | 2.87% | 8.33–11.34 | 5,325–5,990 |
| F | 1.10–1.68 | 3.83% | 11.34–17.40 | 5,990–7,310 |

One reference Sun is 10 miles across at 5,772 K. The **Sun diameter** control rescales the sequence. Birth class stays attached to the well's current star as it evolves. Its current size and temperature determine radiated power through πD²σT⁴. Altitude changes how light reaches the ground while intrinsic power stays independent of altitude.

The illustrative tracks draw on [models of low-mass stars](https://doi.org/10.1086/304125) and [solar evolution](https://arxiv.org/abs/0801.4031). The lowest masses heat toward a blue stage. The higher-mass branch expands through giant phases, sheds its envelope and cools as a compact remnant. A giant can engulf neighboring hexes. Stage durations, the branch cutoff, and compressed lifetimes are campaign parameters. The miniature suns are engineered emitters without stellar gravity or a fusion model.

**Births / Myr idle** is a rate per available dormant well. At 2, the mean wait is 500,000 reference years. Seeded gaps vary from 60% to 140% of that wait. Zero suspends subsequent births. Existing active stars can finish their lives. Changing the rate reconstructs schedules from the seed. This is a scenario parameter, so save a copy before comparing histories.

## Terrain and limits

The ocean scenario starts with submerged relief at the default sea level. Birth schedules are independent of water. Each well contributes a volcanic rim, subsidence, residual heat and, in ocean-start worlds, broad mantle uplift, an outer depression and a sediment skirt. A bounded estimate of radiated energy based on reference luminosity and exposure time deepens the central pit. Cooling and age reduce relief. Up to six generations per site are reconstructed directly from their dates, so jumping a million years does not require a million terrain updates.

Sea and lake levels are prescribed reservoirs. The model balances vapor in transit, water on dry land, routed runoff and river sediment separately. Rain and evaporation do not change the reservoir levels. The volcanic sediment skirt is independent of the river calculation. The model has no global water inventory, mantle-flow solver, atmospheric pressure loss or ocean drainage through wells. Snow storage represents accumulation during the modeled window. It does not model glacier movement. Ice routes are campaign rules. History samples coarser snapshots under mean heating and can miss short habitable episodes.

The map supports 1–4,096 hexes. Begin with 19 hexes at draft resolution for quick changes. A worker limits spatial sampling as the number of stars grows. Time histories are accumulated a row at a time. Large worlds can miss narrow warm belts and small islands. Increase resolution or investigate a smaller region before placing settlements.

## Best next improvements

1. **Rainfall and ecosystems.** Compare alternate winds and resolutions, then calibrate dry-season length and growing thresholds. A [Köppen–Geiger comparison](https://www.nature.com/articles/s41597-023-02549-6) could help evaluate Earthlike areas. Dark or geothermal ecosystems will need their own criteria.
2. **Terrain history.** Compare the single river step with a small watershed updated in shorter increments. Add evolving lake volumes and river outlets before extending that integration to geological timescales.
3. **Starlight and migration.** Add visible and photosynthetically active energy alongside total irradiance. Combine it with frost-free windows and persistent refuges to identify routes people and ecosystems could follow between generations.

## Verification

Run `node verify.cjs` from this directory. It loads the same model as the website using Node's standard library. Checks cover seeded geometry, large surveys, heat transport, terrain, water, routes, stellar evolution, formation rates, clock bounds, overlap, illumination date-independent biomes, wind reversal, air and land water budgets, snow, river outlets, sediment transport and reversible terrain shaping. The original offline Atlas and its studies are preserved in the first Git commit.
