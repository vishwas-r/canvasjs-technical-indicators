/* Choppiness Index. Pane. Works only in StockChart. Needs OHLC data.
 * { type: "chop", period: 14, highThreshold: 61.8, lowThreshold: 38.2, paneHeight: 120 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;

  window.TechnicalIndicators.register({
    type: "chop",
    name: "Choppiness Index",
    placement: "pane",
    requiresOhlc: true,
    requiresVolume: false,
    defaults: { period: 14, highThreshold: 61.8, lowThreshold: 38.2 },
    integerParameters: ["period"],
    validate: function(parameters) {
      if(parameters.period < 2) {
        return "period must be at least 2";
      }

      return null;
    },
    calculate: function(candles, parameters) {
      var period = parameters.period;
      var trueRanges = calculations.trueRange(candles);
      var highestHighs = calculations.rollingExtreme(calculations.extractValues(candles, "high"), period, true);
      var lowestLows = calculations.rollingExtreme(calculations.extractValues(candles, "low"), period, false);
      var choppinessIndex = [];
      var logPeriod = Math.log(period);
      var trueRangeSum = 0;
      var priceRange = 0;

      for(var i = 0; i < candles.length; i++) {
        trueRangeSum += trueRanges[i];

        if(i >= period) {
          trueRangeSum -= trueRanges[i - period];
        }

        if(i < period - 1 || isNullOrUndefined(highestHighs[i]) || isNullOrUndefined(lowestLows[i])) {
          choppinessIndex.push(null);
        } else {
          priceRange = highestHighs[i] - lowestLows[i];
          choppinessIndex.push((priceRange === 0 || trueRangeSum <= 0) ? 50 : 100 * Math.log(trueRangeSum / priceRange) / logPeriod);
        }
      }

      return { choppinessIndex: choppinessIndex };
    },
    series: [
      { type: "line", output: "choppinessIndex", colorIndex: 0, label: function(parameters) { return "CHOP (" + parameters.period + ")"; } }
    ],
    paneOptions: function(parameters) {
      return {
        axisY: {
          minimum: 0,
          maximum: 100,
          stripLines: [
            { value: parameters.highThreshold, color: "#9E9E9E", thickness: 1, lineDashType: "dash" },
            { value: parameters.lowThreshold, color: "#9E9E9E", thickness: 1, lineDashType: "dash" }
          ]
        }
      };
    }
  });
})(window);
