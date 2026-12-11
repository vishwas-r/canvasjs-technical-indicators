/* True Strength Index. Pane. Works only in StockChart.
 * { type: "tsi", longPeriod: 25, shortPeriod: 13, signalPeriod: 13, source: "close", paneHeight: 120 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;

  window.TechnicalIndicators.register({
    type: "tsi",
    name: "True Strength Index",
    placement: "pane",
    requiresOhlc: false,
    requiresVolume: false,
    defaults: { longPeriod: 25, shortPeriod: 13, signalPeriod: 13, source: "close" },
    integerParameters: ["longPeriod", "shortPeriod", "signalPeriod"],
    calculate: function(candles, parameters) {
      var sourceValues = calculations.extractValues(candles, parameters.source);
      var momentum = [];
      var absoluteMomentum = [];
      var difference = 0;

      if(sourceValues.length > 0) {
        momentum.push(null);
        absoluteMomentum.push(null);
      }

      for(var i = 1; i < sourceValues.length; i++) {
        if(isNullOrUndefined(sourceValues[i]) || isNullOrUndefined(sourceValues[i - 1])) {
          momentum.push(null);
          absoluteMomentum.push(null);
        } else {
          difference = sourceValues[i] - sourceValues[i - 1];
          momentum.push(difference);
          absoluteMomentum.push(Math.abs(difference));
        }
      }

      var longFactor = 2 / (parameters.longPeriod + 1);
      var shortFactor = 2 / (parameters.shortPeriod + 1);
      var doubleSmoothedMomentum = calculations.exponentialSmoothing(calculations.exponentialSmoothing(momentum, parameters.longPeriod, longFactor), parameters.shortPeriod, shortFactor);
      var doubleSmoothedAbs = calculations.exponentialSmoothing(calculations.exponentialSmoothing(absoluteMomentum, parameters.longPeriod, longFactor), parameters.shortPeriod, shortFactor);
      var trueStrengthIndex = [];

      for(var j = 0; j < sourceValues.length; j++) {
        if(isNullOrUndefined(doubleSmoothedMomentum[j]) || isNullOrUndefined(doubleSmoothedAbs[j])) {
          trueStrengthIndex.push(null);
        } else {
          trueStrengthIndex.push(doubleSmoothedAbs[j] === 0 ? 0 : (doubleSmoothedMomentum[j] / doubleSmoothedAbs[j]) * 100);
        }
      }

      return {
        trueStrengthIndex: trueStrengthIndex,
        signalLine: calculations.exponentialSmoothing(trueStrengthIndex, parameters.signalPeriod, 2 / (parameters.signalPeriod + 1))
      };
    },
    series: [
      { type: "line", output: "trueStrengthIndex", colorIndex: 0, label: function(parameters) { return "TSI (" + parameters.longPeriod + ", " + parameters.shortPeriod + ")"; } },
      { type: "line", output: "signalLine", colorIndex: 1, label: function(parameters) { return "Signal (" + parameters.signalPeriod + ")"; } }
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
