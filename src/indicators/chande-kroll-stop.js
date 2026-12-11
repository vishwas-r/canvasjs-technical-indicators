/* Chande Kroll Stop. Overlay. Works in Chart and StockChart. Needs OHLC data.
 * { type: "chandekroll", period: 10, atrMultiplier: 1, stopLength: 9 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;
  var isFiniteNumber = window.TechnicalIndicators.isFiniteNumber;

  window.TechnicalIndicators.register({
    type: "chandekroll",
    name: "Chande Kroll Stop",
    placement: "overlay",
    requiresOhlc: true,
    requiresVolume: false,
    defaults: { period: 10, atrMultiplier: 1, stopLength: 9 },
    integerParameters: ["period", "stopLength"],
    validate: function(parameters) {
      if(!isFiniteNumber(parameters.atrMultiplier) || parameters.atrMultiplier <= 0) {
        return "atrMultiplier must be a positive number";
      }

      return null;
    },
    calculate: function(candles, parameters) {
      var averageTrueRanges = calculations.exponentialSmoothing(calculations.trueRange(candles), parameters.period, 1 / parameters.period);
      var highestHighs = calculations.rollingExtreme(calculations.extractValues(candles, "high"), parameters.period, true);
      var lowestLows = calculations.rollingExtreme(calculations.extractValues(candles, "low"), parameters.period, false);
      var firstHighStop = [];
      var firstLowStop = [];

      for(var i = 0; i < candles.length; i++) {
        if(isNullOrUndefined(averageTrueRanges[i]) || isNullOrUndefined(highestHighs[i]) || isNullOrUndefined(lowestLows[i])) {
          firstHighStop.push(null);
          firstLowStop.push(null);
        } else {
          firstHighStop.push(highestHighs[i] - parameters.atrMultiplier * averageTrueRanges[i]);
          firstLowStop.push(lowestLows[i] + parameters.atrMultiplier * averageTrueRanges[i]);
        }
      }

      return {
        stopHigh: calculations.rollingExtreme(firstHighStop, parameters.stopLength, true),
        stopLow: calculations.rollingExtreme(firstLowStop, parameters.stopLength, false)
      };
    },
    series: [
      { type: "line", output: "stopHigh", trendColor: "negative", label: function(parameters) { return "Stop High (" + parameters.period + ", " + parameters.stopLength + ")"; } },
      { type: "line", output: "stopLow", trendColor: "positive", label: function(parameters) { return "Stop Low (" + parameters.period + ", " + parameters.stopLength + ")"; } }
    ]
  });
})(window);
