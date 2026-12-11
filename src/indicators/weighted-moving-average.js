/* Weighted Moving Average. Overlay. Works in Chart and StockChart.
 * { type: "wma", period: 20, source: "close" } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;

  window.TechnicalIndicators.register({
    type: "wma",
    name: "Weighted Moving Average",
    placement: "overlay",
    requiresOhlc: false,
    requiresVolume: false,
    defaults: { period: 20, source: "close" },
    integerParameters: ["period"],
    calculate: function(candles, parameters) {
      return { weightedMovingAverage: calculations.weightedMovingAverage(calculations.extractValues(candles, parameters.source), parameters.period) };
    },
    series: [
      { type: "line", output: "weightedMovingAverage", colorIndex: 0, label: function(parameters) { return "WMA (" + parameters.period + ")"; } }
    ]
  });
})(window);
