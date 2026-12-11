/* Arnaud Legoux Moving Average. Overlay. Works in Chart and StockChart.
 * { type: "alma", period: 9, offset: 0.85, sigma: 6, source: "close" } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;
  var isFiniteNumber = window.TechnicalIndicators.isFiniteNumber;

  window.TechnicalIndicators.register({
    type: "alma",
    name: "Arnaud Legoux Moving Average",
    placement: "overlay",
    requiresOhlc: false,
    requiresVolume: false,
    defaults: { period: 9, offset: 0.85, sigma: 6, source: "close" },
    integerParameters: ["period"],
    validate: function(parameters) {
      if(!isFiniteNumber(parameters.offset) || parameters.offset < 0 || parameters.offset > 1) {
        return "offset must be a number between 0 and 1";
      }

      if(!isFiniteNumber(parameters.sigma) || parameters.sigma <= 0) {
        return "sigma must be a positive number";
      }

      return null;
    },
    calculate: function(candles, parameters) {
      var period = parameters.period;
      var sourceValues = calculations.extractValues(candles, parameters.source);
      var centerOffset = parameters.offset * (period - 1);
      var width = period / parameters.sigma;
      var weights = [];
      var weightSum = 0;
      var weightValue = 0;

      for(var i = 0; i < period; i++) {
        weightValue = Math.exp(-Math.pow(i - centerOffset, 2) / (2 * width * width));
        weights.push(weightValue);
        weightSum += weightValue;
      }

      var arnaudLegouxMovingAverage = [];
      var weightedSum = 0;
      var isWindowComplete = true;

      for(var j = 0; j < sourceValues.length; j++) {
        if(j < period - 1) {
          arnaudLegouxMovingAverage.push(null);
        } else {
          weightedSum = 0;
          isWindowComplete = true;

          for(var k = 0; k < period; k++) {
            if(isNullOrUndefined(sourceValues[j - period + 1 + k])) {
              isWindowComplete = false;
              break;
            }

            weightedSum += weights[k] * sourceValues[j - period + 1 + k];
          }

          arnaudLegouxMovingAverage.push(isWindowComplete === true ? weightedSum / weightSum : null);
        }
      }

      return { arnaudLegouxMovingAverage: arnaudLegouxMovingAverage };
    },
    series: [
      { type: "line", output: "arnaudLegouxMovingAverage", colorIndex: 0, label: function(parameters) { return "ALMA (" + parameters.period + ", " + parameters.offset + ", " + parameters.sigma + ")"; } }
    ]
  });
})(window);
