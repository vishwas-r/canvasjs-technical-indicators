/* Accumulation / Distribution. Pane. Works only in StockChart. Needs OHLC and volume.
 * { type: "ad", paneHeight: 120 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;

  window.TechnicalIndicators.register({
    type: "ad",
    name: "Accumulation / Distribution",
    placement: "pane",
    requiresOhlc: true,
    requiresVolume: true,
    defaults: {},
    calculate: function(candles) {
      return { accumulationDistribution: calculations.accumulationDistribution(candles) };
    },
    series: [
      { type: "line", output: "accumulationDistribution", colorIndex: 0, label: "Accumulation / Distribution" }
    ]
  });
})(window);
