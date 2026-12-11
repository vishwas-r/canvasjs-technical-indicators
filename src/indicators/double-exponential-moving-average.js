/* Double Exponential Moving Average. Overlay. Works in Chart and StockChart.
 * { type: "dema", period: 20, source: "close" } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;

  window.TechnicalIndicators.register({
    type: "dema",
    name: "Double Exponential Moving Average",
    placement: "overlay",
    requiresOhlc: false,
    requiresVolume: false,
    defaults: { period: 20, source: "close" },
    integerParameters: ["period"],
    calculate: function(candles, parameters) {
      var smoothingFactor = 2 / (parameters.period + 1);
      var firstEma = calculations.exponentialSmoothing(calculations.extractValues(candles, parameters.source), parameters.period, smoothingFactor);
      var secondEma = calculations.exponentialSmoothing(firstEma, parameters.period, smoothingFactor);
      var doubleExponentialMovingAverage = [];

      for(var i = 0; i < firstEma.length; i++) {
        if(isNullOrUndefined(firstEma[i]) || isNullOrUndefined(secondEma[i])) {
          doubleExponentialMovingAverage.push(null);
        } else {
          doubleExponentialMovingAverage.push(2 * firstEma[i] - secondEma[i]);
        }
      }

      return { doubleExponentialMovingAverage: doubleExponentialMovingAverage };
    },
    series: [
      { type: "line", output: "doubleExponentialMovingAverage", colorIndex: 0, label: function(parameters) { return "DEMA (" + parameters.period + ")"; } }
    ]
  });
})(window);
