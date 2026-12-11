/* Volume-Weighted Moving Average. Overlay. Works in Chart and StockChart. Needs volume.
 * { type: "vwma", period: 20, source: "close" } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;

  window.TechnicalIndicators.register({
    type: "vwma",
    name: "Volume-Weighted Moving Average",
    placement: "overlay",
    requiresOhlc: false,
    requiresVolume: true,
    defaults: { period: 20, source: "close" },
    integerParameters: ["period"],
    calculate: function(candles, parameters) {
      var period = parameters.period;
      var sourceValues = calculations.extractValues(candles, parameters.source);
      var simpleAverages = calculations.simpleMovingAverage(sourceValues, period);
      var weightedValues = [];
      var volumeWeightedMovingAverage = [];
      var priceVolumeSum = 0;
      var volumeSum = 0;

      for(var i = 0; i < candles.length; i++) {
        weightedValues.push(sourceValues[i] * candles[i].volume);
        priceVolumeSum += weightedValues[i];
        volumeSum += candles[i].volume;

        if(i >= period) {
          priceVolumeSum -= weightedValues[i - period];
          volumeSum -= candles[i - period].volume;
        }

        if(i < period - 1) {
          volumeWeightedMovingAverage.push(null);
        } else {
          volumeWeightedMovingAverage.push(volumeSum === 0 ? simpleAverages[i] : priceVolumeSum / volumeSum);
        }
      }

      return { volumeWeightedMovingAverage: volumeWeightedMovingAverage };
    },
    series: [
      { type: "line", output: "volumeWeightedMovingAverage", colorIndex: 0, label: function(parameters) { return "VWMA (" + parameters.period + ")"; } }
    ]
  });
})(window);
