/* Moving Average Envelope. Overlay. Works in Chart and StockChart.
 * { type: "env", period: 20, percent: 10, exponential: false, source: "close" } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;
  var isFiniteNumber = window.TechnicalIndicators.isFiniteNumber;

  window.TechnicalIndicators.register({
    type: "env",
    name: "Envelope",
    placement: "overlay",
    requiresOhlc: false,
    requiresVolume: false,
    defaults: { period: 20, percent: 10, exponential: false, source: "close" },
    integerParameters: ["period"],
    validate: function(parameters) {
      if(!isFiniteNumber(parameters.percent) || parameters.percent <= 0) {
        return "percent must be a positive number";
      }

      return null;
    },
    calculate: function(candles, parameters) {
      var sourceValues = calculations.extractValues(candles, parameters.source);
      var middleBand = (parameters.exponential === true)
        ? calculations.exponentialSmoothing(sourceValues, parameters.period, 2 / (parameters.period + 1))
        : calculations.simpleMovingAverage(sourceValues, parameters.period);
      var upperBand = [];
      var lowerBand = [];
      var ratio = parameters.percent / 100;

      for(var i = 0; i < middleBand.length; i++) {
        if(isNullOrUndefined(middleBand[i])) {
          upperBand.push(null);
          lowerBand.push(null);
        } else {
          upperBand.push(middleBand[i] * (1 + ratio));
          lowerBand.push(middleBand[i] * (1 - ratio));
        }
      }

      return { upperBand: upperBand, middleBand: middleBand, lowerBand: lowerBand };
    },
    series: [
      { type: "rangeArea", outputs: ["upperBand", "lowerBand"], colorIndex: 0, label: function(parameters) { return "Envelope (" + parameters.period + ", " + parameters.percent + "%)"; } },
      { type: "line", output: "middleBand", colorIndex: 0, label: "Envelope Basis", seriesOptions: { lineThickness: 1, lineDashType: "dash" } }
    ]
  });
})(window);
