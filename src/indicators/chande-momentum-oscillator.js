/* Chande Momentum Oscillator. Pane. Works only in StockChart.
 * { type: "cmo", period: 9, overbought: 50, oversold: -50, source: "close", paneHeight: 120 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;

  window.TechnicalIndicators.register({
    type: "cmo",
    name: "Chande Momentum Oscillator",
    placement: "pane",
    requiresOhlc: false,
    requiresVolume: false,
    defaults: { period: 9, overbought: 50, oversold: -50, source: "close" },
    integerParameters: ["period"],
    calculate: function(candles, parameters) {
      var period = parameters.period;
      var sourceValues = calculations.extractValues(candles, parameters.source);
      var gains = [];
      var losses = [];
      var chandeMomentumOscillator = [];
      var gainSum = 0;
      var lossSum = 0;
      var change = 0;

      if(sourceValues.length > 0) {
        gains.push(0);
        losses.push(0);
        chandeMomentumOscillator.push(null);
      }

      for(var i = 1; i < sourceValues.length; i++) {
        change = sourceValues[i] - sourceValues[i - 1];
        gains.push(change > 0 ? change : 0);
        losses.push(change < 0 ? -change : 0);
        gainSum += gains[i];
        lossSum += losses[i];

        if(i > period) {
          gainSum -= gains[i - period];
          lossSum -= losses[i - period];
        }

        if(i < period) {
          chandeMomentumOscillator.push(null);
        } else {
          chandeMomentumOscillator.push((gainSum + lossSum === 0) ? 0 : ((gainSum - lossSum) / (gainSum + lossSum)) * 100);
        }
      }

      return { chandeMomentumOscillator: chandeMomentumOscillator };
    },
    series: [
      { type: "line", output: "chandeMomentumOscillator", colorIndex: 0, label: function(parameters) { return "CMO (" + parameters.period + ")"; } }
    ],
    paneOptions: function(parameters) {
      return {
        axisY: {
          minimum: -100,
          maximum: 100,
          stripLines: [
            { value: parameters.overbought, color: "#9E9E9E", thickness: 1, lineDashType: "dash" },
            { value: 0, color: "#9E9E9E", thickness: 1, lineDashType: "dash" },
            { value: parameters.oversold, color: "#9E9E9E", thickness: 1, lineDashType: "dash" }
          ]
        }
      };
    }
  });
})(window);
