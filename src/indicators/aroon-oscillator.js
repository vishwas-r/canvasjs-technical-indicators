/* Aroon Oscillator. Pane. Works only in StockChart. Needs OHLC data.
 * { type: "aroonosc", period: 14, paneHeight: 120 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;

  window.TechnicalIndicators.register({
    type: "aroonosc",
    name: "Aroon Oscillator",
    placement: "pane",
    requiresOhlc: true,
    requiresVolume: false,
    defaults: { period: 14 },
    integerParameters: ["period"],
    calculate: function(candles, parameters) {
      var lines = calculations.aroon(candles, parameters.period);

      return { aroonOscillator: calculations.subtract(lines.aroonUp, lines.aroonDown) };
    },
    series: [
      { type: "line", output: "aroonOscillator", colorIndex: 0, label: function(parameters) { return "Aroon Osc (" + parameters.period + ")"; } }
    ],
    paneOptions: function() {
      return {
        axisY: {
          minimum: -100,
          maximum: 100,
          stripLines: [
            { value: 0, color: "#9E9E9E", thickness: 1, lineDashType: "dash" }
          ]
        }
      };
    }
  });
})(window);
