/* Supertrend. Overlay. Works in Chart and StockChart. Needs OHLC data.
 * { type: "supertrend", period: 10, multiplier: 3 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;
  var isFiniteNumber = window.TechnicalIndicators.isFiniteNumber;

  window.TechnicalIndicators.register({
    type: "supertrend",
    name: "Supertrend",
    placement: "overlay",
    requiresOhlc: true,
    requiresVolume: false,
    defaults: { period: 10, multiplier: 3 },
    integerParameters: ["period"],
    validate: function(parameters) {
      if(!isFiniteNumber(parameters.multiplier) || parameters.multiplier <= 0) {
        return "multiplier must be a positive number";
      }

      return null;
    },
    calculate: function(candles, parameters) {
      var period = parameters.period;
      var multiplier = parameters.multiplier;
      var averageTrueRanges = calculations.exponentialSmoothing(calculations.trueRange(candles), period, 1 / period);
      var uptrend = [];
      var downtrend = [];
      var midpoint = 0;
      var basicUpperBand = 0;
      var basicLowerBand = 0;
      var finalUpperBand = null;
      var finalLowerBand = null;
      var previousFinalUpper = null;
      var previousFinalLower = null;
      var trendDirection = 1;

      for(var i = 0; i < candles.length; i++) {
        if(isNullOrUndefined(averageTrueRanges[i])) {
          uptrend.push(null);
          downtrend.push(null);
        } else {
          midpoint = (candles[i].high + candles[i].low) / 2;
          basicUpperBand = midpoint + multiplier * averageTrueRanges[i];
          basicLowerBand = midpoint - multiplier * averageTrueRanges[i];

          if(isNullOrUndefined(previousFinalUpper) || isNullOrUndefined(previousFinalLower)) {
            finalUpperBand = basicUpperBand;
            finalLowerBand = basicLowerBand;
            trendDirection = (candles[i].close >= midpoint) ? 1 : -1;
          } else {
            finalUpperBand = (basicUpperBand < previousFinalUpper || candles[i - 1].close > previousFinalUpper) ? basicUpperBand : previousFinalUpper;
            finalLowerBand = (basicLowerBand > previousFinalLower || candles[i - 1].close < previousFinalLower) ? basicLowerBand : previousFinalLower;

            if(trendDirection === 1 && candles[i].close < finalLowerBand) {
              trendDirection = -1;
            } else if(trendDirection === -1 && candles[i].close > finalUpperBand) {
              trendDirection = 1;
            }
          }

          previousFinalUpper = finalUpperBand;
          previousFinalLower = finalLowerBand;

          if(trendDirection === 1) {
            uptrend.push(finalLowerBand);
            downtrend.push(null);
          } else {
            uptrend.push(null);
            downtrend.push(finalUpperBand);
          }
        }
      }

      return { uptrend: uptrend, downtrend: downtrend };
    },
    series: [
      { type: "line", output: "uptrend", breakOnNull: true, trendColor: "positive", label: function(parameters) { return "Supertrend Up (" + parameters.period + ", " + parameters.multiplier + ")"; }, seriesOptions: { connectNullData: false } },
      { type: "line", output: "downtrend", breakOnNull: true, trendColor: "negative", label: function(parameters) { return "Supertrend Down (" + parameters.period + ", " + parameters.multiplier + ")"; }, seriesOptions: { connectNullData: false } }
    ]
  });
})(window);
