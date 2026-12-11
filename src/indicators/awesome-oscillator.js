/* Awesome Oscillator. Pane. Works only in StockChart. Needs OHLC data.
 * { type: "ao", fastPeriod: 5, slowPeriod: 34, paneHeight: 120 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;

  window.TechnicalIndicators.register({
    type: "ao",
    name: "Awesome Oscillator",
    placement: "pane",
    requiresOhlc: true,
    requiresVolume: false,
    defaults: { fastPeriod: 5, slowPeriod: 34 },
    integerParameters: ["fastPeriod", "slowPeriod"],
    validate: function(parameters) {
      if(parameters.fastPeriod >= parameters.slowPeriod) {
        return "fastPeriod must be smaller than slowPeriod";
      }

      return null;
    },
    calculate: function(candles, parameters) {
      var midpoints = [];

      for(var i = 0; i < candles.length; i++) {
        midpoints.push((candles[i].high + candles[i].low) / 2);
      }

      var fastAverage = calculations.simpleMovingAverage(midpoints, parameters.fastPeriod);
      var slowAverage = calculations.simpleMovingAverage(midpoints, parameters.slowPeriod);
      var awesomeOscillator = calculations.subtract(fastAverage, slowAverage);
      var changeDirection = [];

      for(var j = 0; j < awesomeOscillator.length; j++) {
        if(isNullOrUndefined(awesomeOscillator[j])) {
          changeDirection.push(null);
        } else if(j === 0 || isNullOrUndefined(awesomeOscillator[j - 1]) || awesomeOscillator[j] >= awesomeOscillator[j - 1]) {
          changeDirection.push(1);
        } else {
          changeDirection.push(-1);
        }
      }

      return { awesomeOscillator: awesomeOscillator, changeDirection: changeDirection };
    },
    series: [
      { type: "column", output: "awesomeOscillator", colorOutput: "changeDirection", colorIndex: 0, label: "Awesome Oscillator" }
    ],
    paneOptions: function() {
      return {
        axisY: {
          stripLines: [
            { value: 0, color: "#9E9E9E", thickness: 1, lineDashType: "dash" }
          ]
        }
      };
    }
  });
})(window);
