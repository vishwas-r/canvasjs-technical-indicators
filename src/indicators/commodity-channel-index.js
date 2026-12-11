/* Commodity Channel Index. Pane. Works only in StockChart. Needs OHLC data.
 * { type: "cci", period: 20, overbought: 100, oversold: -100, paneHeight: 120 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;

  window.TechnicalIndicators.register({
    type: "cci",
    name: "Commodity Channel Index",
    placement: "pane",
    requiresOhlc: true,
    requiresVolume: false,
    defaults: { period: 20, overbought: 100, oversold: -100 },
    integerParameters: ["period"],
    calculate: function(candles, parameters) {
      var period = parameters.period;
      var typicalPrices = [];
      var commodityChannelIndex = [];
      var deviationSum = 0;
      var meanDeviation = 0;

      for(var i = 0; i < candles.length; i++) {
        typicalPrices.push((candles[i].high + candles[i].low + candles[i].close) / 3);
      }

      var movingAverages = calculations.simpleMovingAverage(typicalPrices, period);

      for(var j = 0; j < typicalPrices.length; j++) {
        if(isNullOrUndefined(movingAverages[j])) {
          commodityChannelIndex.push(null);
        } else {
          deviationSum = 0;

          for(var k = j - period + 1; k <= j; k++) {
            deviationSum += Math.abs(typicalPrices[k] - movingAverages[j]);
          }

          meanDeviation = deviationSum / period;
          commodityChannelIndex.push(meanDeviation === 0 ? 0 : (typicalPrices[j] - movingAverages[j]) / (0.015 * meanDeviation));
        }
      }

      return { commodityChannelIndex: commodityChannelIndex };
    },
    series: [
      { type: "line", output: "commodityChannelIndex", colorIndex: 0, label: function(parameters) { return "CCI (" + parameters.period + ")"; } }
    ],
    paneOptions: function(parameters) {
      return {
        axisY: {
          stripLines: [
            { value: parameters.overbought, color: "#9E9E9E", thickness: 1, lineDashType: "dash" },
            { value: parameters.oversold, color: "#9E9E9E", thickness: 1, lineDashType: "dash" }
          ]
        }
      };
    }
  });
})(window);
