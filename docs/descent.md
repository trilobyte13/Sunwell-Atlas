# When the sun sinks

[Open the study](../studies/descent.html) · [22 experiments across four mature stellar classes](descent-audit.json) · [Earlier basin study](magma.md)

Start with **Long immersion**, press **Run**, then **Play cycle**. The bright disk in the cutaway shows the physical location of the star through the rock. The chart shows what reaches someone standing on the plain. Try **Long · hot spots** and **Long · bright plume** without changing the star. The motion and the time the disk is hidden are identical across all three runs.

## A conditional route to night

The mature G example is a 10-mile, 5,800 K sphere. Its luminosity stays at 52,212 TW. Its center turns 32 km below the rim. The observer is 500 miles from the axis on level terrain. The working definition of night requires both a hidden disk and horizontal illumination at or below 0.1 lux. This is comparable to bright moonlight [as discussed by Kyba and colleagues](https://academic.oup.com/astrogeo/article/58/1/1.31/2938119). A brighter local definition of night gives different durations.

| Experiment | Basin diameter | Center below rim | Disk hidden | Light at low turn with closure | Night with closure | Night if vent stays open |
|---|---:|---:|---:|---:|---:|---:|
| Narrow basin | 50 km | 10% | 2.14 h | 0.494 lux | 0 h | 0 h |
| Wider basin | 120 km | 10% | 2.14 h | 0.062 lux | 2.07 h | 0 h |
| Long immersion | 300 km | 40% | 8.54 h | 0.065 lux | 8.40 h | 0 h |
| Long with heat on 25% of the area | 300 km | 40% | 8.54 h | 0.502 lux | 0 h | 0 h |
| Long with 1% of captured power in the plume | 300 km | 40% | 8.54 h | 0.521 lux | 0 h | 0 h |

![Long immersion showing the light curves with a sealed and an open wake](descent/long.png)

The star is completely hidden for 8 hours 33 minutes. In this geometry magma has had enough time to close above it for about 8 hours 24 minutes. At the bottom of the dip the model allocates 0.014 lux to the lake and 0.051 lux to a hot plume. A completely clear passage through the entire mouth produces 10.6 lux at the same instant. The difference is scattered light from the upward cone. Even at the low turn the margin to the chosen threshold is only 0.035 lux. Adding 0.05 lux of continuous background reduces the qualifying interval to about 15 minutes.

At 300 miles, the same long descent produces 0.624 lux at the low turn. At 1,000 miles it produces 0.0025 lux. These values model the local Sunwell alone. Climate, living conditions and the position of other suns have yet to be checked at those distances. The atmosphere is a major uncertainty. Changing vertical optical depth from 0.1 to 0.05 reduces the calculated dark interval to about 12 minutes. The longer, clearer paths transmit more low-angle light in this single-scattering calculation.

![The same star under a smaller opening with a hotter glowing surface](descent/narrow.png)

## What the descent does to the well

A sphere that excludes liquid displaces 2,182 km³ when fully submerged. That is a large disturbance even if the same liquid flows back on every ascent.

- With a 25 km radius and the surface initially 250 m below the rim, the first passage sends about 1,692 km³ over the rim in the slow-flow limit. As the star leaves, the liquid falls to roughly 1.11 km below the rim. Without fresh supply the second cycle has no further static overflow. Refilling 25 m before the next passage produces about 49 km³ of new overflow. Splash, tides, waves and vapor can carry additional material.
- With a 150 km radius the same displacement raises a level surface by only 31 m. The static calculation gives no spill. The local disturbance could still be severe because the surface takes time to adjust across such a large basin.
- In the long descent, hydrostatic pressure at the center reaches about 842 MPa. Pushing the displaced liquid aside takes approximately 1.84 × 10²¹ J of work against buoyancy. Reversal can return that work in the ideal limit. An illustrative drag law dissipates about 2.3 × 10¹⁷ J per cycle. The unknown stellar mass and driving mechanism determine the actual force and energy requirements.
- The study assumes a liquid-excluding sphere and a liquid basin. A luminous region permeable to matter would give a different displacement and drag calculation. If the star cannot clear the mouth or bed, the study reports the collision. It never dims or silently shrinks the star.

[The trajectory and volume code](../src/landscape/descent/motion.mjs) uses two cubic arcs with a shared speed through the rim. Speed vanishes at both turning points. Time below the rim refers to the center. The top takes longer to disappear and reappears sooner. The exposed volume follows the spherical cap law V = πh²(r − h/3). Each instant solves for a common liquid level with conservation of volume. The animation shows the second passage. Extent and refilling are held fixed between passages apart from overflow.

The closure calculation allows magma to move inward at a fraction of √(2gd), with d the depth of liquid over the top of the star. Starting when the sphere is completely immersed, it integrates this speed until liquid can cross one stellar radius. The default fraction is 0.5. A symmetric interval is reserved for reopening on ascent. This is a timescale check motivated by the physics of [cavity closure behind spheres entering liquid](https://thales.mit.edu/bush/wp-content/uploads/2012/04/Aristoff-PoF.pdf). It does not establish that a kilometer-scale vapor cavity would actually close. Heat, gas supply, pressure waves and fluid motion could sustain a vent. The open comparison is the extreme where rays have access to the entire aperture. It uses the same liquid displacement for comparison and omits the extra volume of an extended gas cavity.

## The heat has to go somewhere

The long G descent captures about 1.59 × 10²¹ J per cycle while the stellar disk is hidden. A plume receives 0.1% by default, with a 15-minute exponential response, 2,200 K color temperature and 10 km effective emission height. The response starts in a periodic state and conserves energy over the cycle. These parameters are hypotheses. The steady surface temperature is obtained from remaining mean power divided by the radiating area, emissivity 0.95 and the Stefan–Boltzmann constant, to the one-quarter power.

The 300 km diameter lake would have to radiate at an effective 1,483 K (2,210°F) over its whole area. The cumulative difference between heat arrival and steady rejection translates to about 54 m of mixed melt for a 100 K temperature swing using the project's 2,700 kg/m³ and 1,000 J/(kg K). That estimate addresses storage alone. Heat still has to travel outward from the central passage. With a quarter of the area radiating, the effective temperature rises to 2,097 K and the required mixed layer to about 215 m. The hotter region emits a much larger fraction of its power in visible light.

The thermal ledger includes only light emitted during full occultation. It omits irradiation before and after, mechanical losses, geological heat, pressure-dependent chemistry and continuing heating by older stars. The surface is limited to the earlier study's one-atmosphere boiling estimate. The panel reports any power that requires another outlet or an additional heat source. **Fixed temperature** lets you check the cost of holding a cooler lake. The energy test is deliberately favorable to darkness.

For the same wide geometry the M and K cases have low effective temperatures, 473 and 994 K. That favors a solid lid, so their nominal dark durations assume liquid can still flow around the star beneath a disrupted crust. The F case has enough residual light to exceed the threshold even with closure. The mature class comparison holds geometry fixed. The stage selector also tests young and late stars against the chosen well. Large giants often cannot descend.

## How light reaches the plain

[The optical calculation](../src/landscape/descent/light.mjs) integrates Planck spectra against the [CIE photopic response](https://www.cie.co.at/datatable/cie-spectral-luminous-efficiency-photopic-vision) sampled every 10 nm. It uses lux as a reproducible engineering comparison. Dark-adapted human perception differs, particularly for very red sources.

The direct-light chart integrates the projected disk in strips and attenuates each ray using an exponential atmosphere. During complete occultation the light on the ground comes from the following sources.

- **Open shaft.** A centered isotropic source at depth d emits through a circular opening of radius R. The escape fraction is (1 − d/√(d²+R²))/2. The far-field angular calculation represents this cone at the rim. When sealed, its contribution is zero.
- **Lake.** The projected surface radiates diffusely upward. A person level with the rim receives its light through scattering. The approximation places its far-field emission at the well axis. A spatially extended lake can change the illumination, especially near the well.
- **Plume.** A point above the rim emits in all directions, with a direct and a scattered component. The plume's color and power share are independent assumptions. The radiation escaping from the well has been subtracted before assigning heat to the lake and plume.
- **Background.** A fixed input can represent other suns, ambient sky glow or both. There is no automatic neighboring star.

The atmosphere has an 8 km density scale height and one selectable grey optical depth. The [Rayleigh phase function](https://wdc.dlr.de/C3S_312b_Lot2/Assessment/GHG/ATBD/C3S2_312a_Lot2_D-WP1_ATBD-2023-GHG_ANNEX-B_v7.1b.pdf#page=22) is 3(1 + cos²θ)/(16π). The calculation integrates over solid angle and path length from each end of the path, splitting the volume at the vertical bisector. Both legs have exponential attenuation. Numerical integration stops at 14 scale heights or eight observer distances. Multiple scattering, clouds, terrain, atmospheric refraction, wavelength-dependent extinction and light from outlying ejecta are absent. Additional scattering could brighten the sky substantially. The current numbers are conditional comparisons, with no guaranteed threshold distance.

## Verification and next experiment

[The 88 recorded class runs](descent-audit.json) include shallow turns, altered atmospheric depth, no closure, partial background light, different cycle lengths, heat concentration and two finer numerical runs. For the long G case, doubling phase and optical resolution changes low-turn illumination from about 0.06478 to 0.06485 lux. The effect of brightening the plume is much larger. The relative hidden-light energy residual across the runs is below 10⁻¹³. [Tests](../tests/descent.test.mjs) cover trajectory continuity, volume conservation, occultation, scattering limits, pressure-related geometry, periodic heat release and numerical sensitivity.

Continue to [Winter below the rim](season.md) for a radial heat model with delayed upwelling, lateral mixing, vapor loss and neighboring suns. It follows the heat through daily dips and prolonged seasonal burial. Pressure and the stability of the molten seal remain open questions. The main Atlas world generation remains unchanged.

```sh
node scripts/descent.mjs
node scripts/descent.mjs --audit
npm run build:landscape
npm run check
npm test
node scripts/test-descent-browser.cjs
```

The first command accepts a JSON options object and prints a single selected star's results. The audit command regenerates the four-class comparison file. The browser study runs offline in a worker.
