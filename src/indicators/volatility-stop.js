/* Volatility Stop. Overlay. Works in Chart and StockChart. Needs OHLC data.
 * { type: "vstop", period: 20, multiplier: 2, source: "close" } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;
  var isFiniteNumber = window.TechnicalIndicators.isFiniteNumber;

  window.TechnicalIndicators.register({
    type: "vstop",
    name: "Volatility Stop",
    placement: "overlay",
    requiresOhlc: true,
    requiresVolume: false,
    defaults: { period: 20, multiplier: 2, source: "close" },
    integerParameters: ["period"],
    validate: function(parameters) {
      if(!isFiniteNumber(parameters.multiplier) || parameters.multiplier <= 0) {
        return "multiplier must be a positive number";
      }

      return null;
    },
    calculate: function(candles, parameters) {
      var sourceValues = calculations.extractValues(candles, parameters.source);
      var averageTrueRanges = calculations.exponentialSmoothing(calculations.trueRange(candles), parameters.period, 1 / parameters.period);
      var uptrend = [];
      var downtrend = [];
      var isUptrend = true;
      var extremePrice = null;
      var stopValue = null;
      var atrStep = 0;

      for(var i = 0; i < candles.length; i++) {
        if(isNullOrUndefined(averageTrueRanges[i]) || isNullOrUndefined(sourceValues[i])) {
          uptrend.push(null);
          downtrend.push(null);
        } else {
          atrStep = parameters.multiplier * averageTrueRanges[i];

          if(isNullOrUndefined(stopValue)) {
            extremePrice = sourceValues[i];
            stopValue = extremePrice - atrStep;
            isUptrend = true;
          } else if(isUptrend === true) {
            if(sourceValues[i] > extremePrice) {
              extremePrice = sourceValues[i];
            }

            stopValue = Math.max(stopValue, extremePrice - atrStep);

            if(sourceValues[i] < stopValue) {
              isUptrend = false;
              extremePrice = sourceValues[i];
              stopValue = extremePrice + atrStep;
            }
          } else {
            if(sourceValues[i] < extremePrice) {
              extremePrice = sourceValues[i];
            }

            stopValue = Math.min(stopValue, extremePrice + atrStep);

            if(sourceValues[i] > stopValue) {
              isUptrend = true;
              extremePrice = sourceValues[i];
              stopValue = extremePrice - atrStep;
            }
          }

          if(isUptrend === true) {
            uptrend.push(stopValue);
            downtrend.push(null);
          } else {
            uptrend.push(null);
            downtrend.push(stopValue);
          }
        }
      }

      return { uptrend: uptrend, downtrend: downtrend };
    },
    series: [
      { type: "line", output: "uptrend", breakOnNull: true, trendColor: "positive", label: function(parameters) { return "VStop Up (" + parameters.period + ", " + parameters.multiplier + ")"; }, seriesOptions: { connectNullData: false } },
      { type: "line", output: "downtrend", breakOnNull: true, trendColor: "negative", label: function(parameters) { return "VStop Down (" + parameters.period + ", " + parameters.multiplier + ")"; }, seriesOptions: { connectNullData: false } }
    ]
  });
})(window);
