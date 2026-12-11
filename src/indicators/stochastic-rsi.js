/* Stochastic RSI. Pane. Works only in StockChart.
 * { type: "stochrsi", rsiPeriod: 14, stochPeriod: 14, kPeriod: 3, dPeriod: 3, overbought: 80, oversold: 20, source: "close", paneHeight: 120 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;

  window.TechnicalIndicators.register({
    type: "stochrsi",
    name: "Stochastic RSI",
    placement: "pane",
    requiresOhlc: false,
    requiresVolume: false,
    defaults: { rsiPeriod: 14, stochPeriod: 14, kPeriod: 3, dPeriod: 3, overbought: 80, oversold: 20, source: "close" },
    integerParameters: ["rsiPeriod", "stochPeriod", "kPeriod", "dPeriod"],
    calculate: function(candles, parameters) {
      var rsiValues = calculations.relativeStrengthIndex(calculations.extractValues(candles, parameters.source), parameters.rsiPeriod);
      var highestRsi = calculations.rollingExtreme(rsiValues, parameters.stochPeriod, true);
      var lowestRsi = calculations.rollingExtreme(rsiValues, parameters.stochPeriod, false);
      var rawStochasticRsi = [];
      var rsiRange = 0;

      for(var i = 0; i < rsiValues.length; i++) {
        if(isNullOrUndefined(rsiValues[i]) || isNullOrUndefined(highestRsi[i]) || isNullOrUndefined(lowestRsi[i])) {
          rawStochasticRsi.push(null);
        } else {
          rsiRange = highestRsi[i] - lowestRsi[i];
          rawStochasticRsi.push(rsiRange === 0 ? 50 : ((rsiValues[i] - lowestRsi[i]) / rsiRange) * 100);
        }
      }

      var kLine = (parameters.kPeriod === 1) ? rawStochasticRsi : calculations.simpleMovingAverage(rawStochasticRsi, parameters.kPeriod);
      var dLine = (parameters.dPeriod === 1) ? kLine : calculations.simpleMovingAverage(kLine, parameters.dPeriod);

      return { kLine: kLine, dLine: dLine };
    },
    series: [
      { type: "line", output: "kLine", colorIndex: 0, label: function(parameters) { return "Stoch RSI %K (" + parameters.rsiPeriod + ", " + parameters.stochPeriod + ", " + parameters.kPeriod + ", " + parameters.dPeriod + ")"; } },
      { type: "line", output: "dLine", colorIndex: 1, label: "%D" }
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
