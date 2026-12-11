/* Hull Moving Average. Overlay. Works in Chart and StockChart.
 * { type: "hma", period: 20, source: "close" } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;

  window.TechnicalIndicators.register({
    type: "hma",
    name: "Hull Moving Average",
    placement: "overlay",
    requiresOhlc: false,
    requiresVolume: false,
    defaults: { period: 20, source: "close" },
    integerParameters: ["period"],
    calculate: function(candles, parameters) {
      var sourceValues = calculations.extractValues(candles, parameters.source);
      var halfPeriod = Math.max(1, Math.floor(parameters.period / 2));
      var sqrtPeriod = Math.max(1, Math.floor(Math.sqrt(parameters.period)));
      var halfWeighted = calculations.weightedMovingAverage(sourceValues, halfPeriod);
      var fullWeighted = calculations.weightedMovingAverage(sourceValues, parameters.period);
      var differenceSeries = [];

      for(var i = 0; i < sourceValues.length; i++) {
        if(isNullOrUndefined(halfWeighted[i]) || isNullOrUndefined(fullWeighted[i])) {
          differenceSeries.push(null);
        } else {
          differenceSeries.push(2 * halfWeighted[i] - fullWeighted[i]);
        }
      }

      return { hullMovingAverage: calculations.weightedMovingAverage(differenceSeries, sqrtPeriod) };
    },
    series: [
      { type: "line", output: "hullMovingAverage", colorIndex: 0, label: function(parameters) { return "HMA (" + parameters.period + ")"; } }
    ]
  });
})(window);
