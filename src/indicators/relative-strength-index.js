/* Relative Strength Index (Wilder). Pane. Works only in StockChart.
 * { type: "rsi", period: 14, overbought: 70, oversold: 30, source: "close", paneHeight: 120 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;

  window.TechnicalIndicators.register({
    type: "rsi",
    name: "Relative Strength Index",
    placement: "pane",
    requiresOhlc: false,
    requiresVolume: false,
    defaults: { period: 14, overbought: 70, oversold: 30, source: "close" },
    integerParameters: ["period"],
    calculate: function(candles, parameters) {
      return {
        relativeStrengthIndex: calculations.relativeStrengthIndex(calculations.extractValues(candles, parameters.source), parameters.period)
      };
    },
    series: [
      { type: "line", output: "relativeStrengthIndex", colorIndex: 0, label: function(parameters) { return "RSI (" + parameters.period + ")"; } }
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
