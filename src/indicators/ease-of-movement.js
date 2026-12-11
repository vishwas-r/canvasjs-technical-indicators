/* Ease of Movement. Pane. Works only in StockChart. Needs OHLC and volume.
 * { type: "eom", period: 14, divisor: 10000, paneHeight: 120 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isFiniteNumber = window.TechnicalIndicators.isFiniteNumber;

  window.TechnicalIndicators.register({
    type: "eom",
    name: "Ease of Movement",
    placement: "pane",
    requiresOhlc: true,
    requiresVolume: true,
    defaults: { period: 14, divisor: 10000 },
    integerParameters: ["period"],
    validate: function(parameters) {
      if(!isFiniteNumber(parameters.divisor) || parameters.divisor <= 0) {
        return "divisor must be a positive number";
      }

      return null;
    },
    calculate: function(candles, parameters) {
      var rawEaseOfMovement = [];
      var distanceMoved = 0;
      var highLowRange = 0;
      var boxRatio = 0;

      if(candles.length > 0) {
        rawEaseOfMovement.push(null);
      }

      for(var i = 1; i < candles.length; i++) {
        distanceMoved = ((candles[i].high + candles[i].low) / 2) - ((candles[i - 1].high + candles[i - 1].low) / 2);
        highLowRange = candles[i].high - candles[i].low;
        boxRatio = (highLowRange === 0) ? 0 : (candles[i].volume / parameters.divisor) / highLowRange;
        rawEaseOfMovement.push(boxRatio === 0 ? 0 : distanceMoved / boxRatio);
      }

      return { easeOfMovement: calculations.simpleMovingAverage(rawEaseOfMovement, parameters.period) };
    },
    series: [
      { type: "line", output: "easeOfMovement", colorIndex: 0, label: function(parameters) { return "EOM (" + parameters.period + ")"; } }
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
