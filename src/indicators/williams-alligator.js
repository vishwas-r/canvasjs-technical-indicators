/* Williams Alligator. Overlay. Works in Chart and StockChart. Needs OHLC data.
 * { type: "alligator", jawPeriod: 13, jawOffset: 8, teethPeriod: 8, teethOffset: 5, lipsPeriod: 5, lipsOffset: 3 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;

  function jawShift(parameters) { return parameters.jawOffset; }
  function teethShift(parameters) { return parameters.teethOffset; }
  function lipsShift(parameters) { return parameters.lipsOffset; }

  window.TechnicalIndicators.register({
    type: "alligator",
    name: "Williams Alligator",
    placement: "overlay",
    requiresOhlc: true,
    requiresVolume: false,
    defaults: { jawPeriod: 13, jawOffset: 8, teethPeriod: 8, teethOffset: 5, lipsPeriod: 5, lipsOffset: 3 },
    integerParameters: ["jawPeriod", "jawOffset", "teethPeriod", "teethOffset", "lipsPeriod", "lipsOffset"],
    calculate: function(candles, parameters) {
      var midpoints = [];

      for(var i = 0; i < candles.length; i++) {
        midpoints.push((candles[i].high + candles[i].low) / 2);
      }

      return {
        jaw: calculations.exponentialSmoothing(midpoints, parameters.jawPeriod, 1 / parameters.jawPeriod),
        teeth: calculations.exponentialSmoothing(midpoints, parameters.teethPeriod, 1 / parameters.teethPeriod),
        lips: calculations.exponentialSmoothing(midpoints, parameters.lipsPeriod, 1 / parameters.lipsPeriod)
      };
    },
    series: [
      { type: "line", output: "jaw", offset: jawShift, colorIndex: 0, label: function(parameters) { return "Jaw (" + parameters.jawPeriod + ", " + parameters.jawOffset + ")"; } },
      { type: "line", output: "teeth", offset: teethShift, colorIndex: 4, label: function(parameters) { return "Teeth (" + parameters.teethPeriod + ", " + parameters.teethOffset + ")"; } },
      { type: "line", output: "lips", offset: lipsShift, colorIndex: 3, label: function(parameters) { return "Lips (" + parameters.lipsPeriod + ", " + parameters.lipsOffset + ")"; } }
    ]
  });
})(window);
