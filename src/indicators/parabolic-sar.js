/* Parabolic SAR (Wilder). Overlay. Works in Chart and StockChart. Needs OHLC data.
 * { type: "psar", step: 0.02, max: 0.2 } */
(function(window) {
  "use strict";

  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;
  var isFiniteNumber = window.TechnicalIndicators.isFiniteNumber;

  window.TechnicalIndicators.register({
    type: "psar",
    name: "Parabolic SAR",
    placement: "overlay",
    requiresOhlc: true,
    requiresVolume: false,
    defaults: { step: 0.02, max: 0.2 },
    validate: function(parameters) {
      var initialFactor = isNullOrUndefined(parameters.initial) ? parameters.step : parameters.initial;

      if(!isFiniteNumber(parameters.step) || parameters.step <= 0) {
        return "step must be a positive number";
      }

      if(!isFiniteNumber(parameters.max) || parameters.max <= 0) {
        return "max must be a positive number";
      }

      if(!isFiniteNumber(initialFactor) || initialFactor <= 0) {
        return "initial must be a positive number";
      }

      if(initialFactor > parameters.max || parameters.step > parameters.max) {
        return "step and initial must not exceed max";
      }

      return null;
    },
    calculate: function(candles, parameters) {
      var stepFactor = parameters.step;
      var maximumFactor = parameters.max;
      var initialFactor = isNullOrUndefined(parameters.initial) ? stepFactor : parameters.initial;
      var parabolicSar = [];
      var trend = [];

      if(candles.length === 0) {
        return { parabolicSar: parabolicSar, trend: trend };
      }

      parabolicSar.push(null);
      trend.push(null);

      if(candles.length === 1) {
        return { parabolicSar: parabolicSar, trend: trend };
      }

      var isRising = (candles[1].close >= candles[0].close);
      var sarValue = isRising ? candles[0].low : candles[0].high;
      var extremePoint = isRising ? candles[1].high : candles[1].low;
      var accelerationFactor = initialFactor;
      var nextSar = 0;

      parabolicSar.push(sarValue);
      trend.push(isRising ? 1 : -1);

      for(var i = 2; i < candles.length; i++) {
        nextSar = sarValue + accelerationFactor * (extremePoint - sarValue);

        if(isRising === true) {
          /* Cap rising SAR at the prior two lows. */
          nextSar = Math.min(nextSar, candles[i - 1].low, candles[i - 2].low);

          if(candles[i].low < nextSar) {
            isRising = false;
            sarValue = Math.max(extremePoint, candles[i].high, candles[i - 1].high);
            extremePoint = candles[i].low;
            accelerationFactor = initialFactor;
          } else {
            sarValue = nextSar;

            if(candles[i].high > extremePoint) {
              extremePoint = candles[i].high;
              accelerationFactor = Math.min(maximumFactor, accelerationFactor + stepFactor);
            }
          }
        } else {
          /* Floor falling SAR at the prior two highs. */
          nextSar = Math.max(nextSar, candles[i - 1].high, candles[i - 2].high);

          if(candles[i].high > nextSar) {
            isRising = true;
            sarValue = Math.min(extremePoint, candles[i].low, candles[i - 1].low);
            extremePoint = candles[i].high;
            accelerationFactor = initialFactor;
          } else {
            sarValue = nextSar;

            if(candles[i].low < extremePoint) {
              extremePoint = candles[i].low;
              accelerationFactor = Math.min(maximumFactor, accelerationFactor + stepFactor);
            }
          }
        }

        parabolicSar.push(sarValue);
        trend.push(isRising ? 1 : -1);
      }

      return { parabolicSar: parabolicSar, trend: trend };
    },
    series: [
      { type: "scatter", output: "parabolicSar", colorOutput: "trend", colorIndex: 0, label: function(parameters) { return "PSAR (" + parameters.step + ", " + parameters.max + ")"; } }
    ]
  });
})(window);
