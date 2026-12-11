/* Money Flow Index. Pane. Works only in StockChart. Needs OHLC and volume.
 * { type: "mfi", period: 14, overbought: 80, oversold: 20, paneHeight: 120 } */
(function(window) {
  "use strict";

  window.TechnicalIndicators.register({
    type: "mfi",
    name: "Money Flow Index",
    placement: "pane",
    requiresOhlc: true,
    requiresVolume: true,
    defaults: { period: 14, overbought: 80, oversold: 20 },
    integerParameters: ["period"],
    calculate: function(candles, parameters) {
      var period = parameters.period;
      var typicalPrices = [];
      var positiveFlows = [];
      var negativeFlows = [];
      var moneyFlowIndex = [];
      var rawMoneyFlow = 0;
      var positiveSum = 0;
      var negativeSum = 0;

      for(var i = 0; i < candles.length; i++) {
        typicalPrices.push((candles[i].high + candles[i].low + candles[i].close) / 3);
      }

      if(candles.length > 0) {
        positiveFlows.push(0);
        negativeFlows.push(0);
        moneyFlowIndex.push(null);
      }

      for(var j = 1; j < candles.length; j++) {
        rawMoneyFlow = typicalPrices[j] * candles[j].volume;

        if(typicalPrices[j] > typicalPrices[j - 1]) {
          positiveFlows.push(rawMoneyFlow);
          negativeFlows.push(0);
        } else if(typicalPrices[j] < typicalPrices[j - 1]) {
          positiveFlows.push(0);
          negativeFlows.push(rawMoneyFlow);
        } else {
          positiveFlows.push(0);
          negativeFlows.push(0);
        }

        positiveSum += positiveFlows[j];
        negativeSum += negativeFlows[j];

        if(j > period) {
          positiveSum -= positiveFlows[j - period];
          negativeSum -= negativeFlows[j - period];
        }

        if(j < period) {
          moneyFlowIndex.push(null);
        } else if(positiveSum === 0 && negativeSum === 0) {
          moneyFlowIndex.push(50);
        } else if(negativeSum === 0) {
          moneyFlowIndex.push(100);
        } else {
          moneyFlowIndex.push(100 - 100 / (1 + positiveSum / negativeSum));
        }
      }

      return { moneyFlowIndex: moneyFlowIndex };
    },
    series: [
      { type: "line", output: "moneyFlowIndex", colorIndex: 0, label: function(parameters) { return "MFI (" + parameters.period + ")"; } }
    ],
    paneOptions: function(parameters) {
      return {
        axisY: {
          minimum: 0,
          maximum: 100,
          stripLines: [
            { value: parameters.overbought, color: "#9E9E9E", thickness: 1, lineDashType: "dash" },
            { value: parameters.oversold, color: "#9E9E9E", thickness: 1, lineDashType: "dash" }
          ]
        }
      };
    }
  });
})(window);
