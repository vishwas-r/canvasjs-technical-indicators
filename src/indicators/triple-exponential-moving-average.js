/* Triple Exponential Moving Average. Overlay. Works in Chart and StockChart.
 * { type: "tema", period: 20, source: "close" } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;

  window.TechnicalIndicators.register({
    type: "tema",
    name: "Triple Exponential Moving Average",
    placement: "overlay",
    requiresOhlc: false,
    requiresVolume: false,
    defaults: { period: 20, source: "close" },
    integerParameters: ["period"],
    calculate: function(candles, parameters) {
      var smoothingFactor = 2 / (parameters.period + 1);
      var firstEma = calculations.exponentialSmoothing(calculations.extractValues(candles, parameters.source), parameters.period, smoothingFactor);
      var secondEma = calculations.exponentialSmoothing(firstEma, parameters.period, smoothingFactor);
      var thirdEma = calculations.exponentialSmoothing(secondEma, parameters.period, smoothingFactor);
      var tripleExponentialMovingAverage = [];

      for(var i = 0; i < firstEma.length; i++) {
        if(isNullOrUndefined(firstEma[i]) || isNullOrUndefined(secondEma[i]) || isNullOrUndefined(thirdEma[i])) {
          tripleExponentialMovingAverage.push(null);
        } else {
          tripleExponentialMovingAverage.push(3 * firstEma[i] - 3 * secondEma[i] + thirdEma[i]);
        }
      }

      return { tripleExponentialMovingAverage: tripleExponentialMovingAverage };
    },
    series: [
      { type: "line", output: "tripleExponentialMovingAverage", colorIndex: 0, label: function(parameters) { return "TEMA (" + parameters.period + ")"; } }
    ]
  });
})(window);
