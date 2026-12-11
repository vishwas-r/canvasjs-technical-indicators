/* Donchian Channels. Overlay. Works in Chart and StockChart. Needs OHLC data.
 * { type: "donchian", period: 20 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;

  window.TechnicalIndicators.register({
    type: "donchian",
    name: "Donchian Channels",
    placement: "overlay",
    requiresOhlc: true,
    requiresVolume: false,
    defaults: { period: 20 },
    integerParameters: ["period"],
    calculate: function(candles, parameters) {
      var upperBand = calculations.rollingExtreme(calculations.extractValues(candles, "high"), parameters.period, true);
      var lowerBand = calculations.rollingExtreme(calculations.extractValues(candles, "low"), parameters.period, false);
      var middleBand = [];

      for(var i = 0; i < upperBand.length; i++) {
        if(isNullOrUndefined(upperBand[i]) || isNullOrUndefined(lowerBand[i])) {
          middleBand.push(null);
        } else {
          middleBand.push((upperBand[i] + lowerBand[i]) / 2);
        }
      }

      return { upperBand: upperBand, middleBand: middleBand, lowerBand: lowerBand };
    },
    series: [
      { type: "rangeArea", outputs: ["upperBand", "lowerBand"], colorIndex: 0, label: function(parameters) { return "Donchian (" + parameters.period + ")"; } },
      { type: "line", output: "middleBand", colorIndex: 0, label: "Donchian Middle", seriesOptions: { lineThickness: 1, lineDashType: "dash" } }
    ]
  });
})(window);
