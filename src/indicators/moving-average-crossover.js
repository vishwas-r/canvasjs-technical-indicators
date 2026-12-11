/* Moving Average Crossover. Overlay. Works in Chart and StockChart.
 * { type: "macross", fastPeriod: 9, slowPeriod: 21, exponential: false, source: "close" } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;

  window.TechnicalIndicators.register({
    type: "macross",
    name: "Moving Average Crossover",
    placement: "overlay",
    requiresOhlc: false,
    requiresVolume: false,
    defaults: { fastPeriod: 9, slowPeriod: 21, exponential: false, source: "close" },
    integerParameters: ["fastPeriod", "slowPeriod"],
    validate: function(parameters) {
      if(parameters.fastPeriod >= parameters.slowPeriod) {
        return "fastPeriod must be smaller than slowPeriod";
      }

      return null;
    },
    calculate: function(candles, parameters) {
      var sourceValues = calculations.extractValues(candles, parameters.source);
      var fastAverage = (parameters.exponential === true)
        ? calculations.exponentialSmoothing(sourceValues, parameters.fastPeriod, 2 / (parameters.fastPeriod + 1))
        : calculations.simpleMovingAverage(sourceValues, parameters.fastPeriod);
      var slowAverage = (parameters.exponential === true)
        ? calculations.exponentialSmoothing(sourceValues, parameters.slowPeriod, 2 / (parameters.slowPeriod + 1))
        : calculations.simpleMovingAverage(sourceValues, parameters.slowPeriod);
      var crossovers = [];
      var crossDirection = [];
      var previousDifference = null;
      var currentDifference = 0;

      for(var i = 0; i < sourceValues.length; i++) {
        if(isNullOrUndefined(fastAverage[i]) || isNullOrUndefined(slowAverage[i])) {
          crossovers.push(null);
          crossDirection.push(null);
        } else {
          currentDifference = fastAverage[i] - slowAverage[i];

          if(!isNullOrUndefined(previousDifference) && previousDifference <= 0 && currentDifference > 0) {
            crossovers.push(slowAverage[i]);
            crossDirection.push(1);
          } else if(!isNullOrUndefined(previousDifference) && previousDifference >= 0 && currentDifference < 0) {
            crossovers.push(slowAverage[i]);
            crossDirection.push(-1);
          } else {
            crossovers.push(null);
            crossDirection.push(null);
          }

          previousDifference = currentDifference;
        }
      }

      return { fastAverage: fastAverage, slowAverage: slowAverage, crossovers: crossovers, crossDirection: crossDirection };
    },
    series: [
      { type: "line", output: "fastAverage", colorIndex: 0, label: function(parameters) { return "Fast MA (" + parameters.fastPeriod + ")"; } },
      { type: "line", output: "slowAverage", colorIndex: 1, label: function(parameters) { return "Slow MA (" + parameters.slowPeriod + ")"; } },
      { type: "scatter", output: "crossovers", colorOutput: "crossDirection", colorIndex: 2, label: "Crossovers", seriesOptions: { markerSize: 7 } }
    ]
  });
})(window);
