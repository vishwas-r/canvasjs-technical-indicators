/* Bollinger BandWidth. Pane. Works only in StockChart.
 * { type: "bbwidth", period: 20, standardDeviations: 2, source: "close", paneHeight: 120 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;

  window.TechnicalIndicators.register({
    type: "bbwidth",
    name: "Bollinger BandWidth",
    placement: "pane",
    requiresOhlc: false,
    requiresVolume: false,
    defaults: { period: 20, standardDeviations: 2, source: "close" },
    integerParameters: ["period"],
    calculate: function(candles, parameters) {
      var bands = calculations.bollingerBands(calculations.extractValues(candles, parameters.source), parameters.period, parameters.standardDeviations);
      var bandWidth = [];

      for(var i = 0; i < bands.middleBand.length; i++) {
        if(isNullOrUndefined(bands.upperBand[i]) || isNullOrUndefined(bands.lowerBand[i]) || isNullOrUndefined(bands.middleBand[i])) {
          bandWidth.push(null);
        } else {
          bandWidth.push(bands.middleBand[i] === 0 ? 0 : ((bands.upperBand[i] - bands.lowerBand[i]) / bands.middleBand[i]) * 100);
        }
      }

      return { bandWidth: bandWidth };
    },
    series: [
      { type: "line", output: "bandWidth", colorIndex: 0, label: function(parameters) { return "BB Width (" + parameters.period + ", " + parameters.standardDeviations + ")"; } }
    ]
  });
})(window);
