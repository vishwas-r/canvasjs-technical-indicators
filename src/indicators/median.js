/* Median. Overlay. Works in Chart and StockChart. Needs OHLC data.
 * { type: "median", period: 3, atrPeriod: 14, multiplier: 2 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;
  var isFiniteNumber = window.TechnicalIndicators.isFiniteNumber;

  window.TechnicalIndicators.register({
    type: "median",
    name: "Median",
    placement: "overlay",
    requiresOhlc: true,
    requiresVolume: false,
    defaults: { period: 3, atrPeriod: 14, multiplier: 2 },
    integerParameters: ["period", "atrPeriod"],
    validate: function(parameters) {
      if(!isFiniteNumber(parameters.multiplier) || parameters.multiplier <= 0) {
        return "multiplier must be a positive number";
      }

      return null;
    },
    calculate: function(candles, parameters) {
      var midpoints = [];

      for(var i = 0; i < candles.length; i++) {
        midpoints.push((candles[i].high + candles[i].low) / 2);
      }

      var medianLine = calculations.rollingMedian(midpoints, parameters.period);
      var medianEma = calculations.exponentialSmoothing(medianLine, parameters.period, 2 / (parameters.period + 1));
      var averageTrueRanges = calculations.exponentialSmoothing(calculations.trueRange(candles), parameters.atrPeriod, 1 / parameters.atrPeriod);
      var upperBand = [];
      var lowerBand = [];

      for(var j = 0; j < candles.length; j++) {
        if(isNullOrUndefined(medianLine[j]) || isNullOrUndefined(averageTrueRanges[j])) {
          upperBand.push(null);
          lowerBand.push(null);
        } else {
          upperBand.push(medianLine[j] + parameters.multiplier * averageTrueRanges[j]);
          lowerBand.push(medianLine[j] - parameters.multiplier * averageTrueRanges[j]);
        }
      }

      return { upperBand: upperBand, medianLine: medianLine, medianEma: medianEma, lowerBand: lowerBand };
    },
    series: [
      { type: "rangeArea", outputs: ["upperBand", "lowerBand"], colorIndex: 0, label: function(parameters) { return "Median Bands (" + parameters.period + ", " + parameters.multiplier + ")"; } },
      { type: "line", output: "medianLine", colorIndex: 0, label: function(parameters) { return "Median (" + parameters.period + ")"; } },
      { type: "line", output: "medianEma", colorIndex: 1, label: "Median EMA", seriesOptions: { lineThickness: 1, lineDashType: "dash" } }
    ]
  });
})(window);
