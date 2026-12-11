/* TRIX. Pane. Works only in StockChart.
 * { type: "trix", period: 18, source: "close", paneHeight: 120 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;

  window.TechnicalIndicators.register({
    type: "trix",
    name: "TRIX",
    placement: "pane",
    requiresOhlc: false,
    requiresVolume: false,
    defaults: { period: 18, source: "close" },
    integerParameters: ["period"],
    calculate: function(candles, parameters) {
      var smoothingFactor = 2 / (parameters.period + 1);
      var firstEma = calculations.exponentialSmoothing(calculations.extractValues(candles, parameters.source), parameters.period, smoothingFactor);
      var secondEma = calculations.exponentialSmoothing(firstEma, parameters.period, smoothingFactor);
      var thirdEma = calculations.exponentialSmoothing(secondEma, parameters.period, smoothingFactor);
      var trix = [];

      if(candles.length > 0) {
        trix.push(null);
      }

      for(var i = 1; i < thirdEma.length; i++) {
        if(isNullOrUndefined(thirdEma[i]) || isNullOrUndefined(thirdEma[i - 1])) {
          trix.push(null);
        } else if(thirdEma[i - 1] === 0) {
          trix.push(0);
        } else {
          trix.push(((thirdEma[i] - thirdEma[i - 1]) / thirdEma[i - 1]) * 100);
        }
      }

      return { trix: trix };
    },
    series: [
      { type: "line", output: "trix", colorIndex: 0, label: function(parameters) { return "TRIX (" + parameters.period + ")"; } }
    ],
    paneOptions: function() {
      return {
        axisY: {
          stripLines: [
            { value: 0, color: "#9E9E9E", thickness: 1, lineDashType: "dash" }
          ]
        }
      };
    }
  });
})(window);
