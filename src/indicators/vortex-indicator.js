/* Vortex Indicator. Pane. Works only in StockChart. Needs OHLC data.
 * { type: "vortex", period: 14, paneHeight: 120 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;

  window.TechnicalIndicators.register({
    type: "vortex",
    name: "Vortex Indicator",
    placement: "pane",
    requiresOhlc: true,
    requiresVolume: false,
    defaults: { period: 14 },
    integerParameters: ["period"],
    calculate: function(candles, parameters) {
      var period = parameters.period;
      var trueRanges = calculations.trueRange(candles);
      var positiveMovements = [];
      var negativeMovements = [];
      var plusVortex = [];
      var minusVortex = [];
      var positiveSum = 0;
      var negativeSum = 0;
      var rangeSum = 0;

      if(candles.length > 0) {
        positiveMovements.push(0);
        negativeMovements.push(0);
        plusVortex.push(null);
        minusVortex.push(null);
      }

      for(var i = 1; i < candles.length; i++) {
        positiveMovements.push(Math.abs(candles[i].high - candles[i - 1].low));
        negativeMovements.push(Math.abs(candles[i].low - candles[i - 1].high));
        positiveSum += positiveMovements[i];
        negativeSum += negativeMovements[i];
        rangeSum += trueRanges[i];

        if(i > period) {
          positiveSum -= positiveMovements[i - period];
          negativeSum -= negativeMovements[i - period];
          rangeSum -= trueRanges[i - period];
        }

        if(i < period) {
          plusVortex.push(null);
          minusVortex.push(null);
        } else {
          plusVortex.push(rangeSum === 0 ? 0 : positiveSum / rangeSum);
          minusVortex.push(rangeSum === 0 ? 0 : negativeSum / rangeSum);
        }
      }

      return { plusVortex: plusVortex, minusVortex: minusVortex };
    },
    series: [
      { type: "line", output: "plusVortex", trendColor: "positive", label: function(parameters) { return "VI+ (" + parameters.period + ")"; } },
      { type: "line", output: "minusVortex", trendColor: "negative", label: function(parameters) { return "VI- (" + parameters.period + ")"; } }
    ],
    paneOptions: function() {
      return {
        axisY: {
          stripLines: [
            { value: 1, color: "#9E9E9E", thickness: 1, lineDashType: "dash" }
          ]
        }
      };
    }
  });
})(window);
