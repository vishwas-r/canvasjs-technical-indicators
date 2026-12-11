/* Kaufman's Adaptive Moving Average. Overlay. Works in Chart and StockChart.
 * { type: "kama", period: 10, fastPeriod: 2, slowPeriod: 30, source: "close" } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;

  window.TechnicalIndicators.register({
    type: "kama",
    name: "Kaufman's Adaptive Moving Average",
    placement: "overlay",
    requiresOhlc: false,
    requiresVolume: false,
    defaults: { period: 10, fastPeriod: 2, slowPeriod: 30, source: "close" },
    integerParameters: ["period", "fastPeriod", "slowPeriod"],
    validate: function(parameters) {
      if(parameters.fastPeriod >= parameters.slowPeriod) {
        return "fastPeriod must be smaller than slowPeriod";
      }

      return null;
    },
    calculate: function(candles, parameters) {
      var period = parameters.period;
      var sourceValues = calculations.extractValues(candles, parameters.source);
      var fastConstant = 2 / (parameters.fastPeriod + 1);
      var slowConstant = 2 / (parameters.slowPeriod + 1);
      var adaptiveMovingAverage = [];
      var volatility = 0;
      var direction = 0;
      var efficiencyRatio = 0;
      var smoothingConstant = 0;
      var currentKama = null;

      for(var i = 0; i < sourceValues.length; i++) {
        if(i < period - 1) {
          adaptiveMovingAverage.push(null);
        } else if(i === period - 1) {
          currentKama = sourceValues[i];
          adaptiveMovingAverage.push(currentKama);
        } else {
          direction = Math.abs(sourceValues[i] - sourceValues[i - period]);
          volatility = 0;

          for(var j = i - period + 1; j <= i; j++) {
            volatility += Math.abs(sourceValues[j] - sourceValues[j - 1]);
          }

          efficiencyRatio = (volatility === 0) ? 0 : direction / volatility;
          smoothingConstant = Math.pow(efficiencyRatio * (fastConstant - slowConstant) + slowConstant, 2);
          currentKama = currentKama + smoothingConstant * (sourceValues[i] - currentKama);
          adaptiveMovingAverage.push(currentKama);
        }
      }

      return { kaufmansAdaptiveMovingAverage: adaptiveMovingAverage };
    },
    series: [
      { type: "line", output: "kaufmansAdaptiveMovingAverage", colorIndex: 0, label: function(parameters) { return "KAMA (" + parameters.period + ", " + parameters.fastPeriod + ", " + parameters.slowPeriod + ")"; } }
    ]
  });
})(window);
