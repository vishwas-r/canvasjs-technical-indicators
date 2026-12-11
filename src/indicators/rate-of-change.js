/* Rate of Change. Pane. Works only in StockChart.
 * { type: "roc", period: 9, source: "close", paneHeight: 120 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;

  window.TechnicalIndicators.register({
    type: "roc",
    name: "Rate of Change",
    placement: "pane",
    requiresOhlc: false,
    requiresVolume: false,
    defaults: { period: 9, source: "close" },
    integerParameters: ["period"],
    calculate: function(candles, parameters) {
      var period = parameters.period;
      var sourceValues = calculations.extractValues(candles, parameters.source);
      var rateOfChange = [];

      for(var i = 0; i < sourceValues.length; i++) {
        if(i < period || isNullOrUndefined(sourceValues[i]) || isNullOrUndefined(sourceValues[i - period])) {
          rateOfChange.push(null);
        } else if(sourceValues[i - period] === 0) {
          rateOfChange.push(0);
        } else {
          rateOfChange.push(((sourceValues[i] - sourceValues[i - period]) / sourceValues[i - period]) * 100);
        }
      }

      return { rateOfChange: rateOfChange };
    },
    series: [
      { type: "line", output: "rateOfChange", colorIndex: 0, label: function(parameters) { return "ROC (" + parameters.period + ")"; } }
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
