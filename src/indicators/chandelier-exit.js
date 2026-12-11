/* Chandelier Exit. Overlay. Works in Chart and StockChart. Needs OHLC data.
 * { type: "chandelier", period: 22, multiplier: 3 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;
  var isFiniteNumber = window.TechnicalIndicators.isFiniteNumber;

  window.TechnicalIndicators.register({
    type: "chandelier",
    name: "Chandelier Exit",
    placement: "overlay",
    requiresOhlc: true,
    requiresVolume: false,
    defaults: { period: 22, multiplier: 3 },
    integerParameters: ["period"],
    validate: function(parameters) {
      if(!isFiniteNumber(parameters.multiplier) || parameters.multiplier <= 0) {
        return "multiplier must be a positive number";
      }

      return null;
    },
    calculate: function(candles, parameters) {
      var period = parameters.period;
      var multiplier = parameters.multiplier;
      var averageTrueRanges = calculations.exponentialSmoothing(calculations.trueRange(candles), period, 1 / period);
      var highestHighs = calculations.rollingExtreme(calculations.extractValues(candles, "high"), period, true);
      var lowestLows = calculations.rollingExtreme(calculations.extractValues(candles, "low"), period, false);
      var longStopSeries = [];
      var shortStopSeries = [];
      var longStop = null;
      var shortStop = null;
      var previousLongStop = null;
      var previousShortStop = null;
      var trendDirection = 1;
      var rawLongStop = 0;
      var rawShortStop = 0;

      for(var i = 0; i < candles.length; i++) {
        if(isNullOrUndefined(averageTrueRanges[i]) || isNullOrUndefined(highestHighs[i]) || isNullOrUndefined(lowestLows[i])) {
          longStopSeries.push(null);
          shortStopSeries.push(null);
        } else {
          rawLongStop = highestHighs[i] - multiplier * averageTrueRanges[i];
          rawShortStop = lowestLows[i] + multiplier * averageTrueRanges[i];

          if(isNullOrUndefined(previousLongStop) || isNullOrUndefined(previousShortStop)) {
            longStop = rawLongStop;
            shortStop = rawShortStop;
            trendDirection = (candles[i].close >= (rawLongStop + rawShortStop) / 2) ? 1 : -1;
          } else {
            longStop = (candles[i - 1].close > previousLongStop) ? Math.max(rawLongStop, previousLongStop) : rawLongStop;
            shortStop = (candles[i - 1].close < previousShortStop) ? Math.min(rawShortStop, previousShortStop) : rawShortStop;

            if(candles[i].close > previousShortStop) {
              trendDirection = 1;
            } else if(candles[i].close < previousLongStop) {
              trendDirection = -1;
            }
          }

          previousLongStop = longStop;
          previousShortStop = shortStop;

          if(trendDirection === 1) {
            longStopSeries.push(longStop);
            shortStopSeries.push(null);
          } else {
            longStopSeries.push(null);
            shortStopSeries.push(shortStop);
          }
        }
      }

      return { longStop: longStopSeries, shortStop: shortStopSeries };
    },
    series: [
      { type: "line", output: "longStop", breakOnNull: true, trendColor: "positive", label: function(parameters) { return "Chandelier Long (" + parameters.period + ", " + parameters.multiplier + ")"; }, seriesOptions: { connectNullData: false } },
      { type: "line", output: "shortStop", breakOnNull: true, trendColor: "negative", label: function(parameters) { return "Chandelier Short (" + parameters.period + ", " + parameters.multiplier + ")"; }, seriesOptions: { connectNullData: false } }
    ]
  });
})(window);
