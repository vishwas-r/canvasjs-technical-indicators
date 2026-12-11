/* Williams %R. Pane. Works only in StockChart. Needs OHLC data.
 * { type: "williamsr", period: 14, overbought: -20, oversold: -80, paneHeight: 120 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;

  window.TechnicalIndicators.register({
    type: "williamsr",
    name: "Williams %R",
    placement: "pane",
    requiresOhlc: true,
    requiresVolume: false,
    defaults: { period: 14, overbought: -20, oversold: -80 },
    integerParameters: ["period"],
    calculate: function(candles, parameters) {
      var highestHighs = calculations.rollingExtreme(calculations.extractValues(candles, "high"), parameters.period, true);
      var lowestLows = calculations.rollingExtreme(calculations.extractValues(candles, "low"), parameters.period, false);
      var williamsPercentRange = [];
      var priceRange = 0;

      for(var i = 0; i < candles.length; i++) {
        if(isNullOrUndefined(highestHighs[i]) || isNullOrUndefined(lowestLows[i])) {
          williamsPercentRange.push(null);
        } else {
          priceRange = highestHighs[i] - lowestLows[i];
          williamsPercentRange.push(priceRange === 0 ? -50 : ((highestHighs[i] - candles[i].close) / priceRange) * -100);
        }
      }

      return { williamsPercentRange: williamsPercentRange };
    },
    series: [
      { type: "line", output: "williamsPercentRange", colorIndex: 0, label: function(parameters) { return "Williams %R (" + parameters.period + ")"; } }
    ],
    paneOptions: function(parameters) {
      return {
        axisY: {
          minimum: -100,
          maximum: 0,
          stripLines: [
            { value: parameters.overbought, color: "#9E9E9E", thickness: 1, lineDashType: "dash" },
            { value: parameters.oversold, color: "#9E9E9E", thickness: 1, lineDashType: "dash" }
          ]
        }
      };
    }
  });
})(window);
