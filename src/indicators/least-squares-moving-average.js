/* Least Squares Moving Average. Overlay. Works in Chart and StockChart.
 * { type: "lsma", period: 25, offset: 0, source: "close" } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;
  var isFiniteNumber = window.TechnicalIndicators.isFiniteNumber;

  window.TechnicalIndicators.register({
    type: "lsma",
    name: "Least Squares Moving Average",
    placement: "overlay",
    requiresOhlc: false,
    requiresVolume: false,
    defaults: { period: 25, offset: 0, source: "close" },
    integerParameters: ["period"],
    validate: function(parameters) {
      if(!isFiniteNumber(parameters.offset) || Math.floor(parameters.offset) !== parameters.offset) {
        return "offset must be a whole number";
      }

      return null;
    },
    calculate: function(candles, parameters) {
      var period = parameters.period;
      var sourceValues = calculations.extractValues(candles, parameters.source);
      var meanX = (period - 1) / 2;
      var varianceSumX = period * (period * period - 1) / 12;
      var evaluationX = period - 1 - parameters.offset;
      var leastSquaresMovingAverage = [];
      var sumY = 0;
      var sumXY = 0;
      var meanY = 0;
      var slope = 0;
      var intercept = 0;
      var isWindowComplete = true;

      for(var i = 0; i < sourceValues.length; i++) {
        if(i < period - 1) {
          leastSquaresMovingAverage.push(null);
        } else {
          sumY = 0;
          sumXY = 0;
          isWindowComplete = true;

          for(var j = 0; j < period; j++) {
            if(isNullOrUndefined(sourceValues[i - period + 1 + j])) {
              isWindowComplete = false;
              break;
            }

            sumY += sourceValues[i - period + 1 + j];
            sumXY += j * sourceValues[i - period + 1 + j];
          }

          if(isWindowComplete === false) {
            leastSquaresMovingAverage.push(null);
          } else if(period === 1) {
            leastSquaresMovingAverage.push(sumY);
          } else {
            meanY = sumY / period;
            slope = (sumXY - period * meanX * meanY) / varianceSumX;
            intercept = meanY - slope * meanX;
            leastSquaresMovingAverage.push(intercept + slope * evaluationX);
          }
        }
      }

      return { leastSquaresMovingAverage: leastSquaresMovingAverage };
    },
    series: [
      { type: "line", output: "leastSquaresMovingAverage", colorIndex: 0, label: function(parameters) { return "LSMA (" + parameters.period + ")"; } }
    ]
  });
})(window);
