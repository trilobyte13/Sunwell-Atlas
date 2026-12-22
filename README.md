# Sunwell Atlas

An offline worldbuilding atlas for a flat, hexagonal world whose small, isotropic suns rise from wells. Compare climates, find routes across the dark, and look for former coastlines where a settlement might have been lost.

Open [index.html](index.html) in a modern desktop browser. No installation, server, account or network connection is required. The **Field guide** explains the maps. Open the [14 earlier design studies](studies/index.html) for the original concepts and experiments. Those studies retain their own historical assumptions and units.

## Stellar geology experiment

Open [A winter coast](studies/climate.html) to find places where a long night overlaps with a chosen temperature range. Compare the four stellar classes, change ocean heat storage and air transport, or follow a custom site through the seasons. The [climate notes](docs/climate.md) explain the energy balance and limits.

Open [Winter below the rim](studies/season.html) to follow a Sunwell through days or months of continuous burial. Compare the light from a hot basin with the light from neighboring suns on independent clocks. The [seasonal study](docs/season.md) explains how to read the timeline and reproduce the experiments.

Open [When the sun sinks](studies/descent.html) to follow a luminous sphere into magma, compare an open channel against liquid closing overhead, and measure light on a distant plain. The [descent study](docs/descent.md) explains which assumptions allow a long night.

Open [The magma beneath a Sunwell](studies/magma.html) to compare pressure support, circulating melt, vapor loss, collapse and possible lava export. Change the star's lowest approach and inspect an individual day or a full lifetime. The [methods and results](docs/magma.md) cover 76 histories and explain when a fixed basin ceases to be credible.

Open [A Sunwell through time](studies/conduit.html) to compare M, K, G and F stars as they age, expand and return. Inspect the opening at each phase, plot heat by depth and test whether a dim core can reach the surface. The [results and methods](docs/conduit.md) cover all four classes, including a 10-mile, 5,800 K G star.

Open [Beneath the Sunwell](studies/thermal.html) to compare a hot and a cold mantle, vary the time a star spends underground and follow the same shaft for up to 35 million years. The [thermal evaluation](docs/thermal.md) documents 30 cases, their energy budgets and the model's limits.

Open [Heat and rifting](studies/rift.html) to test simultaneous Sunwell spacing, moving the earlier generations, lower-crustal flow and normal faults. Compare four scenarios at the same supply and read the [assumptions, numerical checks and maps](docs/rift.md). The light calculation is a first screening of exposed land. Actual climate still requires atmospheric and ocean transport.

Open [Land in motion](studies/landscape.html) to compare spreading, sediment transport, surface melting and evolving fracture pathways on identical histories. The [chain experiment](studies/landscape.html#chain) tests the overlap of five successive feeders. The [evaluation](docs/landscape.md) includes the physical assumptions, six-seed comparison and limitations.

Open [After the third sun](studies/third-generation.html) for the paired 36-star coastal survey, mantle shortening experiment and surface heating model. The [shape evaluation](docs/third-generation.md) compares six seeds, including the effects of grid resolution and water loading.

Open [Land after the last sun](studies/stellar-geology.html) to compare two generations of feeders and inspect the terrain after 300 million years of cooling. The [giant expansion control](studies/stellar-geology.html#giants) varies the peak diameter of a solar analogue from 10× to 256×. Read the [measurements and reproduction instructions](docs/stellar-results.md) and the [implementation plan](docs/stellar-geology-plan.md).

## Geological history

Open [Geological history](origins.html#history) or choose **Geological history** in Origins. Set 1–7 wells and 300–3,000 miles between them. The default study starts at year 160,000. Choose **West** under **Area**, advance to **350 kyr** and switch to **Emergence**. Purple marks former islands or portions of islands that have gone underwater. Select a point to see when it first emerged and how long it has remained above water.

The slider covers two million years in 5,000-year increments. **Weather at this date** samples the current terrain without changing its history. Read the [model notes](docs/origins.md#geological-history) for calibration limits, the low-pressure treatment and resolution checks.

## Origins study

Open [Origins](origins.html) for a 350,000-year experiment with 1–400 wells. The default region follows West and East. Start on the frozen sea, advance to **Twin suns**, select **Upper wind** and vary **Eastern power**. The dashed boundary shifts toward the weaker plume. Use **West cools** to see the loss of thermal support after shutdown. The study has its own controls and leaves v8 worlds and saves untouched.

For a larger region, select **19**, **100** or **400** wells, then **Full light**. Compare **Upper wind** with **Rain & snow**. Choose a point and use **Nearest well** to magnify the area. Larger maps trade fine terrain detail for coverage. The summary shows miles per cell. The footer reports which calculations used WebGPU and which ran on the CPU.

Read the [model assumptions and development guide](docs/origins.md) or the earlier [v8 audit and roadmap](docs/v8/Sunwell-Atlas-roadmap.md). The main atlas still uses the v8 climate model.

## First experiments

1. Start in **The living plain**. Compare **Illumination → Climate mean** with **Selected day**. Click a point and use the plot to move through the shared calendar.
2. Under **Selected hex → Edit local periods**, try an 8-hour rise and fall with a 1-day year, then 256 hours with a 2,922-day year. The two periods belong to the hex and survive stellar rebirth. **Use seed** restores them. Choose **Seasons → Local daylight** to see the combined contribution of neighboring suns.
3. Change the observation date and compare **Temperature**, **Water & ice** and **Biomes**. Seasonal ice and temperature change. The biome classification remains fixed until the underlying climate changes.
4. Choose **First islands · Ocean start**. Compare year 0 and year 1,000,000 in **Terrain → Geology**. Inspect the same well before and after extinction. Try a different birth rate or erosion time with the same seed. **History → Drowned sites** highlights places worth exploring for ruins.
5. Use **Save / export** to download the world as JSON, the map as PNG, or observations as CSV. Changes stay in memory until saved. Version 8 reads formats 1–7. Older worlds open with both heat switches off to preserve their climates.

## Calendars and light

A reference year is 360 Earth days of 24 hours each. The timeline advances in reference years. A well's local year is one full seasonal oscillation. By default the living plain samples whole hours uniformly from 8 to 256, then samples whole Earth days uniformly from the shortest valid year through 2,922. A year must exceed one local rotation. A 24-hour day requires at least 2 Earth days per year. A 256-hour day requires 11. Very short years can have only one or two sunrises. That is a deliberate possibility.

- **Heat** uses half-hour visibility samples summed into 15-day energy intervals. Thermal storage, water depth, freezing and elevation affect the temperature. The 24 points in the plot cover one reference year. Each point shows one 24-hour daylight observation and the thermal result of its 15-day interval. Very short cycles can repeat between observations.
- **Biomes** use the last 2,925 days of modeled climate after 720 days of warm-up when local periods are enabled. Each calculation holds stellar age and terrain fixed. This covers at least one cycle of every well. It cannot encompass every alignment of neighboring wells. Shared-clock examples use a repeating 360-day year. With seasonal climate disabled, the model uses steady equinox conditions.
- **Daylight** counts half-hour bins in which any qualifying sun is up. Overlap counts once. The living plain starts at a 20 W/m² threshold for useful daylight, measured as reference absorbed flux. This storytelling choice can be changed in **Seasonal climate**. The threshold does not remove energy from the heat calculation.
- **Illumination** adds incident stellar energy before absorption and heat transport. It excludes ground heat. The reference is [Earth's mean incoming solar energy](https://earth.gsfc.nasa.gov/climate/projects/solar-irradiance/science), 1,361 ÷ 4 = 340.25 W/m². Two points with equal energy can have very different day lengths. An M star and an F star also produce different amounts of visible light at equal total energy. The Atlas does not yet estimate illuminance in lux or light available to plants.

The interface and climate exports use Fahrenheit. Stellar surface inputs and physical condensation thresholds retain kelvin. The hex CSV column `annual_mean_F` averages the available climate window. The seasonal CSV has 24 rows per selected sample.

## Wind and water

### The warm strait

Start in **The warm strait** and keep the point in hex #01. In **Water → Ocean currents** the arrows show where surface water flows on the selected date. Switch to **Ocean heat**. Blue water gives up energy and orange water receives it. Change **Wind** from East to West, or choose Sun-driven and compare two dates. Move the sample along the shore to see how the local air and sea contributions add up.

Use **Adjust flow** to reach **Wind & water**. Try disabling one process at a time. Both are enabled in **The living plain** and **The warm strait**. The other examples keep the earlier settings. Heat exchange runs on the terrain grid. Turning a switch on in a world without terrain enables terrain.

- **Winds exchange heat** adds direct heat transport, evaporative cooling and heat released in clouds. Dry winds draw more moisture from a wet surface than humid winds at the same speed and temperature. Winds carry vapor, drop precipitation and export moisture through the map edges even when this switch is off.
- **Ocean currents carry heat** exchanges heat between connected cells of liquid seawater. **Ocean drift** sets the surface speed as a percentage of wind speed, from 0 to 2.5%. The 2% default gives a 0.32 mph drift in a 16 mph wind in open, sufficiently deep water. Currents weaken in shallows and stop at boundaries. Coastal land responds through the air.
- **Moisture balance** is precipitation minus evaporation and plant water use. Negative values indicate a net source of vapor. Positive values indicate net water delivered by air. Runoff and changes in soil water and snow account for the remaining land budget.
- **Temperature change** compares each cell with its uncoupled temperature on the same terrain under the same light, geothermal heat and radial redistribution. The result includes both active processes and their feedbacks. Air and ocean heat maps report mean energy flux in W/m². The temperature response in °F also depends on storage, radiation and ice. When river shaping is enabled, changing wind can reshape the underlying terrain. Choose Original terrain for a controlled comparison.

### The turning winds

Choose **The turning winds** and leave the sample in hex #01 selected. Use the **Wet** and **Dry** buttons to jump to the middle of two contrasting 45-day periods. Switch between **Surface wind** and **15-day precipitation** to see how the rain belt follows the changing wind. **Wind reversals** marks areas with opposing seasonal winds. The map colors summarize the displayed reference year while arrows follow the selected date.

At the standard 256-square resolution the initial sample gets about 25.6 inches of liquid rain during days 316–360 and less than 0.01 inch during days 1–45. These are illustrative outputs for this seed, resolution and reference year. Neighboring suns have different seasonal cycles, so the same two periods can look quite different next year.

**The living plain** and **The turning winds** use sun-driven winds. You can choose a prescribed compass direction on any Water map. Try **The rain shadow** with its initial point selected and switch **Wind** from West to East. Open **Wind & water** to adjust speed, incoming humidity and root-zone storage. North is up. All wind directions describe where the air is going.

### Interpreting the wind

- **Surface wind** shows the local 15-day velocity in mph. The speed setting limits the thermal response. Zero disables horizontal transport. Prescribed mode uses the selected speed and direction, with a small temperature-dependent bend.
- **Arrows** follow the selected interval on Surface wind, Wind reversals and 15-day precipitation. Ocean currents and Ocean heat use the selected date’s current arrows. Remaining Water maps use the mean vector across the climate window. Opposing winds can cancel in this average. Arrow length increases with speed. Arrows are hidden below 0.5 mph for air and 0.01 mph for water.
- **Reversals** compare eight consecutive 45-day windows in the displayed reference year. Two mean winds of at least 2 mph separated by at least 120° count as a reversal. A gold **monsoon candidate** also requires at least 3 inches of liquid rain in the wetter window and at least three times the dry window’s rainfall. The buttons report 45-day liquid rainfall and average direction. The bars report 15-day precipitation including snow. Each local year can span multiple reference years.
- These thresholds are campaign choices. The [National Weather Service description of monsoons](https://forecast.weather.gov/glossary.php?word=MONSOON) explains the Earth analogy. A wet reversal in the Atlas can also arise when different wells heat up at different times. The classification does not establish a recurring annual monsoon or identify its cause.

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
| Surface wind | Local surface speed and direction in the selected 15-day interval |
| Wind reversals | Calm, no reversal, reversal, or monsoon candidate over the displayed 360 days |
| Ocean currents | Selected surface speed in mph with current direction |
| Ocean heat | Mean net heat delivered by currents in W/m² |
| Air heat | Mean net sensible and surface latent heat in W/m² |
| Moisture balance | Annual precipitation minus evapotranspiration in inches |
| Temperature change | Change in mean temperature from enabled exchanges in °F |

The seasonal CSV adds precipitation and the water equivalent of snowfall. The hex CSV includes annual precipitation and evapotranspiration over the entire hex, soil storage and runoff over dry land, peak discharge, mean bed change, wind settings and any applied river shaping. The map and chart always refer to individual samples. A hex average may span mountains, deserts and open sea. The seasonal CSV includes eastward and northward wind components, speed and downwind heading. The hex CSV records the model, speed setting, percentages affected by reversals and monsoon candidates, and the wind summary. In sun-driven mode the heading is the direction of the vector average and the speed is the average of the magnitudes. A variable heading can therefore accompany a high average speed. The seasonal CSV adds eastward and northward marine currents and current speed. The hex CSV reports precipitation minus evapotranspiration, net air heat, net ocean heat and the temperature change. Those are whole-hex averages, including zero ocean heat over land and lakes.

### How it works

1. **Surface circulation.** At each interval the model smooths ground temperatures twice over the mapped region. It clips extremes at −58°F and 122°F before smoothing so molten vents cannot dominate the map. Cooler air flows toward warmer areas, inspired by [sea-breeze convergence](https://forecast.weather.gov/glossary.php?word=Sea+Breeze). Land and water store different amounts of heat. Their temperature gradients can change direction as the suns move. Each pair of adjacent cells shares a flow across its border. The gradient response saturates with speed and terrain reduces cross-ridge flow. A common temperature field orders upwind cells ahead of downwind cells, allowing one transport pass per interval.
2. **Vapor transport.** Converging air rises and releases a fraction of its vapor. The model assumes dry return flow aloft. Air also sheds water when it cools or crosses rising terrain. Open edges extend the local wind gradient. Incoming humidity only supplies air entering the map. A value of zero isolates internal sources. In prescribed mode air moves across successive rows or columns, as in the [rain shadow experiment](https://www.nps.gov/jotr/learn/nature/deserts.htm). The humidity control applies to inflowing air at the original local temperature so that rain cannot amplify its own external vapor supply.
3. **Water on land.** Temperature and wind set a bounded evaporative demand. Open water feeds the air. Frozen water supplies no vapor. Rain and snow are partitioned between 30.2 and 35.6°F. Warm intervals melt accumulated snow. After immediate runoff, water fills the root zone and any excess drains away. Inspired by [FAO's soil water balance](https://www.fao.org/4/X0490E/x0490e0e.htm), the model limits plant water use to available soil moisture. Biomes respond to the fraction of demand met in growing conditions, 41–113°F. The thresholds and coefficients are worldbuilding choices.
4. **Time and cost.** Soil and snow receive 24 warm-up steps. With independent clocks, the water model samples one temperature per 45 days for the first 2,565 days, then all 24 thermal steps of the final year. The earlier samples use half-degree kelvin bins with bounded extremes. Shared clocks repeat the reference climate. Changing the observation day reuses cached atmospheric and water fields. Moving to a different reference year recomputes them. Changing the wind recomputes temperatures when either heat switch is on. Draft resolution is useful for quick comparisons. Short storms, brief thaws, and sub-grid channels remain unresolved.
5. **Drainage and rock.** A priority flood finds outlets and gives a downstream order on the four-neighbor grid. [Surface runoff](https://www.usgs.gov/water-science-school/science/surface-runoff-and-water-cycle) accumulates into mean discharges. Partly filled lakes trap inflow. Full lakes can spill. Discharge and slope set an illustrative incision rate. Sediment settles preferentially on low gradients, in lakes and at the sea. Water and sediment leaving the boundary are accounted for separately.

### How heat moves

The physical starting points are [wind-driven surface currents](https://oceanservice.noaa.gov/education/tutorial_currents/04currents2.html), [evaporation in dry moving air](https://www.fao.org/4/x0490e/x0490e04.htm) and [sensible and latent heat in the surface energy budget](https://science.nasa.gov/earth/earth-observatory/climate-and-earths-energy-budget/). The transport coefficients below are tunable approximations for the campaign.

1. Each interval begins with the original radiative temperature plus the energy anomaly carried from the previous interval. This temperature drives surface winds, evaporation and the liquid-water mask. Sun-driven heat transport uses the same signed flows across cell borders as the vapor model. Prescribed heat follows the chosen compass axis while vapor can also bend sideways. The radial **Solar heat carried** setting remains part of the original stellar calculation.
2. Air and ocean each carry heat through a forward pass and a matching return pass. Where surface flows converge, some air returns aloft or water returns at depth. Each link returns the mass it sent. The net sensible energy summed over the grid cancels separately for each medium. The surface exchanges heat over characteristic distances of 90 miles for air and 38 miles for water. The returns exchange heat more slowly, over 240 and 110 miles respectively.
3. Ocean links require two neighboring sea cells above freezing and below boiling with at least a meter of mixed water. Transport uses the shallower mixed layer and tapers below five meters. An interval exchanges at most 16% of the layer per link. Currents carry heat within fixed reservoirs. This simplified model omits tides, salinity, rotating gyres, persistent current momentum and deep ocean circulation.
4. Each millimeter of water moved carries 2.45 MJ/m² of latent energy. The surface model takes 20% of the net local effect, with condensation heating limited to 35 W/m². The budget tracks the rest aloft. This keeps strong convergence from unrealistically heating the ground. Incoming and outgoing vapor carry energy across the map boundary.
5. The local temperature correction accounts for heat storage, freezing and melting, and a linear approximation of radiative losses. Updated temperatures feed the next interval, climate means, seasonal access, ice, growing days and biome estimates. Older 45-day samples approximate the changes in long-term extremes. With seasons off, the temperature change shows the final adjustment under steady forcing. The coarser History survey omits these exchanges.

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

Run `node verify.cjs` from this directory. It loads the same model as the website using Node's standard library. Checks cover seeded geometry, large surveys, heat transport, terrain, water, routes, stellar evolution, formation rates, clock bounds, overlap, illumination, date-independent biomes, calm and converging winds, mirrored and rotated temperature gradients, sustained reversals, snow exclusion from monsoon detection, air and land water budgets, heat conservation, humidity feedback, ocean barriers and reversals, snow, river outlets, sediment transport and reversible terrain shaping. The original offline Atlas and its studies are preserved in the first Git commit.
