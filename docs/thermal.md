# Beneath the Sunwell

[Open the offline study](../studies/thermal.html) · [30 recorded cases](thermal-audit.json) · [Earlier rift experiment](rift.md)

## Corrected reference and the flat edge

The page now opens with a **10-mile diameter at 5,800 K**. The 52,212 TW source has 100 times the radiating area of the one-mile control at the same temperature. The [companion study](conduit.md) adds stellar aging, evolving wall geometry and comparisons of dim and bright cores held underground. The original 30 cases and screenshots below retain their original settings. Select **1 mi · old control** to reproduce the old reference.

During oscillation the original footprint assigned the same heat to eight 4 km layers and zero directly beneath them. The straight lower edge at 32 km (20 mi) came from this choice. **Moving source** samples the underground portion of a sinusoidal path at 128 phases on the standard grid. It traces light from the axis to a fixed shaft 10% wider than the star. The wall intersections set the relative depth weights. The same normalized radial distribution and total trapped energy are used for both profiles.

Switch **Shaft heating** between **Uniform to 32 km** and **Moving source** at the same diameter. The hard cutoff disappears. Broad regions can still have exactly the same color because cells saturate at 2,600 K and the mesh has finite resolution. In the 10-mile case the fraction of rock input exceeding that ceiling falls from 79.3% to 75.4%. Neither section can resolve the hottest interior. The [five new thermal runs](conduit-audit.json) include two 1,000-year waits at 150 km depth. The buried power setting applies to the end of the formation ramp, the entire wait and the ascent.

## Original one-mile experiment

**Use an initially hot mantle as the working hypothesis.** In these trials the deep interior can remain hot under a cold ocean. A one-mile star can trigger localized melting, but its heat input averaged over a 900-mile territory falls far short of the heat the ocean removes. Repeated births can keep a small area warmer between generations. The experiment covers 35 million years at most, so it cannot establish geological activity over billions of years.

## What the reference star does

The reference star is one mile in diameter at 5,800 K. It forms over four years, rises over one year, oscillates for 100,000 years and returns over one year. The rest of the five-million-year cycle is quiet. Its temperature stays at the specified mature value during ascent and oscillation. Both the star and the accelerated timescale are setting assumptions.

![The reference case at return, with absolute temperature at left and warming relative to the matching star-free column at right](thermal/return.png)

Depth increases downward. The shallow hot patch comes from the daily cycle. The deeper one records formation at 150 km depth. The two are joined by weaker heating from passage through the rock. The dashed line is 80 km deep.

![The same site at the end of the five-million-year cycle](thermal/cooled.png)

| Scenario | Liquid equivalent at last return | Deep warming at last return | Deep warming at end | Deep reach at end |
| --- | ---: | ---: | ---: | ---: |
| Hot background, one cycle | 232 km³ | 98°F | 49°F | 7.5 mi |
| Cold background, one cycle | 0.74 km³ | 99°F | 49°F | 7.5 mi |
| Hot, conduction only | 245 km³ | 98°F | 49°F | 7.5 mi |
| Hot, seven cycles | 7,528 km³ | 236°F | 176°F | 27.3 mi |
| Cold, seven cycles | 476 km³ | 261°F | 178°F | 27.3 mi |

Deep warming is the mean temperature difference in the central ring at depths of 80–200 km against a matching star-free column. Deep reach is the outer edge of the farthest ring at those depths with at least one cell warmed by 50 K (90°F). This is a diagnostic threshold, not a mantle boundary. Liquid equivalent sums cell volumes weighted by liquid fraction. It includes crust and mantle and does not measure erupted material. At the end of all five cases in the table, this liquid had frozen. In the hot single-cycle case the mantle accounted for 167 km³ at return. In the cold version all the first-cycle melt was shallow.

The warm start matters more for melting than for the size of the temperature increment. Even after seven births the cold central deep column averaged only 671 K, compared with 1,754 K for the hot start. A narrow hot patch can coexist with a much colder column average.

### Can this source maintain the whole region?

The reference emits 522 TW at full power. The total stellar energy delivered to rock is 214.36 ZJ per cycle (1 ZJ = 10²¹ J), equivalent to 13.01 years of full luminosity. Averaged over the entire five million years and the square of the 900-mile spacing, this gives **0.648 mW/m²**. The prescribed basal and internal sources together add 40 mW/m². During the first cycle an average of 56.85 mW/m² flows from hot rock into the ocean. The difference comes out of stored heat. The seven-cycle experiment also cools overall even as the central column warms.

[Davies and Davies](https://se.copernicus.org/articles/1/5/2010/se-1-5-2010.html) estimate Earth's total surface heat loss at 47 ± 2 TW. An illustrative 92 mW/m² over this territory would require around 1,848 full-power years per cycle from the reference star acting alone. Earth’s present loss is a comparison point. It does not specify the flux required to sustain convection in this world. For the same source, halving the nominal spacing to 450 miles quadrupled the mean power per unit area but left the modeled deep warming almost unchanged. There is no heat imported from other wells.

The earlier rift study supplied approximately 6.87 × 10²⁴ J per processed feeder before differentiation, 417 full-power years of this emitter or 4.25 years of the ten-mile solar analogue. That fixed energy was independent of class. No stellar energy is added to the old budget in this experiment. Coupling them will require explicit accounting for melting, extraction and loss.

## The solar-sized test

The full solar analogue is 10 miles wide at 5,772 K. All cases below have the same 100,000-year lifetime and spend 10% of the daily cycle underground. The default deposition radius is 24 km. The last row tests a much broader patch.

| Formation / transit in years | Shaft wall uptake | Energy offered to rock | Energy beyond model |
| --- | ---: | ---: | ---: |
| 4 / 1 | 0.1% | 21,025 ZJ | 79.1% |
| 0.04 / 0.01 | 0.1% | 16,210 ZJ | 85.7% |
| 4 / 1 | 0.001% | 5,026 ZJ | 47.9% |
| 0.04 / 0.01 | 0.001% | 210 ZJ | 0% |
| 4 / 1, radius 120 km | 0.1% | 21,025 ZJ | 3.5% |

The faster passage alone reduces the absolute excess from 16,630 to 13,886 ZJ. It leaves a larger *fraction* unresolved because shallow heating still dominates. The **G · brief, low uptake** preset changes both quantities. It demonstrates an energy sensitivity, not a physically verified means of venting the light.

![Solar analogue at return. The hottest cells reached the numerical temperature ceiling.](thermal/solar.png)

At 2,600 K the code stops adding enthalpy to a cell and records every additional joule separately. The affected cells can continue exchanging heat. The numerical ceiling is a model-validity warning, not a universal boiling temperature or a prediction that energy escaped into the atmosphere. Pressure, composition, vapor, displacement and eruption physics would decide its fate. A run with substantial excess cannot predict crater dimensions or actual melt volume. An unresolved output of zero still leaves the interior of the shaft below grid resolution.

## Physical assumptions and implementation

- **Initial state.** The [material model](../src/landscape/thermal/physics.mjs) uses an 8 km basaltic lid above dry mantle and a fixed 273.15 K water contact. A linear initial gradient reaches either 1,623 K or 473 K at 80 km. The initial gradient below this is 0.4 K/km. Half of the prescribed background power enters at the base, half is distributed uniformly by volume as a proxy for internal heating. The [USGS overview](https://pubs.usgs.gov/gip/dynamic/unanswered.html) discusses retained heat, radioactive decay and mantle motion. This experiment uses prescribed backgrounds and does not simulate the formation of the world.
- **Energy supply.** The [schedule](../src/landscape/thermal/forcing.mjs) uses πD²σT⁴. The formation ramp deposits half the mature power on average at depth. The ascent deposits full power along the rising path. The sinking remnant deposits 1% of that power. During daily motion the rock receives power × buried fraction × wall uptake, spread over the upper 32 km. Both fractions are adjustable. During the visible portion, integrating isotropic light over the horizontal disk gives an intercepted fraction of (1 − h/√(h² + R²))/2. Water absorbs 65% of that incident flux. All remaining radiation is booked as escaping the shaft or survey. How an underground emitter could lose so much power without heating the walls is a major physical uncertainty. Exposed rock, atmospheric heating and giant evolution remain separate [earlier experiments](third-generation.md).
- **Geometry.** [Annular cells](../src/landscape/thermal/grid.mjs) cover a 200 km deep cylinder with area equal to spacing squared. The axis and outer radial edge have zero flux. The 4 km core grid stretches radially beyond 120 km. Refinement halves each interval. An integrated radial Gaussian represents rapid redistribution by unresolved magma. Its 1/e radius is at least the stellar radius. The moving source uses a 12 km vertical scale and 16 or 32 passage samples. This is an imposed heat footprint. Solving the cavity and plume dynamics would be needed to predict that footprint.
- **Thermal transport.** The [solver](../src/landscape/thermal/transport.mjs) stores specific enthalpy relative to the initial column. Each shared face transports equal and opposite watts. Conductivity is 3.3 W/(m K), heat capacity is 1,000 J/(kg K) and latent heat is 400 kJ/kg. Crustal melting spans 1,253–1,473 K. The dry mantle solidus borrows the pressure polynomial from [Katz et al.](https://agupubs.onlinelibrary.wiley.com/doi/10.1029/2002GC000433) with a simplified linear 380 K melt interval. This is not the full petrological model. Cooling returns the same latent heat.
- **Mixing.** The effective viscosity varies with temperature through a 300 kJ/mol activation energy and weakens with melt fraction. A simplified [Rayleigh–Nusselt scaling](https://pmc.ncbi.nlm.nih.gov/articles/PMC4991929/) enhances vertical exchange for unstable gradients. It uses an assumed 80 km mixing length, a critical Rayleigh number of 1,000 and the stiffer of the two adjacent cells. Extra exchange is capped at 31 times the conductive coefficient. Adjacent molten cells also exchange heat laterally. This estimates heat transport without resolving velocity, mass advection, plume shapes or fault initiation.
- **Integration.** The [experiment](../src/landscape/thermal/model.mjs) advances the heated grid alongside a horizontally uniform unheated column with identical time steps. A heat-capacity bound controls explicit stepping. Results include accumulated heat flow through the 80 km section as an internal diagnostic. Only external transfers enter the balance. The CPU worker sends the maps once, so selecting a stage, diagnostic or zoom requires no new solve. One local Node run took about 0.34 seconds for the reference and 3.5 seconds for the finer grid. Runtime varies with both melting and machine load.

## Verification

The maximum relative heat residual over 30 cases was below 10⁻¹². The [tests](../tests/thermal.test.mjs) include analytical slab and radial diffusion, latent heat reversibility, symmetry, an unheated control, phase budgets, overflow, timing, and comparison to archived results. Halving the integration step changed reference liquid equivalent at return from 232 to 231 km³. Refining the grid changed it to 215 km³. These are a numerical sensitivity range, not a confidence interval. Deep warming at the end changed by less than 0.1°F. Small partial melts and reach near a cell boundary have greater uncertainty.

```sh
node scripts/thermal.mjs
node scripts/thermal.mjs --audit
npm run build:landscape
npm run check
npm test
node scripts/test-thermal-browser.cjs
```

**Follow-up.** The [passage experiment](conduit.md) tests the energy cost of opening the shaft and tracks direct radiation. The next unresolved processes are pressure support, secondary radiation, magma and gas transport. Coupling those transfers to the rift and ocean models will be important for evaluating long-term tectonics.
