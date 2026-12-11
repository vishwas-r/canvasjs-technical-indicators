/* Ichimoku Cloud. Overlay. Works in Chart and StockChart. Needs OHLC data.
 * { type: "ichimoku", conversionPeriod: 9, basePeriod: 26, spanBPeriod: 52, displacement: 26 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;

  function midpointAverage(highs, lows, period) {
    var highestHighs = calculations.rollingExtreme(highs, period, true);
    var lowestLows = calculations.rollingExtreme(lows, period, false);
    var midpoints = [];

    for(var i = 0; i < highs.length; i++) {
      if(isNullOrUndefined(highestHighs[i]) || isNullOrUndefined(lowestLows[i])) {
        midpoints.push(null);
      } else {
        midpoints.push((highestHighs[i] + lowestLows[i]) / 2);
      }
    }

    return midpoints;
  }

  function forwardDisplacement(parameters) {
    return parameters.displacement;
  }

  function backwardDisplacement(parameters) {
    return -parameters.displacement;
  }

  window.TechnicalIndicators.register({
    type: "ichimoku",
    name: "Ichimoku Cloud",
    placement: "overlay",
    requiresOhlc: true,
    requiresVolume: false,
    defaults: { conversionPeriod: 9, basePeriod: 26, spanBPeriod: 52, displacement: 26 },
    integerParameters: ["conversionPeriod", "basePeriod", "spanBPeriod", "displacement"],
    calculate: function(candles, parameters) {
      var highs = calculations.extractValues(candles, "high");
      var lows = calculations.extractValues(candles, "low");
      var closes = calculations.extractValues(candles, "close");
      var tenkanSen = midpointAverage(highs, lows, parameters.conversionPeriod);
      var kijunSen = midpointAverage(highs, lows, parameters.basePeriod);
      var senkouSpanB = midpointAverage(highs, lows, parameters.spanBPeriod);
      var senkouSpanA = [];
      var bullishCloudA = [];
      var bullishCloudB = [];
      var bearishCloudA = [];
      var bearishCloudB = [];

      for(var i = 0; i < candles.length; i++) {
        if(isNullOrUndefined(tenkanSen[i]) || isNullOrUndefined(kijunSen[i])) {
          senkouSpanA.push(null);
        } else {
          senkouSpanA.push((tenkanSen[i] + kijunSen[i]) / 2);
        }

        if(isNullOrUndefined(senkouSpanA[i]) || isNullOrUndefined(senkouSpanB[i])) {
          bullishCloudA.push(null);
          bullishCloudB.push(null);
          bearishCloudA.push(null);
          bearishCloudB.push(null);
        } else if(senkouSpanA[i] >= senkouSpanB[i]) {
          bullishCloudA.push(senkouSpanA[i]);
          bullishCloudB.push(senkouSpanB[i]);
          bearishCloudA.push(null);
          bearishCloudB.push(null);
        } else {
          bullishCloudA.push(null);
          bullishCloudB.push(null);
          bearishCloudA.push(senkouSpanB[i]);
          bearishCloudB.push(senkouSpanA[i]);
        }
      }

      return {
        tenkanSen: tenkanSen,
        kijunSen: kijunSen,
        chikouSpan: closes,
        senkouSpanA: senkouSpanA,
        senkouSpanB: senkouSpanB,
        bullishCloudA: bullishCloudA,
        bullishCloudB: bullishCloudB,
        bearishCloudA: bearishCloudA,
        bearishCloudB: bearishCloudB
      };
    },
    series: [
      { type: "rangeArea", outputs: ["bullishCloudA", "bullishCloudB"], offset: forwardDisplacement, breakOnNull: true, trendColor: "positive", label: "Kumo Bullish", seriesOptions: { showInLegend: false, lineThickness: 0, fillOpacity: 0.14, connectNullData: false } },
      { type: "rangeArea", outputs: ["bearishCloudA", "bearishCloudB"], offset: forwardDisplacement, breakOnNull: true, trendColor: "negative", label: "Kumo Bearish", seriesOptions: { showInLegend: false, lineThickness: 0, fillOpacity: 0.14, connectNullData: false } },
      { type: "line", output: "tenkanSen", colorIndex: 0, label: function(parameters) { return "Tenkan-sen (" + parameters.conversionPeriod + ")"; }, seriesOptions: { lineThickness: 1.5 } },
      { type: "line", output: "kijunSen", colorIndex: 1, label: function(parameters) { return "Kijun-sen (" + parameters.basePeriod + ")"; }, seriesOptions: { lineThickness: 1.5 } },
      { type: "line", output: "chikouSpan", offset: backwardDisplacement, colorIndex: 2, label: function(parameters) { return "Chikou Span (" + parameters.displacement + ")"; }, seriesOptions: { lineThickness: 1.5 } },
      { type: "line", output: "senkouSpanA", offset: forwardDisplacement, trendColor: "positive", label: "Senkou Span A", seriesOptions: { lineThickness: 1 } },
      { type: "line", output: "senkouSpanB", offset: forwardDisplacement, trendColor: "negative", label: function(parameters) { return "Senkou Span B (" + parameters.spanBPeriod + ")"; }, seriesOptions: { lineThickness: 1 } }
    ]
  });
})(window);
