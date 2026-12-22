# A winter coast

[Open the offline study](../studies/climate.html) · [Recorded experiments](climate-audit.json) · [Light during burial](season.md) · [Source](../src/landscape/climate)

A ship can return to a sunlit harbor and find the ice still thickening. Around the reference G star the lowest land temperature arrives roughly four weeks after the sun first peeks over the rim. The seasonal lag matters for provisioning. First light can be a poor date to reopen a mountain pass.

## Try these comparisons

1. Start with **Coastal plain** at **900 mi** around a G star. The land cools to about 2°F during nearly 80 days of continuous night. Its annual low is −6°F. Compare **Inland plain**, **Shallow sea** and **Deep mixing** at the same distance.
2. Select **Coastal plain**, then star **F** and **Run climate**. At 1,061 miles, the open ocean keeps the surrounding land above freezing throughout the reference year. Change **Year** to 720 days to test how far the stored heat lasts.
3. Set the minimum continuous night and annual temperature range under **Which sites fit?**. The choices update immediately. Click the distance chart or use **Extra site** to test gaps between the standard samples.

![A G coast reaches its annual low after daylight returns](climate/coast.png)

## How much difference can the sea make?

Each row uses the same 10-mile, 5,800 K G star, observer 900 miles from its center, 24-hour day, 360-day year, 150% seasonal swing and 150 km basin radius. Each gets 79.98 days at or below 0.1 lux with the disk fully hidden. Temperatures are estimates for the local land and air column. Sea depth here means the layer participating in seasonal heat exchange.

| Surroundings | Low in the longest night | Annual range | Maximum ice |
|---|---:|---:|---:|
| Inland, no sea | −40°F | −45 to 116°F | — |
| 70% sea, 10 m mixed layer | −24°F | −29 to 79°F | 2.25 m |
| 70% sea, 50 m mixed layer | 2°F | −6 to 60°F | 1.59 m |
| 70% sea, 150 m mixed layer | 7°F | 4 to 56°F | 1.12 m |

The model distributes that sea fraction throughout every ring. This is a comparison between regional environments. It cannot resolve the distance inland at which coastal moderation wears off.

For the 50 m example, increasing the year from 90 to 360 to 720 days stretches continuous darkness from about 20 to 80 to 158 days. The annual low drops from 24°F to −6°F to −27°F. The 2,922-day year with a 256-hour day reaches about 640 days of darkness and −63°F. The largest cycles stress the assumed fixed basin and water supply.

## A milder long night

![At 1,061 miles from an F star, land and water remain above freezing through a 74-day night](climate/bright.png)

The F star gives 73.98 days of continuous darkness at 1,061 miles. Land falls to about 45°F during the night and 37°F roughly 28 days after sunrise. The annual high is 91°F. The ocean stays open. This is a promising setting for winter navigation and a harvest stored before the long dark. Plant growth, food supply and human comfort need separate checks.

The default screen asks for at least 30 continuous days of darkness and an annual range within 0–104°F. It excludes a boiling sea, annual land or water drift of at least 1 K, and a net annual ice change of at least 10 cm. These are editable temperature and duration preferences plus diagnostic checks. A passing sample is a candidate for more detailed work.

| Mature star | Basin radius | Passing distances in the standard coastal experiment |
|---|---:|---|
| M | 25 km | None sampled |
| K | 66 km | None sampled |
| G | 150 km | None sampled. The 150 m mixed layer gives matches at 890, 895 and 900 miles. |
| F | 245 km | 1,061, 1,102, 1,143 and 1,184 miles |

The distances are individual samples. Gaps can contain additional sites. The M and K results are particularly sensitive to using the same atmospheric mixing coefficient and absorption length for much smaller stars. Optical depth alone changes the K outcome. With a vertical optical depth of 0.2 in place of 0.1, several K sites qualify. The absolute glow and heat transport are uncertain.

## Can a port stay open through five months of darkness?

Choose **F star · Winter harbor**. Keep the observer at 1,061 miles. The year is now 720 days long and the mixed layer reaches down 150 m. The site spends about 146 consecutive days under the 0.1 lux limit. Its coldest week comes well after sunrise.

![The liquid sea buffers the long dark season. The dot marks the lowest annual temperature.](climate/harbor.png)

| Same F coast and 720-day year | Low during the night | Annual low | Annual high | Peak ice |
|---|---:|---:|---:|---:|
| 50 m mixed layer | 20°F | 3°F | 104°F | 1.00 m |
| 150 m mixed layer | 46°F | 37°F | 89°F | 0 |
| 150 m, double resolution | 45°F | 38°F | 88°F | 0 |
| 150 m, 24 prior cycles | 45°F | 37°F | 88°F | 0 |
| 150 m, no basin radiation absorbed | 20°F | 7°F | 74°F | 0.13 m |

The final three rows are additional single runs. Reproduce each by changing one setting on **Winter harbor**. The 50 m run reaches 104.03°F before rounding, so the 104°F screen excludes it. In the standard 150 m run the low arrives 50 days after sunrise. In the finer run it arrives 55 days after sunrise.

## What matters most?

The fate of the heat from the basin matters far more than another decimal place of numerical precision. At 900 miles around the G star, reducing atmospheric capture from 10% to zero shifts the modeled annual low from −6°F to −55°F. Increasing capture to 20% raises it to 18°F. Turning off only the 0.5 W/m² background flux changes the annual low by less than 1°F. The air can deliver energy picked up much closer to the well, even where the local deposition is small.

All 39 recorded cases close their climate energy budgets to a relative residual below 3 × 10⁻¹². The standard and double runs agree on which sampled sites pass the default screen for all four stellar classes. These checks address numerical errors. The physically important unknowns include how much basin radiation escapes, how the plume couples to air, and how far that air transports heat before losing it.

## How the energy balance works

The approach follows [seasonal energy balance models](https://iopscience.iop.org/article/10.1088/0004-637X/721/2/1295) and takes its simplified ice state from [Eisenman and Wettlaufer](https://eisenman.ucsd.edu/papers/Eisenman-Wettlaufer-2009.pdf). These are precedents for the method. A Sunwell has no observed terrestrial equivalent.

- **Light and time.** The active basin runs for one prior year, then one measured year. The [seasonal model](season.md) supplies the finite disk contacts, opening and closing vent, lake temperatures and plume. One run supplies the same emissions to every station. Night is the longest uninterrupted interval below the selected light threshold, including equality, within the longest full burial. Every time step checks light, including short interruptions. Sky scattering uses the previous study's optical resolution. The unmodified G case reproduces the earlier results at both 500 and 1,000 miles.
- **Unequal rings.** The flat domain extends from the rim to at least 12,000 km. Radius defaults to 150 km times the square root of stellar power relative to G, rounded to a kilometer with a 25 km floor. The same scaling sets the sample distances. Optical observations start at three basin radii. For positive height, the power in each ring is the difference between the solid angles of its two edges times stellar power divided by 4π. The basin already accounts for the inner disk. Direct heating uses the stellar center approximation near contact. A buried star supplies heat through the basin. Visible lux never substitutes for watts.
- **Basin and basal heat.** By default 10% of bolometric lake and plume radiation enters the air outside the rim. Deposition per square meter falls exponentially with a 150 km length and is normalized by ring area. This choice tests a possible atmospheric absorption budget. It is separate from 0.5 W/m² of background heat through the ground. The remainder of the basin radiation and the heat carried out as rock vapor leave the regional calculation. The optical scattering model is separate from this bolometric partition.
- **Land and atmosphere.** An Earthlike background air column contributes 10.3 MJ/m²/K of heat capacity and the land fraction contributes 5.25 MJ/m²/K per land area. Effective reflectivities are 0.31 for land, 0.27 for open water and up to 0.61 for ice. Outgoing infrared is εσT⁴ with default ε = 0.61, about 238 W/m² at 288 K, close to the [Earth energy budget](https://science.nasa.gov/earth/earth-observatory/climate-and-earths-energy-budget/). This coefficient represents greenhouse retention in aggregate. It is held fixed as temperature changes.
- **Transport.** Neighboring rings exchange atmospheric heat by radial diffusion with a default coefficient of 0.1 km²/s. Each face transfers equal and opposite power. The implicit solve uses insulated boundaries. Exchange between local land and air and the sea surface is 18 W/m²/K per sea area. These are scenario choices. There is no directional wind field or explicit ocean current.
- **Sea and ice.** Each meter of mixed depth adds 4.1 MJ/m²/K per sea area. After reaching 32°F the ocean stores further losses as ice, with density 917 kg/m³ and latent heat 334 kJ/kg. The ice skin balances conduction with radiation and air exchange, capped at melting. The plotted water temperature is for liquid underneath. The model omits salinity, snow, currents beneath the ice and finite seabed depth. Above the boiling limit, surplus energy leaves as steam and water is replenished. Such sites are flagged.
- **Prior cycles.** The climate repeats the same measured forcing for 12 prior cycles by default. This keeps heat and ice between years and avoids recomputing the stellar trajectory. It holds the phase of the daily cycle fixed at the year boundary even for noncommensurate periods. The basin is not depleted anew over all of those cycles. Deeply frozen regions may continue accumulating ice. The table reports drift over the final year.
- **Numerics.** The thermal step is no longer than three hours, one twelfth of the local day or one sixty-fourth of the year. Light is integrated more frequently, with explicit disk contacts. Annual extrema use every thermal step. Temperatures at night boundaries are interpolated. Doubling resolution halves the thermal and regular light steps and doubles the number of climate and magma rings. Display sampling preserves temperature extrema.

The calculations omit neighboring stars, mountain shadows, clouds, precipitation, vegetation and feedback from ocean evaporation into the greenhouse effect. Treat extreme temperatures and ice growth as warnings about the chosen assumptions. The study runs independently of Atlas world generation.

## Reproduction

Run these commands in the project root. The first accepts an optional JSON settings object. The second regenerates the recorded scenarios.

```sh
node scripts/climate.mjs
node scripts/climate.mjs --audit
npm run build:landscape
npm run check
npm test
node scripts/test-climate-browser.cjs
```
