/* Bollinger Bands. Overlay. Works in Chart and StockChart.
 * { type: "bollinger", period: 20, standardDeviations: 2, source: "close" } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;

  window.TechnicalIndicators.register({
    type: "bollinger",
    name: "Bollinger Bands",
    placement: "overlay",
    requiresOhlc: false,
    requiresVolume: false,
    defaults: { period: 20, standardDeviations: 2, source: "close" },
    integerParameters: ["period"],
    calculate: function(candles, parameters) {
      return calculations.bollingerBands(calculations.extractValues(candles, parameters.source), parameters.period, parameters.standardDeviations);
    },
    series: [
      { type: "rangeArea", outputs: ["upperBand", "lowerBand"], colorIndex: 0, label: function(parameters) { return "Bollinger Bands (" + parameters.period + ", " + parameters.standardDeviations + ")"; } },
      { type: "line", output: "middleBand", colorIndex: 0, label: "Bollinger Middle", seriesOptions: { lineThickness: 1, lineDashType: "dash" } }
    ]
  });
})(window);
