/* Chaikin Money Flow. Pane. Works only in StockChart. Needs OHLC and volume.
 * { type: "cmf", period: 20, paneHeight: 120 } */
(function(window) {
  "use strict";

  window.TechnicalIndicators.register({
    type: "cmf",
    name: "Chaikin Money Flow",
    placement: "pane",
    requiresOhlc: true,
    requiresVolume: true,
    defaults: { period: 20 },
    integerParameters: ["period"],
    calculate: function(candles, parameters) {
      var period = parameters.period;
      var moneyFlowVolumes = [];
      var chaikinMoneyFlow = [];
      var highLowRange = 0;
      var multiplier = 0;
      var moneyFlowVolumeSum = 0;
      var volumeSum = 0;

      for(var i = 0; i < candles.length; i++) {
        highLowRange = candles[i].high - candles[i].low;
        multiplier = (highLowRange === 0) ? 0 : ((candles[i].close - candles[i].low) - (candles[i].high - candles[i].close)) / highLowRange;
        moneyFlowVolumes.push(multiplier * candles[i].volume);

        moneyFlowVolumeSum += moneyFlowVolumes[i];
        volumeSum += candles[i].volume;

        if(i >= period) {
          moneyFlowVolumeSum -= moneyFlowVolumes[i - period];
          volumeSum -= candles[i - period].volume;
        }

        if(i < period - 1) {
          chaikinMoneyFlow.push(null);
        } else {
          chaikinMoneyFlow.push(volumeSum === 0 ? 0 : moneyFlowVolumeSum / volumeSum);
        }
      }

      return { chaikinMoneyFlow: chaikinMoneyFlow };
    },
    series: [
      { type: "line", output: "chaikinMoneyFlow", colorIndex: 0, label: function(parameters) { return "CMF (" + parameters.period + ")"; } }
    ],
    paneOptions: function() {
      return {
        axisY: {
          minimum: -1,
          maximum: 1,
          stripLines: [
            { value: 0, color: "#9E9E9E", thickness: 1, lineDashType: "dash" }
          ]
        }
      };
    }
  });
})(window);
