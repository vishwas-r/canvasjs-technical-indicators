/* Ultimate Oscillator. Pane. Works only in StockChart. Needs OHLC data.
 * { type: "uo", fastPeriod: 7, mediumPeriod: 14, slowPeriod: 28, overbought: 70, oversold: 30, paneHeight: 120 } */
(function(window) {
  "use strict";

  function windowRatio(buyingPressures, trueRanges, endIndex, period) {
    var buyingSum = 0;
    var rangeSum = 0;

    for(var i = endIndex - period + 1; i <= endIndex; i++) {
      buyingSum += buyingPressures[i];
      rangeSum += trueRanges[i];
    }

    return (rangeSum === 0) ? 0 : buyingSum / rangeSum;
  }

  window.TechnicalIndicators.register({
    type: "uo",
    name: "Ultimate Oscillator",
    placement: "pane",
    requiresOhlc: true,
    requiresVolume: false,
    defaults: { fastPeriod: 7, mediumPeriod: 14, slowPeriod: 28, overbought: 70, oversold: 30 },
    integerParameters: ["fastPeriod", "mediumPeriod", "slowPeriod"],
    validate: function(parameters) {
      if(parameters.fastPeriod >= parameters.mediumPeriod || parameters.mediumPeriod >= parameters.slowPeriod) {
        return "periods must satisfy fastPeriod < mediumPeriod < slowPeriod";
      }

      return null;
    },
    calculate: function(candles, parameters) {
      var buyingPressures = [];
      var trueRanges = [];
      var ultimateOscillator = [];
      var trueLow = 0;
      var trueHigh = 0;
      var averageFast = 0;
      var averageMedium = 0;
      var averageSlow = 0;

      if(candles.length > 0) {
        buyingPressures.push(null);
        trueRanges.push(null);
        ultimateOscillator.push(null);
      }

      for(var i = 1; i < candles.length; i++) {
        trueLow = Math.min(candles[i].low, candles[i - 1].close);
        trueHigh = Math.max(candles[i].high, candles[i - 1].close);
        buyingPressures.push(candles[i].close - trueLow);
        trueRanges.push(trueHigh - trueLow);

        if(i < parameters.slowPeriod) {
          ultimateOscillator.push(null);
        } else {
          averageFast = windowRatio(buyingPressures, trueRanges, i, parameters.fastPeriod);
          averageMedium = windowRatio(buyingPressures, trueRanges, i, parameters.mediumPeriod);
          averageSlow = windowRatio(buyingPressures, trueRanges, i, parameters.slowPeriod);
          ultimateOscillator.push(100 * (4 * averageFast + 2 * averageMedium + averageSlow) / 7);
        }
      }

      return { ultimateOscillator: ultimateOscillator };
    },
    series: [
      { type: "line", output: "ultimateOscillator", colorIndex: 0, label: function(parameters) { return "UO (" + parameters.fastPeriod + ", " + parameters.mediumPeriod + ", " + parameters.slowPeriod + ")"; } }
    ],
    paneOptions: function(parameters) {
      return {
        axisY: {
          minimum: 0,
          maximum: 100,
          stripLines: [
            { value: parameters.overbought, color: "#9E9E9E", thickness: 1, lineDashType: "dash" },
            { value: parameters.oversold, color: "#9E9E9E", thickness: 1, lineDashType: "dash" }
          ]
        }
      };
    }
  });
})(window);
