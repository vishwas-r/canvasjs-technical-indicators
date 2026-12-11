/* Elder's Force Index. Pane. Works only in StockChart. Needs volume.
 * { type: "efi", period: 13, paneHeight: 120 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;

  window.TechnicalIndicators.register({
    type: "efi",
    name: "Elder's Force Index",
    placement: "pane",
    requiresOhlc: false,
    requiresVolume: true,
    defaults: { period: 13 },
    integerParameters: ["period"],
    calculate: function(candles, parameters) {
      var rawForce = [];

      if(candles.length > 0) {
        rawForce.push(null);
      }

      for(var i = 1; i < candles.length; i++) {
        rawForce.push((candles[i].close - candles[i - 1].close) * candles[i].volume);
      }

      return { forceIndex: calculations.exponentialSmoothing(rawForce, parameters.period, 2 / (parameters.period + 1)) };
    },
    series: [
      { type: "line", output: "forceIndex", colorIndex: 0, label: function(parameters) { return "EFI (" + parameters.period + ")"; } }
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
