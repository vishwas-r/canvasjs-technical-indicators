/* Aroon. Pane. Works only in StockChart. Needs OHLC data.
 * { type: "aroon", period: 14, overbought: 70, oversold: 30, paneHeight: 120 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;

  window.TechnicalIndicators.register({
    type: "aroon",
    name: "Aroon",
    placement: "pane",
    requiresOhlc: true,
    requiresVolume: false,
    defaults: { period: 14, overbought: 70, oversold: 30 },
    integerParameters: ["period"],
    calculate: function(candles, parameters) {
      return calculations.aroon(candles, parameters.period);
    },
    series: [
      { type: "line", output: "aroonUp", trendColor: "positive", label: function(parameters) { return "Aroon Up (" + parameters.period + ")"; } },
      { type: "line", output: "aroonDown", trendColor: "negative", label: function(parameters) { return "Aroon Down (" + parameters.period + ")"; } }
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
