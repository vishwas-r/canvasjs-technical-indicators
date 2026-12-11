/* Smoothed Moving Average. Overlay. Works in Chart and StockChart.
 * { type: "smma", period: 14, source: "close" } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;

  window.TechnicalIndicators.register({
    type: "smma",
    name: "Smoothed Moving Average",
    placement: "overlay",
    requiresOhlc: false,
    requiresVolume: false,
    defaults: { period: 14, source: "close" },
    integerParameters: ["period"],
    calculate: function(candles, parameters) {
      return { smoothedMovingAverage: calculations.exponentialSmoothing(calculations.extractValues(candles, parameters.source), parameters.period, 1 / parameters.period) };
    },
    series: [
      { type: "line", output: "smoothedMovingAverage", colorIndex: 0, label: function(parameters) { return "SMMA (" + parameters.period + ")"; } }
    ]
  });
})(window);
