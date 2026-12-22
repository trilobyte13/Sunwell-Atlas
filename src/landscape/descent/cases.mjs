export const presets=Object.freeze({
  reference:{},
  wider:{radiusKm:60},
  long:{radiusKm:150,belowPct:40},
  patchy:{radiusKm:150,belowPct:40,areaPct:25},
  bright:{radiusKm:150,belowPct:40,plumePct:1},
  cool:{thermal:'fixed'},
  near:{distanceMi:300},
  far:{distanceMi:1000}
});
