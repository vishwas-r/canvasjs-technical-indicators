/* Bollinger Bands %b. Pane. Works only in StockChart.
 * { type: "bbpercent", period: 20, standardDeviations: 2, source: "close", paneHeight: 120 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;

  window.TechnicalIndicators.register({
    type: "bbpercent",
    name: "Bollinger Bands %b",
    placement: "pane",
    requiresOhlc: false,
    requiresVolume: false,
    defaults: { period: 20, standardDeviations: 2, source: "close" },
    integerParameters: ["period"],
    calculate: function(candles, parameters) {
      var sourceValues = calculations.extractValues(candles, parameters.source);
      var bands = calculations.bollingerBands(sourceValues, parameters.period, parameters.standardDeviations);
      var percentB = [];
      var bandSpan = 0;

      for(var i = 0; i < sourceValues.length; i++) {
        if(isNullOrUndefined(bands.upperBand[i]) || isNullOrUndefined(bands.lowerBand[i]) || isNullOrUndefined(sourceValues[i])) {
          percentB.push(null);
        } else {
          bandSpan = bands.upperBand[i] - bands.lowerBand[i];
          percentB.push(bandSpan === 0 ? 0.5 : (sourceValues[i] - bands.lowerBand[i]) / bandSpan);
        }
      }

      return { percentB: percentB };
    },
    series: [
      { type: "line", output: "percentB", colorIndex: 0, label: function(parameters) { return "BB %b (" + parameters.period + ", " + parameters.standardDeviations + ")"; } }
    ],
    paneOptions: function() {
      return {
        axisY: {
          stripLines: [
            { value: 1, color: "#9E9E9E", thickness: 1, lineDashType: "dash" },
            { value: 0, color: "#9E9E9E", thickness: 1, lineDashType: "dash" }
          ]
        }
      };
    }
  });
})(window);
