/* Chaikin Oscillator. Pane. Works only in StockChart. Needs OHLC and volume.
 * { type: "cho", fastPeriod: 3, slowPeriod: 10, paneHeight: 120 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;

  window.TechnicalIndicators.register({
    type: "cho",
    name: "Chaikin Oscillator",
    placement: "pane",
    requiresOhlc: true,
    requiresVolume: true,
    defaults: { fastPeriod: 3, slowPeriod: 10 },
    integerParameters: ["fastPeriod", "slowPeriod"],
    validate: function(parameters) {
      if(parameters.fastPeriod >= parameters.slowPeriod) {
        return "fastPeriod must be smaller than slowPeriod";
      }

      return null;
    },
    calculate: function(candles, parameters) {
      var distributionLine = calculations.accumulationDistribution(candles);
      var fastAverage = calculations.exponentialSmoothing(distributionLine, parameters.fastPeriod, 2 / (parameters.fastPeriod + 1));
      var slowAverage = calculations.exponentialSmoothing(distributionLine, parameters.slowPeriod, 2 / (parameters.slowPeriod + 1));

      return { chaikinOscillator: calculations.subtract(fastAverage, slowAverage) };
    },
    series: [
      { type: "line", output: "chaikinOscillator", colorIndex: 0, label: function(parameters) { return "Chaikin Osc (" + parameters.fastPeriod + ", " + parameters.slowPeriod + ")"; } }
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
