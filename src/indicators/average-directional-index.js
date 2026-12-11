/* Average Directional Index (Wilder). Pane. Works only in StockChart. Needs OHLC data.
 * { type: "adx", period: 14, threshold: 25, paneHeight: 120 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;

  window.TechnicalIndicators.register({
    type: "adx",
    name: "Average Directional Index",
    placement: "pane",
    requiresOhlc: true,
    requiresVolume: false,
    defaults: { period: 14, threshold: 25 },
    integerParameters: ["period"],
    calculate: function(candles, parameters) {
      var period = parameters.period;
      var smoothingFactor = 1 / period;
      var trueRanges = calculations.trueRange(candles);
      var plusDirectionalMovement = [];
      var minusDirectionalMovement = [];
      var upwardMove = 0;
      var downwardMove = 0;

      if(candles.length > 0) {
        /* Bar 0 provides the initial high, low and close; directional movement and true range begin on bar 1. */
        trueRanges[0] = null;
        plusDirectionalMovement.push(null);
        minusDirectionalMovement.push(null);
      }

      for(var i = 1; i < candles.length; i++) {
        upwardMove = candles[i].high - candles[i - 1].high;
        downwardMove = candles[i - 1].low - candles[i].low;
        plusDirectionalMovement.push((upwardMove > downwardMove && upwardMove > 0) ? upwardMove : 0);
        minusDirectionalMovement.push((downwardMove > upwardMove && downwardMove > 0) ? downwardMove : 0);
      }

      var smoothedTrueRange = calculations.exponentialSmoothing(trueRanges, period, smoothingFactor);
      var smoothedPlusMovement = calculations.exponentialSmoothing(plusDirectionalMovement, period, smoothingFactor);
      var smoothedMinusMovement = calculations.exponentialSmoothing(minusDirectionalMovement, period, smoothingFactor);
      var plusDirectionalIndicator = [];
      var minusDirectionalIndicator = [];
      var directionalIndex = [];
      var plusValue = 0;
      var minusValue = 0;
      var directionalSum = 0;

      for(var j = 0; j < candles.length; j++) {
        if(isNullOrUndefined(smoothedTrueRange[j]) || isNullOrUndefined(smoothedPlusMovement[j]) || isNullOrUndefined(smoothedMinusMovement[j])) {
          plusDirectionalIndicator.push(null);
          minusDirectionalIndicator.push(null);
          directionalIndex.push(null);
        } else {
          plusValue = (smoothedTrueRange[j] === 0) ? 0 : (smoothedPlusMovement[j] / smoothedTrueRange[j]) * 100;
          minusValue = (smoothedTrueRange[j] === 0) ? 0 : (smoothedMinusMovement[j] / smoothedTrueRange[j]) * 100;
          directionalSum = plusValue + minusValue;
          plusDirectionalIndicator.push(plusValue);
          minusDirectionalIndicator.push(minusValue);
          directionalIndex.push(directionalSum === 0 ? 0 : Math.abs(plusValue - minusValue) / directionalSum * 100);
        }
      }

      return {
        averageDirectionalIndex: calculations.exponentialSmoothing(directionalIndex, period, smoothingFactor),
        plusDirectionalIndicator: plusDirectionalIndicator,
        minusDirectionalIndicator: minusDirectionalIndicator
      };
    },
    series: [
      { type: "line", output: "averageDirectionalIndex", colorIndex: 0, label: function(parameters) { return "ADX (" + parameters.period + ")"; } },
      { type: "line", output: "plusDirectionalIndicator", colorIndex: 3, label: "+DI", seriesOptions: { lineThickness: 1.5 } },
      { type: "line", output: "minusDirectionalIndicator", colorIndex: 4, label: "-DI", seriesOptions: { lineThickness: 1.5 } }
    ],
    paneOptions: function(parameters) {
      return {
        axisY: {
          minimum: 0,
          maximum: 100,
          stripLines: [
            { value: parameters.threshold, color: "#9E9E9E", thickness: 1, lineDashType: "dash" }
          ]
        }
      };
    }
  });
})(window);
