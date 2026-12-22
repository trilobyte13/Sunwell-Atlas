# Winter below the rim

Continue to [A winter coast](climate.md) for the climate of an isolated well. It uses the same hidden-disk light calculation to compare long nights against land temperatures and sea ice.

[Open the interactive study](../studies/season.html) · [Recorded runs](season-audit.json) · [Single descent](descent.md) · [Magma and vapor](magma.md)

The star keeps burning through winter. Once the whole disk slips below the horizon, its energy can still reach the plain by way of glowing magma, hot vapor and scattered light. A community might go months without seeing its sun and still have its darkest nights in autumn.

Start with **Seasonal burial**. The rust stripe marks when the local disk is entirely below the rim. The blue stripe marks intervals when all disks are out of sight and the combined horizontal illuminance is at or below the chosen limit. The default 0.1 lux is a useful [moonlight comparison](https://academic.oup.com/astrogeo/article/58/1/1.31/2938119). Change it under **Circulation, eruption and atmospheric light**. Each reported interval is continuous. Several short nights never count as one long night.

![A full year at 500 miles. The longest hidden interval lies between the two clusters of short nights.](season/winter.png)

## How long does winter last?

The reference sun is a mature G star, 10 miles across at 5,800 K, turning 32 km below the rim of a 300 km wide basin. Its day lasts 24 hours and its seasonal swing is 150%. Each run includes a prior year to let heat accumulate. Times in days refer to 24 hours. The table measures the longest continuous period with the entire disk below the rim.

| Experiment | Year in days | Hidden in days | Midwinter light at 500 mi |
|---|---:|---:|---:|
| Days below | 12 | 3.82 | 0.82 lux |
| Weeks below | 45 | 9.99 | 2.45 lux |
| Custom year of 90 days | 90 | 19.99 | 2.89 lux |
| Seasonal burial | 360 | 79.99 | 3.23 lux |
| Months below | 720 | 158.00 | 3.39 lux |

In all five cases the glow stays above 0.1 lux throughout the longest burial. In the 360-day run the minimum is about 2.99 lux during those 80 days. The longest dark interval elsewhere in that year lasts 8 hours 20 minutes. Early in the cold season the sun can set behind a lake that has had time to cool during the preceding long summer days. By midwinter the star is heating the lake around the clock.

## A second calendar can break the night

Change **Experiment**, press **Run season** and select **Longest burial**. The local star follows exactly the same trajectory in these examples. The third column measures darkness only during its approximately 80-day absence.

| Experiment | Other light sources | Longest uninterrupted night in that burial |
|---|---|---:|
| Seasonal burial at 500 mi | Local basin and sky | 0 |
| Distant plain at 1,000 mi | Local basin and sky | 79.99 days |
| Aligned winters at 1,000 mi | M star 900 mi away, same day and year | 79.99 days |
| Offset winters at 1,000 mi | M star 900 mi away, 36 h day, 420 d year, winter 35 d later | 59.49 days |
| Opposite winters at 1,000 mi | M star 900 mi away in its summer | 0 |
| Three suns at 1,000 mi | M and K stars with separate seasons | 2.20 days |

![In the offset case a sequence of faint red dwarf sunrises interrupts the first part of the local winter.](season/offset.png)

The M star can break a dark interval even when the spike looks small. A disk peeking above the observer's horizon ends the interval regardless of brightness. A 9° ridge along the bearing of the opposite-season M star reduces midwinter light from 37.2 to 16.7 lux. The bright sky is still visible in this approximation. Each table entry covers one local year. With unequal periods the following winter may look different.

## What heats the basin?

The default G star emits 5.22 × 10¹⁶ W. About 3.61 × 10²³ J enters the basin during the 80-day absence. The inner ring reaches the model's boiling point of about 5,581°F while the rim is around 2,118°F at midwinter. At 500 miles the lake contributes 3.085 lux and the plume 0.146 lux. This spatial concentration of heat explains why the earlier [single descent](descent.md) with an evenly lit surface can be much darker.

| Lateral mixing speed | Midwinter light at 500 mi | Rock vaporized in one 360-day year |
|---|---:|---:|
| 0 m/s | 5.39 lux | 8,995 km³ |
| 0.1 m/s | 3.23 lux | 1,893 km³ |
| 3 m/s | 0.37 lux | 0 km³ |

Volumes are dense rock equivalent. The zero at high mixing speed means no ring hit the boiling limit. Evaporation below boiling is omitted. The 0.1 m/s choice takes its order of magnitude from [observations of convection at Erta Ale](https://www.sciencedirect.com/science/article/pii/S0377027304003737). Transport across a 300 km basin is an extrapolation. Using the fast setting tests the consequence of efficient lateral transport.

The standard basin starts 250 m below its rim and never overflows in the measured year. **Shallow freeboard** starts just 5 m below the rim with no prior year. Displacement and thermal expansion drive about 1,961 km³ over the lip in that first year. This is an estimate of potential export. The calculation does not predict the shape or runout of lava flows.

## Reproducing the calculation

- **Clocks.** Each well has an 8–256 hour day and a 1–2,922 Earth-day year longer than its own day. Time zero is local midwinter and local noon. The signed daylight margin is `1 − 4|u − round(u)| − A cos(2πt/Y − φ)`, with `u` the time in local days minus the noon offset, `Y` the year, `A` the swing divided by 100 and `φ` the winter offset. A positive offset moves that event later. Setting swing to zero gives daily dips. When swing exceeds 100%, even noon can be below the rim. A finite disk may still show its upper limb.
- **Trajectory.** Clamp the margin to [−1, 1]. Below the rim the center follows a quarter sine to the chosen depth. Above the rim a cubic reaches the class height with the same slope at the crossing. This extends the Atlas daylight rule into a prescribed trajectory. The height can stay at its limit when the clocks reinforce each other. The model does not solve for the forces that drive this motion.
- **Energy.** An open mouth lets an upward cone escape. Once the top of the sphere is under mobile melt, the modeled wake closes at a fraction of the gravitational inflow speed. Overhead light is distributed by the solid angle of each ring. Buried power passes through a hot reservoir with a rise time of turn depth divided by upflow speed, about 8.9 hours by default. A fraction feeds the plume directly. Heat is never reset at dawn or at a seasonal turn.
- **Rock.** The 24 or 48 equal-width rings exchange enthalpy across shared faces using an implicit radial diffusion solve. Effective diffusivity is lateral speed times the smaller of 10 km and one tenth of basin radius, scaled by the adjacent liquid fraction. The initial active layer is 1,500 m thick at 1,500 K. It can freeze, remelt, expand, spill and boil. A deep reserve replaces removed material at the starting enthalpy. The surface level tracks the cumulative volume removed. The [magma study](magma.md) supplies the boiling relation. The model assigns 0.5% exposed area to a solid lid, rising linearly to full exposure at complete melting.
- **Light.** By default 0.1% of buried power and 1% of the vapor energy emerge through a 2,200 K plume at 10 km with a 15-minute lag. Each ring's light is computed at its own temperature. The observer receives direct disk light, lake and plume light and single atmospheric scattering. Neighbor horizon angles screen direct stellar light only. Background light is additive. Lux measures visible illumination. Habitability, surface temperature and plant growth require separate estimates.
- **Timing.** Day and season extrema split the motion into monotone sections. Solving for disk contacts preserves flashes shorter than a normal time step. The normal maximum step is the smallest of 30 minutes, 1/72 of the shortest day and 1/256 of the local year. The interval statistics use every step and stop at the year boundaries. The full-year chart groups samples for display and preserves the midwinter week in detail.

## How much confidence to put in the result

Doubling time resolution and ring count changes default midwinter light from 3.23 to 3.18 lux and annual vapor from 1,893 to 1,929 km³. The extreme case has a 256-hour day, a 2,922-day year and a 1,000-mile observer. It gives 639.98 days hidden and 639.92 days dark. Doubling both resolutions changes the dark interval by 15 minutes. Relative energy imbalance stays below 2 × 10⁻¹¹ across the recorded runs. Those checks establish numerical consistency within the assumptions.

The largest physical uncertainties are the area over which hot material resurfaces and how much light crosses a steam or silicate cloud. The model assumes fixed basin geometry, a deep melt supply and a simple closure law. It omits pressure-driven eruptions, waves, plume chemistry, condensation, multiple scattering and neighboring stars heating one another's basins. A largely frozen basin, particularly around the M star, makes repeated passage through the lid questionable. The indicated distances are examples for a flat plain in a prescribed atmosphere. They should not be used as universal settlement boundaries.

The [source](../src/landscape/season) and [tests](../tests/season.test.mjs) run independently of the world generator. Run the following commands from the project root. The first command accepts an optional JSON settings object. The second regenerates the comparison file.

```sh
node scripts/season.mjs
node scripts/season.mjs --audit
npm run build:landscape
npm run check
npm test
node scripts/test-season-browser.cjs
```
