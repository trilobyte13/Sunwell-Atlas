# Clouds above the well

[Open the offline comparison](../studies/column.html) · [Handoff](HANDOFF.md) · [24 recorded runs](column-audit.json) · [Earlier outflow test](plume.md)

## What the night depends on

A coast can spend months without seeing the star. Whether it gets dark enough to see a night sky depends on where the glow escapes. A dark screen cuts the light reaching the ground. A luminous cloud high above a flat plane can instead redirect light into the observer's sky. Measurements on Earth also show that [clouds can either darken or brighten skies](https://www.nature.com/articles/srep08409), though terrestrial measurements cannot calibrate this geometry.

The comparison keeps the same two isolated sites as the [winter study](climate.md). Both reference calculations use the same incoming humidity, 20 m/s horizontal outflow and a 16 km imposed ascent. The light limit is 0.1 lux. The original clear-air durations were reproduced to within a second.

| Quantity | F winter harbor | G coast |
|---|---:|---:|
| Distance and local year | 1,061 miles · 720 days | 900 miles · 360 days |
| Longest clear-air night during burial | 145.98 days | 79.98 days |
| Midwinter light with no new cloud | 0.0958 lux | 0.0922 lux |
| Midwinter light with attenuation only | 0.0284 lux | 0.0109 lux |
| Full isotropic scattering scenario | 20.49 lux | 15.95 lux |
| Fraction of scattering response needed to reach 0.1 lux at midwinter | 0.35% | 0.56% |
| First condensation level at midwinter | 15.5 km | 15.5 km |
| Suspended water equivalent at midwinter | 0.49 kg/m² | 0.86 kg/m² |
| Suspended minerals at midwinter | 0.012 kg/m² | 0.0044 kg/m² |
| Annual range of the land and air column | 42–91°F | 7–65°F |
| Peak sea ice | 0 m | 1.06 m |

The full isotropic case is a deliberately generous visibility test. It is especially unreliable in a thick cloud. The quoted percentages are **fractions of the calculated added illuminance**. The star's total luminosity and the cloud's transmission are separate quantities. For a site with attenuation-only illuminance A and full isotropic illuminance B, the slider uses A + f(B − A). The 0.35% starting value explores the F threshold. It has no special physical status. Each duration is recomputed from individual light samples, so a brief flash can split a long night.

**The transition is narrow.** At 0.30% of the modeled scattered response, the F harbor gets about 146 uninterrupted dark days in both reference and double-resolution runs. At 0.40%, it gets none in either run. At 0.35%, the two runs give 75 and 146 days. The G coast keeps about 80 days at 0.50%, drops to 20 or 30 at 0.60%, and gets none at 0.75%. The intermediate durations are highly sensitive to numerical resolution. Do not choose a canonical night length from the middle of these transitions.

## What the heat calculation changes

The preceding experiment imposed a 50 K excess temperature for the whole outward pressure layer. This study solves for a heated reservoir. Half the outward mass comes through the heated inlet, with the other half entrained during ascent. The resulting midwinter excess at the base reaches 176 K for F and 175 K for G. Those temperatures depend on the assumed mass flux, cooling and source area. The new warmer results should be compared against the old model as competing assumptions.

| Annual share of energy entering heated air | F harbor | G coast |
|---|---:|---:|
| Exported to regional climate | 75.6% | 83.5% |
| Returned locally | 21.4% | 14.5% |
| Net radiative loss | 2.9% | 2.0% |

During complete burial, heat exported to the regional climate is equivalent to 12.69% of the F basin's radiated energy and 13.97% of the G basin's. The denominators differ from the table. The delivered heat includes a small separate mineral contribution. The F port stays open in the reference run. Weakening the absorption depth from 0.1 to 0.03 lowers the F annual minimum to 26°F. Faster return of heat to the basin lowers it to 33°F. Removing net radiative cooling alone raises it by less than 1°F.

## Where confidence runs out

**Cloud formation is marginal at the assumed top.** At midwinter the reference air first condenses within the last kilometer of ascent. The same imposed profile stopped at 12 km would produce no new water condensate on that ascent. Slowing horizontal outflow to 10 m/s heats each kilogram more, and removes midwinter water condensation even at 16 km. A cloud of mineral particles can remain. The model has no dynamical reason to pick 16 km. It records when a parcel first becomes colder than its environment and continues the imposed rise. Such cases need a momentum and buoyancy calculation.

**The water supply is a major constraint.** Over the full repeating year, condensate production per basin area is about 143 m of water equivalent for F and 117 m for G. The cold input stream continuously supplies moisture. Removal from the modeled cloud includes drift and local fallout. This gross turnover cannot predict how much rain or fresh water reaches the harbor. The water source, evaporation cost, rain shadow, ice formation and recycling need to be modeled before using this to assign biomes.

**The optical bounds do not resolve the actual sky.** At midwinter the reference effective transport depths are about 11 and 20. A single redirected component cannot resolve repeated scattering inside those clouds. Grazing light, the edge of a cloud, its vertical thickness, nearby clouds and gaps can dominate. The hot 10 km emission stays visible as an independent component by assumption. A cloud between it and the observer could suppress that contribution as well. The visible sensitivity control is one-way and leaves the heat balance unchanged.

## Implementation and checks

- [Source sampler](../src/landscape/column/source.mjs) reuses the active basin, daily corners, finite disk crossings and stellar history. It records lake radiation, shaft lumens, hot plume and nonradiative vapor exhaust separately. The visible light calculation is confined to the longest complete burial.
- [Air model](../src/landscape/column/air.mjs) uses a heat store with capacity equal to basin area times 300 hPa divided by gravity times dry-air heat capacity. The implicit temperature step balances the [earlier grey absorption calculation](plume.md), outward sensible heat, 12-hour local return and net thermal radiation at emissivity 0.8 relative to 298 K. One prior repeated source year initializes storage. The default entrained share of mineral exhaust mass and residual energy is 0.1%. The rest stays outside the exported budget. Immediate mineral condensation in mixed air is assumed. The hot source's plume-light share has already been subtracted.
- The parcel cools by g dz / cₚ as it rises. It mixes with equal increments of surrounding air at successively lower hydrostatic pressures. Its inlet water mixing ratio is 12 g/kg. Entrained air gets drier with altitude. At saturation it releases latent heat and drops condensate from the moving parcel, conserving cₚT + Lq during adjustment. This follows a simplified [moist ascent calculation](https://www.atmos.albany.edu/facstaff/brose/classes/atm320-thermodynamics/2023/notebooks/moist-processes.html). Vapor, suspended mass and removed mass are tracked separately. Cold condensate uses a liquid-equivalent approximation even where ice is likely. Latent energy from incoming air is not credited a second time as new heat from the well.
- [Cloud optics](../src/landscape/column/light.mjs) uses a 600 s removal time, a 10 µm radius, and an optical depth 3W/(2ρr) for mass path W. See the [water-cloud relation](https://atmosphere-imager.gsfc.nasa.gov/sites/default/files/ModAtmo/Platnick%20%282000%29.pdf#page=11). Spherical mineral particles use the same geometric approximation. Single-scattering albedo and asymmetry parameters are assumed to be 0.999 and 0.85 for water, 0.90 and 0.70 for rock. The screen removes the forward lobe before partitioning transmitted, absorbed and redirected light. Water height follows the condensate mass moment. The effective mineral height is rise speed times lifetime capped at 16 km. The observer receives light through the earlier atmospheric response at each height.
- [Seasonal replay](../src/landscape/column/study.mjs) uses the existing regional heat solver, radial deposition and twelve prior cycles. The double-resolution test halves climate and light steps, doubles radial resolution and changes 32 vertical levels to 64. F land lows shift from 42.2°F to 43.0°F and G from 6.9°F to 5.2°F. G maximum ice increases from 1.06 m to 1.24 m. The first condensation level moves to 15 km in both cases. Those changes and the optical sensitivity matter far more than the small numerical residuals.

From the repository root, run the following in order to refresh the calculations and offline report.

```sh
node scripts/column.mjs
node scripts/column-report.mjs
node --test tests/column.test.mjs tests/plume.test.mjs tests/climate.test.mjs
node scripts/test-column-browser.cjs
```

The report embeds its results and needs no server. The main Atlas and earlier interactive studies are unchanged.
