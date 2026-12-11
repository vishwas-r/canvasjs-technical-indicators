/* Momentum. Pane. Works only in StockChart.
 * { type: "momentum", period: 10, source: "close", paneHeight: 120 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;

  window.TechnicalIndicators.register({
    type: "momentum",
    name: "Momentum",
    placement: "pane",
    requiresOhlc: false,
    requiresVolume: false,
    defaults: { period: 10, source: "close" },
    integerParameters: ["period"],
    calculate: function(candles, parameters) {
      var period = parameters.period;
      var sourceValues = calculations.extractValues(candles, parameters.source);
      var momentum = [];

      for(var i = 0; i < sourceValues.length; i++) {
        if(i < period || isNullOrUndefined(sourceValues[i]) || isNullOrUndefined(sourceValues[i - period])) {
          momentum.push(null);
        } else {
          momentum.push(sourceValues[i] - sourceValues[i - period]);
        }
      }

      return { momentum: momentum };
    },
    series: [
      { type: "line", output: "momentum", colorIndex: 0, label: function(parameters) { return "Momentum (" + parameters.period + ")"; } }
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
