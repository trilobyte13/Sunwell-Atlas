# After the third sun

[Open the offline survey](../studies/third-generation.html) · [Inspect the old mantle](../studies/third-generation.html#roots) · [Surface heating](../studies/third-generation.html#heat) · [Numerical results](third-audit.json)

## Do these look like continents?

**They look like large volcanic islands and young continental fragments. The interiors are too smooth and too high for the model to establish how a mature continent would look.** The fracture-guided case is the better starting point for the next experiment. It produces broader bays, intervening lowlands and ridges with a shared orientation. Repeatedly routing melt along the same directions can also create suspiciously parallel peninsulas.

![Two maps of seed 49, with a more deeply indented coastline and an elongated ridge on the right](coasts/coasts-49.png)

Both maps use the same initial relief, ocean volume and birth catalog. A centrally concentrated patch hosts three groups of twelve sources each. Each delivers material for 1 Myr. Consecutive starts within a group are 2 Myr apart. The groups begin at 0, 64 and 188 Myr, and the final view is at 511 Myr, 300 Myr after the last pulse. This controlled arrangement avoids simultaneous neighboring stars. It also favors one dominant island. Realistic spacing statistics, multiple nebulae and evolving stellar populations remain open.

### Six paired visual checks

Each seed links to its captured map pair. The figures compare the compactness of the largest landmass, measured as 4π × area / perimeter². Perimeter uses a four-direction Crofton estimate on the native grid. Lower values indicate a longer boundary for the same area. A long oval can also have low compactness, so the score alone cannot establish realism.

| Seed | Radial | Fractures | What the maps show |
| --- | ---: | ---: | --- |
| [48](coasts/coasts-48.png) | 0.66 | 0.53 | Round core and small eastern spur. The guided case develops separate ridges and a small southwestern island. |
| [49](coasts/coasts-49.png) | 0.50 | 0.30 | The western gulf and elevated spine in the guided case look promising. The eastern connection is narrow enough to retest at higher resolution. |
| [50](coasts/coasts-50.png) | 0.57 | 0.38 | The northeastern hook is more distinct. The broad central summit lacks valleys and the expected breakdown of its flanks. |
| [51](coasts/coasts-51.png) | 0.33 | 0.26 | A separate southwestern island joins the main block via a narrow peninsula. The parallel bays fit a shared structure but the highland is extreme. |
| [52](coasts/coasts-52.png) | 0.43 | 0.38 | Several similar eastward fingers expose the repeated use of one regional fracture direction. |
| [53](coasts/coasts-53.png) | 0.40 | 0.43 | The guided case actually becomes more compact. Both retain a conspicuously smooth central massif. |

Across the six paired runs, average compactness fell from 0.48 to 0.38 while mean exposed area changed from 212,700 to 214,967 mi². The guided cases put about 99% of their land in one connected body. That result depends on the chosen birth density. These are comparisons between hypotheses and have no calibrated Earth target. A 10-mile cell cannot resolve most estuaries or small islands. At seed 48, changing to 5-mile cells changed guided land from 206,900 to 206,700 mi² and compactness from about 0.53 to 0.52. Finer detail remains important for the narrowest connections.

**Height correction.** The original loading convention assumes water above the added rock. In the cooled regional survey the actual freeboard and sea shift scale by (ρ_mantle − ρ_water) / ρ_mantle, about 0.697. Water depths remain unchanged. Applying this local isostatic correction reduced the largest surveyed peak from 18.15 to 12.65 km without moving the shoreline. The controlled three-pulse experiment retains the original submerged convention for compatibility with the [first study](stellar-results.md). Several high plateaus remain implausible after long cooling. The calculations omit gravitational spreading, sediment redistribution, ordinary erosion and long-term lithospheric deformation.

## Does old mantle survive?

The second experiment is independent of the regional shape survey. The first two feeders reuse the old center at 0 and 40 Myr. After 100 Myr of quiet, a third starts 75 miles east. With the default 30% local shortening, the six branches at seed 48 give the following results after another 300 Myr of cooling.

| Third pulse | Shortening | Old mass surviving | Largest strong root before (mi²) | After (mi²) |
| --- | ---: | ---: | ---: | ---: |
| None | 0% | 100% | 1,953 | 1,953 |
| Active | 0% | 70.9% | 1,953 | 8,125 |
| Stripping disabled | 0% | 100% | 1,953 | 18,750 |
| None | 30% | 100% | 8,594 | 8,594 |
| Active | 30% | 67.3% | 8,594 | 11,094 |
| Stripping disabled | 30% | 100% | 8,594 | 18,594 |

Moving the third feeder from directly over the old center to 150 miles away increased survival from about 64% to 82% in the shortened case. The maximum area of strong mantle and survival of original material describe different outcomes. The expanding root can contain substantial replacement material. At 384 cells across, the default final strong area was about 11,055 mi². Halving the active time step left the 192-cell count unchanged.

The [shortening operation](../src/origins/evolution/shortening.mjs) remaps the old root, its stiffened fraction and its inherited tracer north–south by overlap of deformed cell intervals. The specified strain peaks near the core, tapers to zero at the edges and preserves total mantle mass. It is imposed halfway through the quiet interval. The crust is decoupled. [Work on cratonic root thickening](https://www.sciencedirect.com/science/article/pii/S0040195116305959) motivates testing compression. Our contraction rate and direction are hypotheses. No resolved force or plate motion currently drives them.

The largest connected root uses the same screening thresholds as the first study, including 40 km of retained depleted material. This is a proxy for a strong foundation. A realistic mechanical stability calculation would need much more information about temperature, stress, composition and depth.

## What can starlight do to the rock?

The [shallow thermal model](../src/origins/evolution/exposure.mjs) illuminates an idealized dry basalt surface with a 100,000-year solar analogue. Diameter and temperature set intrinsic power. Height affects irradiance only. The center stays 200 miles high or rises enough to keep the photosphere 5 miles clear. A constant 65% of the arriving radiation is absorbed in the reference experiment. A 260 K background and 0.95 emissivity set radiative cooling. This is an exposure stress test. Daily occultation, seasons, atmosphere and water screening require their own treatment.

| First giant diameter factor | Time at each giant peak | Distance to onset of melting | Deepest melt front at center | Maximum liquid equivalent at center |
| --- | ---: | ---: | ---: | ---: |
| 10× | 100 yr | 73 mi | 24 m | 3 m |
| 20× | 10 yr | 253 mi | 59 m | 28 m |
| 20× | 100 yr | 253 mi | 93 m | 62 m |
| 20× | 1,000 yr | 253 mi | 221 m | 162 m |
| 30× | 100 yr | 359 mi | 127 m | 93 m |

The radius describes hypothetical exposed rock on an unobstructed plane. In the default compressed branch, all 21,797 mi² exposed at peak activity cross the onset of melting somewhere at the surface. Temperatures can be destructive far beyond the melt front. The 100× and 256× stress tests reach temperatures at which vapor loss matters. Quantitative melt volumes there are especially uncertain.

**The depth and the radius respond differently.** In this experiment the brief giant peak heats the surface quickly, while a longer peak allows heat to penetrate farther. The deepest front includes partially molten rock. Liquid equivalent weights each layer by melt fraction. The high-temperature stages were assigned durations for sensitivity testing. The second giant can be hotter locally than the first. No claim about real giant dwell times follows from these results.

The column solves transient conduction with latent heat, surface reradiation and an insulated deep boundary. A [USGS basalt cooling study](https://pubs.usgs.gov/pp/0935c/report.pdf) gives a 980 °C solidus for Alae lava. The experimental interval of 1,253–1,473 K uses this as the lower anchor. Conductivity of 2.6 W/(m K), heat capacity of 1,000 J/(kg K), density of 2,850 kg/m³ and latent heat of 350 kJ/kg are scenario values. Heat budgets for radiation and the deep feeder are independent. The regional comparison measures the fully cooled bed and includes no permanent transport of surface melt.

**What is actually coupled.** In the three-pulse study each exposure uses the dry mask at the end of emplacement, held fixed through a stellar track. The final hot column expands by integrated thermal strain, reaching about 40 m at the reference center, and the basin water level is recomputed. After cooling this expansion disappears. Melt is tracked in place. Future flow could fill valleys and move coastlines. Cooling fractures and hydrothermal alteration could change later erosion and permeability. Steam could shield the bed or redistribute heat. The present study cannot predict ocean loss, caldera excavation, atmospheric escape or the survival of structures in a specific location.

## Reproduce

The following commands use the project's existing dependencies. The [saved audit](third-audit.json) contains the numerical comparisons.

```sh
node scripts/third-generation.mjs --seed 48 --offset 75 --shortening 0.30 --expansion 20 --peakYears 100
node scripts/third-generation.mjs --province --seed 49 --width 384
node scripts/third-generation.mjs --province --seed 49 --width 384 --radial
node scripts/third-generation.mjs --audit
npm run build:stellar
npm run check
npm test
node scripts/test-third-browser.cjs
```

The audit writes JSON to standard output. The browser test optionally captures comparison images when THIRD_SCREEN names an existing directory. The study uses CPU workers, precomputed radial thermal profiles and analytical cooling between pulses. A GPU implementation can be compared with these deterministic controls in a later phase.

**Next priority.** Let overthickened crust spread under gravity. Route sediment through river basins and test its effect on loading, coastlines and sea level. Repeat the same six catalogs with these changes before tuning the number or distribution of births. Under those same controls, compare permanent movement of surface melt against simple in-place cooling.
