/* Keltner Channels. Overlay. Works in Chart and StockChart. Needs OHLC data.
 * { type: "keltner", period: 20, atrPeriod: 10, multiplier: 2, source: "close" } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;
  var isFiniteNumber = window.TechnicalIndicators.isFiniteNumber;

  window.TechnicalIndicators.register({
    type: "keltner",
    name: "Keltner Channels",
    placement: "overlay",
    requiresOhlc: true,
    requiresVolume: false,
    defaults: { period: 20, atrPeriod: 10, multiplier: 2, source: "close" },
    integerParameters: ["period", "atrPeriod"],
    validate: function(parameters) {
      if(!isFiniteNumber(parameters.multiplier) || parameters.multiplier <= 0) {
        return "multiplier must be a positive number";
      }

      return null;
    },
    calculate: function(candles, parameters) {
      var sourceValues = calculations.extractValues(candles, parameters.source);
      var middleBand = calculations.exponentialSmoothing(sourceValues, parameters.period, 2 / (parameters.period + 1));
      var averageTrueRanges = calculations.exponentialSmoothing(calculations.trueRange(candles), parameters.atrPeriod, 1 / parameters.atrPeriod);
      var upperBand = [];
      var lowerBand = [];

      for(var i = 0; i < candles.length; i++) {
        if(isNullOrUndefined(middleBand[i]) || isNullOrUndefined(averageTrueRanges[i])) {
          upperBand.push(null);
          lowerBand.push(null);
        } else {
          upperBand.push(middleBand[i] + parameters.multiplier * averageTrueRanges[i]);
          lowerBand.push(middleBand[i] - parameters.multiplier * averageTrueRanges[i]);
        }
      }

      return { upperBand: upperBand, middleBand: middleBand, lowerBand: lowerBand };
    },
    series: [
      { type: "rangeArea", outputs: ["upperBand", "lowerBand"], colorIndex: 0, label: function(parameters) { return "Keltner (" + parameters.period + ", " + parameters.multiplier + ", " + parameters.atrPeriod + ")"; } },
      { type: "line", output: "middleBand", colorIndex: 0, label: "Keltner Middle", seriesOptions: { lineThickness: 1, lineDashType: "dash" } }
    ]
  });
})(window);
