# The magma beneath a Sunwell

**Follow-up.** [When the sun sinks](descent.md) explores a different trajectory that carries the luminous star below the rim and into liquid magma. [Open the descent study](../studies/descent.html) to compare darkness, displaced volume and heat storage.

[Open the offline experiment](../studies/magma.html) · [Recorded comparisons](magma-audit.json) · [Earlier open shaft](conduit.md)

**Working interpretation.** A connected, partly molten rock column can feed a basin whose surface crusts over between close passes. A load-bearing matrix carries the stress that the melt cannot support. During a hot pass the crust can remelt, then evaporate. The surface can rise early in a star's life and subside after the feeder drains.

This tests an alternative to a deep empty Sunwell. The star turns **above** the rim. The old underground trajectory remains in its own study. Without obscuration, the new trajectory leaves a luminous star visible from a flat unobstructed plain. It does not explain the setting's dark nights. The oscillation itself, emergence and final descent are prescribed or outside the model. No changes have been made to terrain generation.

## Try a close pass

Select **G**, **Mature**, then compare **32 km clearance** with **1 km clearance**. Run the comparison after changing a setting. Choose the closest 10% of the cycle to inspect the pulse. In both cases the star is 10 miles across at 5,800 K. Clearance is measured from the bottom of the star to the rim.

![Mature G reference with a 32 km closest clearance](magma/mature.png)

A 24-hour day with 32 km clearance gives about 94 minutes with some surface melt. The average surface of the modeled opening peaks near 4,121°F. It loses rock to evaporation even below the atmospheric boiling point.

![Close pass for the same mature G star](magma/close.png)

At 1 km clearance, the same source reaches the modeled one-atmosphere boiling point for roughly nine minutes. Extra energy at the plateau produces vapor. By this age maintaining the same footprint already requires extreme amounts of replacement rock. Interpret this chart as the flux over a hypothetical surviving opening.

## What reaches the rim?

Each example starts with a dry, exposed depression 250 m deep. Its original diameter is 1.1 times the young star's diameter. A 32 km feeder holds a 15% mobile melt fraction. The stellar histories and heights come from [A Sunwell through time](conduit.md). The 32 km clearance is an independent test height chosen to bracket the close and high passes. It has no necessary connection to feeder depth. All figures below are rounded to dense rock equivalent km³ using 2,700 kg/m³. No condensed rock is returned locally in this conservative loss case.

| Class | Fresh supply | Recirculated | Vaporized | Wall material needed | Excess at rim | Estimated molten part of excess |
|---|---:|---:|---:|---:|---:|---:|
| M | 89 | 505 | 0.001 | 0 | 85 | 0 |
| K | 451 | 2,544 | 119 | 0 | 424 | 15 |
| G | 909 | 5,017 | 1,445 | 866 | 805 | 34 |
| F | 1,515 | 8,382 | 15,478 | 14,339 | 1,177 | 42 |

**Fresh supply is the only new mass from depth.** Recirculation moves heat and returns the same mass. Wall infill moves existing rock. The vapor leaving the footprint could condense elsewhere. Rim excess is the amount that cannot fit in the fixed depression. Some could uplift the crust, solidify, flow out or intrude into neighboring rock. The molten portion weights each increment of excess by the average surface liquid fraction for that cycle. A zero for M means this approximation finds a cold lid when the basin fills. A dike could still erupt through it.

Early excess and later erosion can coexist. In the G case about 4.4% of the initial mobile melt remains by 41,000 years. The surface falls as evaporation overtakes fresh supply. By late main sequence the model calls for wall material. One possible donor ring for G would extend to 12.8 km from the center if excavated through the full limiting depth. F requires an entire feeder volume of wall infill by roughly year 40,000 of 45,000. A fixed footprint becomes hard to defend well before such a large replacement. The application flags that threshold and continues to show the implied demand.

## What controls the result?

| G experiment | Vaporized over life (km³) | Required wall infill (km³) | Estimated molten rim excess (km³) |
|---|---:|---:|---:|
| 1 km clearance | 646,830 | 645,447 | 0 |
| 32 km clearance | 1,445 | 866 | 34 |
| 100 km clearance | 15 | 0 | 10 |
| 32 km with a slower turn | 8,801 | 8,148 | 140 |
| 32 km with 90% local fallout | 1,445 | 0 | 35 |
| 32 km with no connected melt | 1,445 | 970 | 0 |

The 1 km case reaches the wall supply warning within the first few thousand years. The large lifetime total is an extrapolation. Moving the star higher reduces erosion but can also suppress surface melting. Returning 90% of the condensate to the same basin illustrates the importance of transport. The two fallout cases bound a choice about where material lands. Local fallout cools outside the energy calculation before returning. The climate and downwind deposits have yet to be modeled.

## Mechanical model

The [feeder calculation](../src/landscape/magma/feeder.mjs) compares rock overburden and melt pressure. For the reference feeder, 8 km of basalt over 24 km of denser rock gives 1,001 MPa at the bottom. A full column of melt to the rim supplies 848 MPa. The resulting 153 MPa buoyant pressure difference drives a Darcy flow. The reference head assumes a connection to the rim and ignores transient changes in the level of the pool. The model tracks the work required to raise new melt separately from surface heating. The magma and hot matrix begin with a finite thermal inventory.

An open wall is screened against twice the unsupported rock pressure using a 150 MPa illustrative strength. That gives a maximum exposed vertical section of about 2.68 km. When drawdown exceeds the limit, local material fills the deficit immediately. The deep initial void preset tests this limiting case before the first cycle. This approximation cannot predict fractures, earthquakes or a particular stable caldera shape. The [USGS study of reservoir failure at Kīlauea](https://pubs.usgs.gov/publication/70211343) documents the link between magma withdrawal and collapse on Earth.

The reference effective permeability is 10⁻⁸ m² and viscosity is 50 Pa·s. This represents a permeable feeder with connected flow paths. [Miller and colleagues](https://www.sciencedirect.com/science/article/abs/pii/S0012821X13007000) find a strong dependence on melt fraction and grain size. Their fine-grained samples have much lower permeabilities. The test uses cubic dependence on remaining melt and should be calibrated separately. For initial mobile thickness S and initial speed u = k ΔP / (μ H), remaining thickness is S / √(1 + 2ut/S). The solver uses exact differences to integrate fresh supply.

[Bidirectional magma transport](https://www.sciencedirect.com/science/article/pii/S0012821X14007833) motivates separating circulation and extraction. A cooling flow transfers sensible heat between fresh magma at 1,600 K and a return flow at or above liquidus. Speed decreases with the available melt and the square root of the temperature difference. Exchange is also bounded by the associated mass of hot matrix per unit extracted melt, with an assumed 127 K cooling allowance. These are scenario limits. Neither a continuously replenished deep plume nor a self-consistent solidification front is included.

For any interval, the closing void plus fresh input, slump and local condensate must equal the starting void plus vapor removed and material exported across the rim. The gross vapor term includes the material that returns. The projected central area stays fixed, so the model reports required flank erosion without adding that area to the light receiver.

## Heat and vapor

The [surface calculation](../src/landscape/magma/surface.mjs) averages incident power across a circular opening. For luminosity L, center height h, aperture radius r and distance d = √(h² + r²), mean irradiance is L / [2πd(d + h)]. This integrates the solid angle of the aperture. The hot surface is treated as one mixed layer over that area. The approach misses radial hot spots, shadows and extra sidewall area in a deepening depression.

- A brisk trajectory has center height √(h₀² cos²θ + h₁² sin²θ) from minimum to maximum. The slower alternative uses h₀ + (h₁ − h₀)(1 − cosθ). Both have zero velocity at the turning points. Near the minimum the solver takes finer phase steps.
- A 10 cm effective layer stores sensible and latent heat. The basalt melting interval is 1,253–1,473 K. [Measurements of lava heat loss](https://agupubs.onlinelibrary.wiley.com/doi/10.1029/2005JB003800) motivate the scenario emissivity of 0.95. Conduction uses a half-space diffusion length growing from one year of exposure. It represents a heat sink into cooler substrate without evolving a full geotherm.
- The equilibrium pressure uses the [bulk silicate Earth fit in equation 7](https://academic.oup.com/mnras/article/503/3/3297/6146083). At 3,000 K it gives about 18 kPa. The fit reaches one atmosphere at about 3,356 K. The estimate depends on composition and redox state, as illustrated by [VapoRock](https://iopscience.iop.org/article/10.3847/1538-4357/acbcc7). Trace loss far below the liquid range is an extrapolation.
- Evaporation uses a swept gas layer with a prescribed removal speed and 40 g/mol representative vapor. Once boiling starts, the residual heat vaporizes additional rock. Each kilogram pays for replacement material heated from the cold reference, melting, and a nominal 17 MJ/kg for vaporization, an order of magnitude used in [silicate vapor studies](https://doi.org/10.1002/2017JE005333). That energy travels with the plume. Its later release is outside the surface budget.
- The mass per unit area in the plume rises with vapor production and falls by horizontal transport over one aperture radius. The optical depth uses the airborne mass already present at the start of each bin. A grey layer absorbs and re-emits equally in both directions. For transmittance τ and emissivity ε the effective net radiative factor is ε(1 + τ)/[2 − (1 − ε)(1 − τ)]. There is no arbitrary disposal of reflected light. A real cloud can have different visible and infrared opacities. The opacity, residence time and fallout fraction remain large uncertainties.
- The surface solve is implicit in temperature and iterates to a periodic day at each sampled stellar age. Aging advances by midpoint integration between recorded phases. Each cycle pays separately for energy in changing surface enthalpy, conduction, moving magma, plume escape and outgoing radiation. The atmosphere is held at one atmosphere, with no water cover, winds beyond the specified transport, or pressure waves.

## Verification

The [reproducible audit](magma-audit.json) covers 19 scenarios for all four stellar histories. Across these 76 runs, relative lifetime heat and mass residuals were below 10⁻¹². Doubling phase resolution changes G vapor removal from 1,445 to 1,484 km³ and molten rim excess from 33.6 to 33.4 km³. Doubling age resolution changes each by less than 0.1%. The finer phase grid touches the G boiling threshold briefly where the coarse grid misses it. F moves from about 37 to 41 aggregate years of boiling. These comparisons measure numerical sensitivity, with much greater physical uncertainty in vapor removal and cold material replacement.

The [unit tests](../tests/magma.test.mjs) exercise pressure, the finite source, mass conservation, radiation limits, analytic advection, time integration, difficult convergence cases and the recorded controls. The browser test uses an offline page and checks controls, plots, cancellation and a phone-sized viewport.

```sh
node scripts/magma.mjs
node scripts/magma.mjs --audit
npm run build:landscape
npm run check
npm test
node scripts/test-magma-browser.cjs
```

The first command accepts a JSON settings object as its first argument. The audit regenerates the comparison file. The next useful calculation would distribute light and moving rock across radial rings, allowing a retreating wall and wider catchment. Track cooled condensate landing on the flanks before using these volumes as inputs to continental growth.
