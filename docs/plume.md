# Heat above the Sunwell

[Project handoff](HANDOFF.md) · [Winter harbor controls](../studies/climate.html) · [16 site replays](plume-audit.json)

**The harbor can stay open even if its shores freeze.** At the F star, a trial 20 m/s outflow leaves a minimum land temperature of 35°F. Halving that speed drops the minimum to 27°F. In both calculations the ocean stays open. The G coast retains ice even with the fastest outflow tested. These comparisons use the original 146-day and 80-day nights. The investigation isolates the thermal effect and leaves the optical calculation alone.

## What the 10% assumption requires

At Winter harbor the modeled lake and plume together radiate an average of 65.46 petawatts during burial. The previous regional heat assignment would require 6.55 PW. An idealized 300 hPa outward layer moving at 20 m/s, 50 K warmer than the return flow, can carry 4.73 PW across the 245 km rim. That is about **7.23%** of winter radiation. In this case the air absorbs more energy than that layer can carry out.

In this geometry, supplying 10% by this route even at peak radiation would require both a grey absorption depth of at least 0.056 and approximately 28.5 m/s of sustained rim outflow at peak, with no losses in transit. For the 150 km G basin, the corresponding speed is 27.3 m/s. These are calculated requirements under the chosen pressure and temperature differences. They do not establish which winds a well generates. A flow with double the temperature difference can carry the same energy at half the speed.

## Comparison across two coasts

The F case is the winter harbor at 1,061 miles, 720-day year and 150 m mixed layer. The G case uses 900 miles, 360 days and 50 m. Both have 70% ocean. Shares are fractions of the combined lake and plume radiation routed into the surrounding region during burial. Land lows cover the full year.

| Trial | Thermal depth | Speed | F winter share | F low | G winter share | G low | G peak ice |
|---|---:|---:|---:|---:|---:|---:|---:|
| Original assignment | — | — | 10% | 37°F | 10% | −6°F | 1.59 m |
| Weak absorption | 0.03 | 20 m/s | 5.60% | 29°F | 5.60% | −21°F | 2.09 m |
| Slow | 0.10 | 10 m/s | 3.61% | 27°F | 4.03% | −22°F | 2.07 m |
| Middle | 0.10 | 20 m/s | 7.23% | 35°F | 8.07% | −8°F | 1.58 m |
| Fast | 0.10 | 40 m/s | 14.45% | 47°F | 15.88% | 10°F | 0.95 m |
| Strong | 0.10 | 80 m/s | 16.74% | 50°F | 16.74% | 12°F | 0.91 m |
| More absorption | 0.30 | 20 m/s | 7.23% | 37°F | 8.07% | −3°F | 1.39 m |
| 100 K excess | 0.10 | 20 m/s | 14.45% | 47°F | 15.88% | 10°F | 0.95 m |

Increasing absorption from 0.10 to 0.30 at 20 m/s changes the F winter supply very little because the flow already reaches capacity. Yet the annual low rises. Additional heat arrives outside winter, when the source is weaker and more of the absorbed energy fits through the same outflow. The same mechanism makes the old constant 10% a misleading year-round approximation. For the middle F case the annual fraction is 9.24% while the dark season gets 7.23%.

## Method

The [earlier climate experiment](climate.md) took a constant 10% of emitted basin radiation and distributed it outside the rim. Here the climate forcing is generated once at 100% for each reference well. For each thermal step the experiment replaces that input with the amount routed outward. The original regional decay length of 150 km, surface exchange, greenhouse factor, weather-free sky and stellar motion remain fixed. The first row for each site restores 10% and checks the temperatures and ice against the archive.

1. **Absorption.** For vertical absorption optical depth τ and upward direction cosine μ, the transmitted fraction is exp(−τ/μ). Integrating a diffuse emitter gives an absorbed fraction of 2∫₀¹ μ [1 − exp(−τ/μ)] dμ. The script uses 256 angular samples. This is a grey, plane-parallel approximation to [Beer–Lambert attenuation](https://www2.atmos.umd.edu/~rjs/class/spr2015/lectures/ACC_2015_lecture10_class.pdf#page=13). It groups lake and plume radiation into one effective upward source. It omits wavelength dependence, finite plume edges and scattering. These thermal depths are trial values independent of the atmospheric optical depth used for visible light.
2. **Rim transport.** An outward layer of pressure thickness Δp carries mass at 2πR U Δp/g kg/s through a cylinder of radius R. Its outward sensible heat relative to the compensating return flow is that mass rate times cₚ ΔT. The calculation uses [dry-air cₚ of 1,004.6 J/kg/K and g of 9.80665 m/s²](https://osdata.gdex.ucar.edu/web/datasets/d625000/docs/jra-25_model_constants.html). Speeds, temperature excess and pressure thickness are scenario inputs. The entire circumference participates. Partial outflow sectors would decrease this capacity in direct proportion to their coverage.
3. **Accounting.** Outward supply is the smaller of absorption and rim transport capacity. Unabsorbed radiation and the remaining absorbed energy are recorded separately. The calculation assigns no further regional heating to either. No vapor latent heat, stored hot rock, or direct starlight is added again. The winter fraction is weighted by radiated energy during complete burial, including fractional steps at the two boundaries. The estimate assumes immediate delivery and no losses beyond the rim before deposition.
4. **Interpretation.** This is a limit on one proposed route. Radiative cooling, recirculation, wind shear and high-altitude escape can all reduce delivery. Direct radiation absorbed outside the rim, condensing vapor and moisture transport could supply other routes. The sensitivity cases do not predict a wind speed or determine actual opacity. Neither the calculated light nor night duration changes in these runs.

## Reproduce

Run `node scripts/plume.mjs` to regenerate [the comparison data](plume-audit.json), then `node --test tests/plume.test.mjs`. The [diagnostic module](../src/landscape/climate/plume.mjs) is isolated from the website. Its comparison columns use percentages, °F and meters of ice. In the JSON file the settings use capture 100 to expose the full source to the routing function. The actual shares are recorded with each run.

## Next test

Start with the air and rock vapor directly above the lake. Give the column finite thermal storage and calculate radiative loss, recirculation and condensation before coupling the escaping air to a downwind column. Allow the plume's visible extinction and emission to vary with its particles. Repeat both site comparisons and report where the night itself changes. Keep the current cases as controls.
