/* McGinley Dynamic. Overlay. Works in Chart and StockChart.
 * { type: "mcginley", period: 14, factor: 0.6, source: "close" } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;
  var isFiniteNumber = window.TechnicalIndicators.isFiniteNumber;

  window.TechnicalIndicators.register({
    type: "mcginley",
    name: "McGinley Dynamic",
    placement: "overlay",
    requiresOhlc: false,
    requiresVolume: false,
    defaults: { period: 14, factor: 0.6, source: "close" },
    integerParameters: ["period"],
    validate: function(parameters) {
      if(!isFiniteNumber(parameters.factor) || parameters.factor <= 0) {
        return "factor must be a positive number";
      }

      return null;
    },
    calculate: function(candles, parameters) {
      var sourceValues = calculations.extractValues(candles, parameters.source);
      var mcGinleyDynamic = [];
      var previousValue = null;
      var ratio = 0;
      var denominator = 0;

      for(var i = 0; i < sourceValues.length; i++) {
        if(isNullOrUndefined(sourceValues[i])) {
          mcGinleyDynamic.push(null);
        } else if(isNullOrUndefined(previousValue)) {
          previousValue = sourceValues[i];
          mcGinleyDynamic.push(previousValue);
        } else if(previousValue === 0 || sourceValues[i] <= 0) {
          previousValue = sourceValues[i];
          mcGinleyDynamic.push(previousValue);
        } else {
          ratio = sourceValues[i] / previousValue;
          denominator = parameters.factor * parameters.period * Math.pow(ratio, 4);
          previousValue = (denominator === 0 || !isFiniteNumber(denominator)) ? previousValue : previousValue + (sourceValues[i] - previousValue) / denominator;
          mcGinleyDynamic.push(previousValue);
        }
      }

      return { mcGinleyDynamic: mcGinleyDynamic };
    },
    series: [
      { type: "line", output: "mcGinleyDynamic", colorIndex: 0, label: function(parameters) { return "McGinley (" + parameters.period + ")"; } }
    ]
  });
})(window);
