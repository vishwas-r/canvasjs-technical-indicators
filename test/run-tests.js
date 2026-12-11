var vm = require("vm"), fs = require("fs");
var path = require("path");
var useMinified = process.argv.indexOf("--min") !== -1;
var useDistribution = process.argv.indexOf("--dist") !== -1 || useMinified;
var base = path.join(__dirname, "..", useDistribution ? "dist" : "src") + path.sep;
var warnings = [];
var context = { console: { warn: function (message) { warnings.push(message); } } };
context.window = context;
vm.createContext(context);
function load(file) { vm.runInContext(fs.readFileSync(base + file, "utf8"), context, { filename: file }); }
if (useDistribution) {
  load(useMinified ? "technical-indicators.min.js" : "technical-indicators.js");
} else {
  load("technical-indicators-core.js");
  fs.readdirSync(base + "indicators").forEach(function (file) { load("indicators/" + file); });
}
console.log("Testing " + (useMinified ? "dist/technical-indicators.min.js" : (useDistribution ? "dist/technical-indicators.js" : "src/")));
var TI = context.TechnicalIndicators;
var failures = 0;
function check(name, condition, detail) { if (!condition) { failures++; } console.log((condition ? "ok   " : "FAIL ") + name + (detail ? "  " + detail : "")); }
function near(actual, expected, tolerance) { return Math.abs(actual - expected) <= (tolerance || 0.01); }

check("registered 54 types", TI.getRegisteredTypes().length === 54, TI.getRegisteredTypes().join(","));

var calc = TI.calculations;
var sma = calc.simpleMovingAverage([1, 2, 3, 4, 5], 3);
check("sma", sma[0] === null && sma[1] === null && sma[2] === 2 && sma[3] === 3 && sma[4] === 4, JSON.stringify(sma));
var ema = calc.exponentialSmoothing([1, 2, 3, 4, 5], 3, 0.5);
check("ema", ema[2] === 2 && ema[3] === 3 && ema[4] === 4, JSON.stringify(ema));

function candlesFromCloses(closes) {
  return closes.map(function (close, index) { return { x: index, y: [close, close + 1, close - 1, close], volume: 100 + index }; });
}
function stockChartFor(closes, indicators) {
  var dataPoints = candlesFromCloses(closes);
  var volumePoints = dataPoints.map(function (point) { return { x: point.x, y: point.volume }; });
  var chart = { options: { charts: [{ data: [{ type: "candlestick", dataPoints: dataPoints }] }, { data: [{ type: "column", dataPoints: volumePoints }] }], indicators: indicators }, renderCount: 0, render: function () { this.renderCount++; } };
  return chart;
}
var wilderCloses = [44.34, 44.09, 44.15, 43.61, 44.33, 44.83, 45.10, 45.42, 45.84, 46.08, 45.89, 46.03, 45.61, 46.28, 46.28, 46.00, 46.03, 46.41, 46.22, 45.64];

var chart = stockChartFor(wilderCloses, [{ type: "rsi", period: 14 }]);
var set = TI.apply(chart);
var rsiPane = chart.options.charts[2];
var rsiPoints = rsiPane.data[0].dataPoints;
check("rsi pane added with height", chart.options.charts.length === 3 && rsiPane.height === 120);
check("rsi first value at index 14 is 70.4641 (independent Wilder calculation)", rsiPoints[0].x === 14 && near(rsiPoints[0].y, 70.4641, 0.001), String(rsiPoints[0].y));
check("rsi second value is 66.2496", near(rsiPoints[1].y, 66.2496, 0.001), String(rsiPoints[1].y));
check("rsi strip lines", rsiPane.axisY.stripLines.length === 2 && rsiPane.axisY.maximum === 100);
check("apply rendered once", chart.renderCount === 1);

var steadyChart = stockChartFor(new Array(61).join("10,").split(",").slice(0, 60).map(Number), [
  { type: "macd" }, { type: "bollinger", period: 5 }, { type: "atr", period: 5 }, { type: "obv", volumeChartIndex: 1, volumeSeriesIndex: 0 }, { type: "stochastic" }, { type: "vwap", reset: "none", volumeChartIndex: 1, volumeSeriesIndex: 0 }]);
var steadySet = TI.apply(steadyChart);
var macdPane = steadyChart.options.charts[2];
check("macd zero on flat series", macdPane.data[1].dataPoints.length > 0 && near(macdPane.data[1].dataPoints[0].y, 0, 1e-9) && macdPane.data[0].dataPoints[0].color === "#26A69A");
var bollingerSeries = steadyChart.options.charts[0].data[1];
check("bollinger rangeArea collapses on flat series", bollingerSeries.type === "rangeArea" && bollingerSeries.dataPoints[0].y[0] === 10 && bollingerSeries.dataPoints[0].y[1] === 10);
check("overlay series appended to price chart", steadyChart.options.charts[0].data.length === 4, String(steadyChart.options.charts[0].data.length));
check("atr is 2 on flat ranges", near(steadyChart.options.charts[3].data[0].dataPoints[0].y, 2));
check("stochastic 50 on zero range? high-low is 2 so close mid", near(steadyChart.options.charts[5].data[0].dataPoints[0].y, 50));
check("vwap is typical price 10", near(steadyChart.options.charts[0].data[3].dataPoints[0].y, 10));
check("obv flat series stays 0", steadyChart.options.charts[4].data[0].dataPoints[5].y === 0);

var risingChart = stockChartFor([1, 2, 3, 4, 5], [{ type: "obv", volumeChartIndex: 1, volumeSeriesIndex: 0 }]);
TI.apply(risingChart);
check("obv accumulates volume", risingChart.options.charts[2].data[0].dataPoints[4].y === 101 + 102 + 103 + 104, String(risingChart.options.charts[2].data[0].dataPoints[4].y));

steadySet.update();
check("update recalculates without adding series", steadyChart.options.charts.length === 6 && steadyChart.options.charts[0].data.length === 4);
check("remove pane", steadySet.remove("macd") === true && steadyChart.options.charts.length === 5);
steadySet.destroy();
check("destroy restores options", steadyChart.options.charts.length === 2 && steadyChart.options.charts[0].data.length === 1);

var plainChart = { options: { data: [{ type: "candlestick", dataPoints: candlesFromCloses(wilderCloses) }], indicators: [{ type: "sma", period: 5 }, { type: "rsi" }, { type: "bollinger" }, { type: "nonsense" }, { type: "ema", period: 0 }] }, render: function () { } };
TI.apply(plainChart);
check("plain chart gets overlays only", plainChart.options.data.length === 1 + 1 + 2, String(plainChart.options.data.length));
check("warning for pane indicator in Chart", warnings.indexOf("TechnicalIndicators: rsi is supported only in StockChart") !== -1, warnings.join(" | "));
check("warning for unknown type", warnings.join("|").indexOf("Unknown indicator") !== -1);
check("warning for invalid period", warnings.join("|").indexOf("period must be a whole number") !== -1);

var lineOnly = { options: { data: [{ type: "line", dataPoints: wilderCloses.map(function (value, index) { return { x: index, y: value }; }) }], indicators: [{ type: "vwap" }, { type: "sma", period: 3 }] }, render: function () { } };
TI.apply(lineOnly);
check("ohlc-only indicator warns on line data, sma still works", warnings.join("|").indexOf("vwap needs candlestick or OHLC data") !== -1 && lineOnly.options.data.length === 2);

var preprocessed = TI.options({ data: [{ type: "candlestick", dataPoints: candlesFromCloses(wilderCloses) }], indicators: [{ type: "sma", period: 5 }] });
check("options() adds series without a chart", preprocessed.data.length === 2 && preprocessed.data[1].dataPoints.length === 16);

// automatic mode
var renderCalls = 0;
function FakeChart(options) { this.options = options; }
FakeChart.prototype.render = function () { renderCalls++; };
var namespace = { Chart: FakeChart };
TI.enable(namespace);
TI.enable(namespace);
var automaticChart = new FakeChart({ data: [{ type: "candlestick", dataPoints: candlesFromCloses(wilderCloses) }], indicators: [{ type: "sma", period: 5 }] });
automaticChart.render();
check("enable: first render adds series", automaticChart.options.data.length === 2 && renderCalls === 1);
automaticChart.options.data[0].dataPoints.push({ x: 20, y: [46, 47, 45, 46.5] });
automaticChart.render();
check("enable: render recalculates when data changed", automaticChart.options.data[1].dataPoints.length === 17 && automaticChart.options.data.length === 2);
TI.disable();
var plainRender = new FakeChart({ indicators: [{ type: "sma" }], data: [{ dataPoints: [] }] });
plainRender.render();
check("disable restores render", plainRender.technicalIndicators === undefined);

// Built-in Donchian Channels check (before custom registration test)
var donchianBuiltin = { options: { data: [{ type: "candlestick", dataPoints: candlesFromCloses(wilderCloses) }], indicators: [{ type: "donchian", period: 3 }] }, render: function() {} };
TI.apply(donchianBuiltin);
check("donchian built-in channels and middle line", donchianBuiltin.options.data[1].type === "rangeArea" && donchianBuiltin.options.data[2].type === "line" && donchianBuiltin.options.data[2].dataPoints[0].y === (donchianBuiltin.options.data[1].dataPoints[0].y[0] + donchianBuiltin.options.data[1].dataPoints[0].y[1]) / 2);

// README example: a custom indicator in 15 lines
TI.register({
  type: "donchian",
  name: "Donchian Channel",
  placement: "overlay",
  requiresOhlc: true,
  requiresVolume: false,
  defaults: { period: 20 },
  integerParameters: ["period"],
  calculate: function (candles, parameters) {
    var calculations = TI.calculations;
    return {
      upperBand: calculations.rollingExtreme(calculations.extractValues(candles, "high"), parameters.period, true),
      lowerBand: calculations.rollingExtreme(calculations.extractValues(candles, "low"), parameters.period, false)
    };
  },
  series: [
    { type: "rangeArea", outputs: ["upperBand", "lowerBand"], colorIndex: 0, label: function (parameters) { return "Donchian (" + parameters.period + ")"; } }
  ]
});
var donchianChart = { options: { data: [{ type: "candlestick", dataPoints: candlesFromCloses(wilderCloses) }], indicators: [{ type: "donchian", period: 5 }] }, render: function () { } };
TI.apply(donchianChart);
var donchianPoint = donchianChart.options.data[1].dataPoints[0];
check("custom indicator from the README works", donchianChart.options.data[1].type === "rangeArea" && donchianChart.options.data[1].name === "Donchian (5)" && donchianPoint.y[1] > donchianPoint.y[0], JSON.stringify(donchianPoint));
check("undefined option keeps the default period", (function () { var chartWithUndefined = { options: { data: [{ dataPoints: candlesFromCloses(wilderCloses) }], indicators: [{ type: "sma", period: undefined }] }, render: function () { } }; TI.apply(chartWithUndefined); return chartWithUndefined.options.data[1].name === "SMA (20)"; })());

// ADX independent calculation check (period 3)
var adxCandles = [
  { x: 0, y: [9, 10, 8, 9] },
  { x: 1, y: [9, 11, 9, 10] },
  { x: 2, y: [10, 12, 10, 11] },
  { x: 3, y: [11, 13, 11, 12] },
  { x: 4, y: [12, 12.5, 10, 10.5] },
  { x: 5, y: [10.5, 11, 9, 9.5] },
  { x: 6, y: [9.5, 10.5, 8.5, 9] }
];
var adxChart = { options: { charts: [{ data: [{ type: "candlestick", dataPoints: adxCandles }] }], indicators: [{ type: "adx", period: 3 }] }, render: function () { } };
TI.apply(adxChart);
var adxPane = adxChart.options.charts[1];
var adxLine = adxPane.data[0].dataPoints;
var plusDiLine = adxPane.data[1].dataPoints;
var minusDiLine = adxPane.data[2].dataPoints;
check("adx pane options and series count", adxPane.data.length === 3 && adxPane.axisY.maximum === 100 && adxPane.axisY.stripLines[0].value === 25);
check("adx +DI/-DI start at bar 3 with expected values", plusDiLine[0].x === 3 && near(plusDiLine[0].y, 50, 0.001) && near(minusDiLine[0].y, 0, 0.001) && near(plusDiLine[1].y, 400 / 13, 0.001) && near(minusDiLine[1].y, 200 / 13, 0.001), JSON.stringify(plusDiLine));
check("adx line starts at bar 5 with expected Wilder values", adxLine[0].x === 5 && near(adxLine[0].y, 1300 / 27, 0.001) && adxLine[1].x === 6 && near(adxLine[1].y, 3380 / 81, 0.001), JSON.stringify(adxLine));

var flatAdxChart = stockChartFor([10, 10, 10, 10, 10, 10, 10, 10], [{ type: "adx", period: 3 }]);
TI.apply(flatAdxChart);
check("adx stays 0 on flat directional moves", near(flatAdxChart.options.charts[2].data[0].dataPoints[0].y, 0, 1e-9));

// CCI independent calculation check (period 3)
var cciCandles = [
  { x: 0, y: [9, 11, 9, 10] },
  { x: 1, y: [11, 13, 11, 12] },
  { x: 2, y: [13, 15, 13, 14] },
  { x: 3, y: [13, 15, 13, 14] }
];
var cciChart = { options: { charts: [{ data: [{ type: "candlestick", dataPoints: cciCandles }] }], indicators: [{ type: "cci", period: 3 }] }, render: function() {} };
TI.apply(cciChart);
var cciPane = cciChart.options.charts[1];
var cciPoints = cciPane.data[0].dataPoints;
check("cci pane strip lines and series", cciPane.axisY.stripLines.length === 2 && cciPane.axisY.stripLines[0].value === 100 && cciPane.axisY.stripLines[1].value === -100);
check("cci values match independent calculation", cciPoints[0].x === 2 && near(cciPoints[0].y, 100, 0.001) && cciPoints[1].x === 3 && near(cciPoints[1].y, 50, 0.001), JSON.stringify(cciPoints));
var flatCciChart = stockChartFor([10, 10, 10, 10], [{ type: "cci", period: 3 }]);
TI.apply(flatCciChart);
check("cci returns 0 on flat typical price", near(flatCciChart.options.charts[2].data[0].dataPoints[0].y, 0, 1e-9));

// MFI independent calculation check (period 3)
var mfiCandles = [
  { x: 0, y: [9, 11, 9, 10], volume: 100 },
  { x: 1, y: [11, 13, 11, 12], volume: 200 },
  { x: 2, y: [10, 12, 10, 11], volume: 100 },
  { x: 3, y: [12, 14, 12, 13], volume: 300 }
];
var mfiChart = { options: { charts: [{ data: [{ type: "candlestick", dataPoints: mfiCandles }] }], indicators: [{ type: "mfi", period: 3 }] }, render: function() {} };
TI.apply(mfiChart);
var mfiPane = mfiChart.options.charts[1];
var mfiPoints = mfiPane.data[0].dataPoints;
check("mfi pane options and strip lines", mfiPane.axisY.minimum === 0 && mfiPane.axisY.maximum === 100 && mfiPane.axisY.stripLines[0].value === 80);
check("mfi value at bar 3 matches 6300 / 74", mfiPoints[0].x === 3 && near(mfiPoints[0].y, 6300 / 74, 0.001), JSON.stringify(mfiPoints));
var flatMfiChart = stockChartFor([10, 10, 10, 10], [{ type: "mfi", period: 3, volumeChartIndex: 1, volumeSeriesIndex: 0 }]);
TI.apply(flatMfiChart);
check("mfi returns 50 on flat typical price", near(flatMfiChart.options.charts[2].data[0].dataPoints[0].y, 50, 1e-9));

// Supertrend independent calculation check (period 3, multiplier 2)
var supertrendCandles = [
  { x: 0, y: [9, 10, 8, 9] },
  { x: 1, y: [9, 11, 9, 10] },
  { x: 2, y: [10, 12, 10, 11] },
  { x: 3, y: [11, 13, 11, 12] },
  { x: 4, y: [12, 12, 6, 7] },
  { x: 5, y: [7, 17, 15, 16.5] }
];
var supertrendChart = { options: { data: [{ type: "candlestick", dataPoints: supertrendCandles }], indicators: [{ type: "supertrend", period: 3, multiplier: 2 }] }, render: function() {} };
TI.apply(supertrendChart);
var stUp = supertrendChart.options.data[1];
var stDown = supertrendChart.options.data[2];
check("supertrend adds two overlay line series with connectNullData false", stUp.type === "line" && stDown.type === "line" && stUp.connectNullData === false && stUp.color === "#26A69A" && stDown.color === "#EF5350");
check("supertrend values and null break across flip", stUp.dataPoints[0].x === 2 && near(stUp.dataPoints[0].y, 7, 0.001) && stUp.dataPoints[1].x === 3 && near(stUp.dataPoints[1].y, 8, 0.001) && stUp.dataPoints[2].x === 4 && stUp.dataPoints[2].y === null && stUp.dataPoints[3].x === 5 && near(stUp.dataPoints[3].y, 44 / 9, 0.001) && stDown.dataPoints[0].x === 4 && near(stDown.dataPoints[0].y, 15, 0.001) && stDown.dataPoints[1].x === 5 && stDown.dataPoints[1].y === null, JSON.stringify(stUp.dataPoints));
TI.apply({ options: { data: [{ type: "candlestick", dataPoints: supertrendCandles }], indicators: [{ type: "supertrend", period: 3, multiplier: 0 }] }, render: function() {} });
check("supertrend validates positive multiplier", warnings.join("|").indexOf("multiplier must be a positive number") !== -1);

// Parabolic SAR independent calculation check
var psarCandles = [
  { x: 0, y: [10, 11, 9, 10] },
  { x: 1, y: [10, 12, 10, 11] },
  { x: 2, y: [11, 13, 10.5, 12.5] },
  { x: 3, y: [12.5, 13.5, 11.5, 13] },
  { x: 4, y: [13, 13.2, 8.5, 9] }
];
var psarChart = { options: { data: [{ type: "candlestick", dataPoints: psarCandles }], indicators: [{ type: "psar", step: 0.02, max: 0.2 }] }, render: function() {} };
TI.apply(psarChart);
var psarSeries = psarChart.options.data[1];
var psarPoints = psarSeries.dataPoints;
check("psar uses scatter series with markerSize 4", psarSeries.type === "scatter" && psarSeries.markerSize === 4 && psarSeries.name === "PSAR (0.02, 0.2)");
check("psar values, trend colors and reversal", psarPoints[0].x === 1 && near(psarPoints[0].y, 9, 0.001) && psarPoints[0].color === "#26A69A" && near(psarPoints[1].y, 9, 0.001) && near(psarPoints[2].y, 9.16, 0.001) && near(psarPoints[3].y, 13.5, 0.001) && psarPoints[3].color === "#EF5350", JSON.stringify(psarPoints));
TI.apply({ options: { data: [{ type: "candlestick", dataPoints: psarCandles }], indicators: [{ type: "psar", step: 0.3, max: 0.2 }] }, render: function() {} });
check("psar validates step <= max", warnings.join("|").indexOf("step and initial must not exceed max") !== -1);

// Williams %R independent calculation check (period 3)
var williamsCandles = [
  { x: 0, y: [10, 12, 8, 10] },
  { x: 1, y: [10, 14, 9, 13] },
  { x: 2, y: [13, 15, 11, 13] }
];
var williamsChart = { options: { charts: [{ data: [{ type: "candlestick", dataPoints: williamsCandles }] }], indicators: [{ type: "williamsr", period: 3 }] }, render: function() {} };
TI.apply(williamsChart);
var williamsPane = williamsChart.options.charts[1];
var williamsPoints = williamsPane.data[0].dataPoints;
check("williamsr pane bounds and strip lines", williamsPane.axisY.minimum === -100 && williamsPane.axisY.maximum === 0 && williamsPane.axisY.stripLines.length === 2);
check("williamsr value at bar 2 matches -200 / 7", williamsPoints[0].x === 2 && near(williamsPoints[0].y, -200 / 7, 0.001), JSON.stringify(williamsPoints));
var flatWilliamsChart = stockChartFor([10, 10, 10, 10], [{ type: "williamsr", period: 3 }]);
TI.apply(flatWilliamsChart);
check("williamsr returns -50 on zero high-low range", near(flatWilliamsChart.options.charts[2].data[0].dataPoints[0].y, -50, 1e-9));

// Stochastic RSI independent calculation check
var stochRsiCloses = [10, 12, 11, 13, 15, 14, 16, 15];
var stochRsiChart = { options: { charts: [{ data: [{ type: "line", dataPoints: stochRsiCloses.map(function(v, idx) { return { x: idx, y: v }; }) }] }], indicators: [{ type: "stochrsi", rsiPeriod: 3, stochPeriod: 3, kPeriod: 2, dPeriod: 2 }] }, render: function() {} };
TI.apply(stochRsiChart);
var stochRsiPane = stochRsiChart.options.charts[1];
var stochRsiK = stochRsiPane.data[0].dataPoints;
var stochRsiD = stochRsiPane.data[1].dataPoints;
check("stochrsi %K and %D match independent calculation", stochRsiK[0].x === 6 && near(stochRsiK[0].y, 3900 / 119, 0.001) && stochRsiD.length >= 1, JSON.stringify(stochRsiK));

// Keltner Channels independent calculation check (period 3, atrPeriod 3, multiplier 2)
var keltnerCandles = [
  { x: 0, y: [9, 10, 8, 9] },
  { x: 1, y: [9, 11, 9, 10] },
  { x: 2, y: [10, 12, 10, 11] }
];
var keltnerChart = { options: { data: [{ type: "candlestick", dataPoints: keltnerCandles }], indicators: [{ type: "keltner", period: 3, atrPeriod: 3, multiplier: 2 }] }, render: function() {} };
TI.apply(keltnerChart);
var keltnerBand = keltnerChart.options.data[1].dataPoints;
var keltnerMiddle = keltnerChart.options.data[2].dataPoints;
check("keltner channels match EMA +/- multiplier * ATR", keltnerBand[0].x === 2 && keltnerBand[0].y[0] === 6 && keltnerBand[0].y[1] === 14 && keltnerMiddle[0].y === 10, JSON.stringify(keltnerBand));
TI.apply({ options: { data: [{ type: "candlestick", dataPoints: keltnerCandles }], indicators: [{ type: "keltner", period: 3, multiplier: -1 }] }, render: function() {} });
check("keltner validates positive multiplier", warnings.join("|").indexOf("multiplier must be a positive number") !== -1);

// Chaikin Money Flow independent calculation check (period 2)
var cmfCandles = [
  { x: 0, y: [9, 12, 8, 11], volume: 100 },
  { x: 1, y: [11, 14, 10, 11], volume: 300 }
];
var cmfChart = { options: { charts: [{ data: [{ type: "candlestick", dataPoints: cmfCandles }] }], indicators: [{ type: "cmf", period: 2 }] }, render: function() {} };
TI.apply(cmfChart);
var cmfPane = cmfChart.options.charts[1];
var cmfPoints = cmfPane.data[0].dataPoints;
check("cmf pane bounds and value at bar 1 match -0.25", cmfPane.axisY.minimum === -1 && cmfPane.axisY.maximum === 1 && cmfPoints[0].x === 1 && near(cmfPoints[0].y, -0.25, 0.001), JSON.stringify(cmfPoints));

// Ichimoku Cloud independent calculation and displacement check
var ichimokuCandles = [
  { x: 0, y: [9, 10, 8, 9] },
  { x: 1, y: [9, 12, 9, 11] },
  { x: 2, y: [11, 14, 10, 13] },
  { x: 3, y: [13, 15, 11, 14] }
];
var ichimokuChart = { options: { data: [{ type: "candlestick", dataPoints: ichimokuCandles }], indicators: [{ type: "ichimoku", conversionPeriod: 2, basePeriod: 3, spanBPeriod: 4, displacement: 2 }] }, render: function() {} };
TI.apply(ichimokuChart);
var tenkanPoints = ichimokuChart.options.data[3].dataPoints;
var kijunPoints = ichimokuChart.options.data[4].dataPoints;
var chikouPoints = ichimokuChart.options.data[5].dataPoints;
var spanAPoints = ichimokuChart.options.data[6].dataPoints;
var spanBPoints = ichimokuChart.options.data[7].dataPoints;
check("ichimoku tenkan and kijun values", tenkanPoints[1].x === 2 && near(tenkanPoints[1].y, 11.5, 0.001) && kijunPoints[0].x === 2 && near(kijunPoints[0].y, 11, 0.001));
check("ichimoku forward and backward displacement into future bars", spanAPoints[0].x === 4 && near(spanAPoints[0].y, 11.25, 0.001) && spanBPoints[0].x === 5 && near(spanBPoints[0].y, 11.5, 0.001) && chikouPoints[0].x === 0 && chikouPoints[0].y === 13 && chikouPoints[1].x === 1 && chikouPoints[1].y === 14, JSON.stringify(spanAPoints));

// Ichimoku Date displacement check
var dateIchimokuCandles = [
  { x: new Date(2026, 0, 1), y: [9, 10, 8, 9] },
  { x: new Date(2026, 0, 2), y: [9, 12, 9, 11] },
  { x: new Date(2026, 0, 3), y: [11, 14, 10, 13] },
  { x: new Date(2026, 0, 4), y: [13, 15, 11, 14] }
];
var dateIchimokuChart = { options: { data: [{ type: "candlestick", dataPoints: dateIchimokuCandles }], indicators: [{ type: "ichimoku", conversionPeriod: 2, basePeriod: 3, spanBPeriod: 4, displacement: 2 }] }, render: function() {} };
TI.apply(dateIchimokuChart);
var dateSpanBPoints = dateIchimokuChart.options.data[7].dataPoints;
check("ichimoku projects Date x forward cleanly", Object.prototype.toString.call(dateSpanBPoints[0].x) === "[object Date]" && dateSpanBPoints[0].x.getDate() === 6);

// Moving averages suite (WMA, SMMA, DEMA, TEMA, HMA, VWMA, ALMA, KAMA, LSMA, McGinley)
var wmaChart = { options: { data: [{ type: "line", dataPoints: [10, 11, 12, 14].map(function(v, idx) { return { x: idx, y: v }; }) }], indicators: [{ type: "wma", period: 3 }] }, render: function() {} };
TI.apply(wmaChart);
var wmaPoints = wmaChart.options.data[1].dataPoints;
check("wma matches weighted average", wmaPoints[0].x === 2 && near(wmaPoints[0].y, 34 / 3, 0.001) && near(wmaPoints[1].y, 77 / 6, 0.001), JSON.stringify(wmaPoints));

var smmaChart = { options: { data: [{ type: "line", dataPoints: [10, 12, 14, 17].map(function(v, idx) { return { x: idx, y: v }; }) }], indicators: [{ type: "smma", period: 3 }] }, render: function() {} };
TI.apply(smmaChart);
var smmaPoints = smmaChart.options.data[1].dataPoints;
check("smma matches Wilder smoothed moving average", smmaPoints[0].x === 2 && near(smmaPoints[0].y, 12, 0.001) && near(smmaPoints[1].y, 41 / 3, 0.001), JSON.stringify(smmaPoints));

var rampPoints = [10, 12, 14, 16, 18].map(function(v, idx) { return { x: idx, y: v }; });
var demaTemaHmaChart = { options: { data: [{ type: "line", dataPoints: rampPoints }], indicators: [{ type: "dema", period: 2 }, { type: "tema", period: 2 }, { type: "hma", period: 4 }] }, render: function() {} };
TI.apply(demaTemaHmaChart);
check("dema zero lag on linear ramp", demaTemaHmaChart.options.data[1].dataPoints[0].x === 2 && near(demaTemaHmaChart.options.data[1].dataPoints[0].y, 14, 0.001) && near(demaTemaHmaChart.options.data[1].dataPoints[1].y, 16, 0.001));
check("tema zero lag on linear ramp", demaTemaHmaChart.options.data[2].dataPoints[0].x === 3 && near(demaTemaHmaChart.options.data[2].dataPoints[0].y, 16, 0.001) && near(demaTemaHmaChart.options.data[2].dataPoints[1].y, 18, 0.001));
check("hma zero lag on linear ramp", demaTemaHmaChart.options.data[3].dataPoints[0].x === 4 && near(demaTemaHmaChart.options.data[3].dataPoints[0].y, 18, 0.001));

var vwmaChart = { options: { data: [{ type: "line", dataPoints: [{ x: 0, y: 10, volume: 100 }, { x: 1, y: 20, volume: 300 }] }], indicators: [{ type: "vwma", period: 2 }] }, render: function() {} };
TI.apply(vwmaChart);
check("vwma weights prices by volume", vwmaChart.options.data[1].dataPoints[0].x === 1 && near(vwmaChart.options.data[1].dataPoints[0].y, 17.5, 0.001));

var almaChart = { options: { data: [{ type: "line", dataPoints: [10, 20, 10].map(function(v, idx) { return { x: idx, y: v }; }) }], indicators: [{ type: "alma", period: 3, offset: 0.5, sigma: 6 }] }, render: function() {} };
TI.apply(almaChart);
var w0 = Math.exp(-2);
check("alma symmetric gaussian weights", almaChart.options.data[1].dataPoints[0].x === 2 && near(almaChart.options.data[1].dataPoints[0].y, (20 + 20 * w0) / (1 + 2 * w0), 0.001));
TI.apply({ options: { data: [{ type: "line", dataPoints: rampPoints }], indicators: [{ type: "alma", offset: 1.5 }] }, render: function() {} });
check("alma validates offset between 0 and 1", warnings.join("|").indexOf("offset must be a number between 0 and 1") !== -1);

var kamaChart = { options: { data: [{ type: "line", dataPoints: [10, 11, 12, 14].map(function(v, idx) { return { x: idx, y: v }; }) }], indicators: [{ type: "kama", period: 2, fastPeriod: 2, slowPeriod: 30 }] }, render: function() {} };
TI.apply(kamaChart);
var kamaPoints = kamaChart.options.data[1].dataPoints;
check("kama adjusts smoothing with efficiency ratio", kamaPoints[0].x === 1 && near(kamaPoints[0].y, 11, 0.001) && near(kamaPoints[1].y, 103 / 9, 0.001) && near(kamaPoints[2].y, 103 / 9 + (4 / 9) * (14 - 103 / 9), 0.001), JSON.stringify(kamaPoints));
TI.apply({ options: { data: [{ type: "line", dataPoints: rampPoints }], indicators: [{ type: "kama", fastPeriod: 30, slowPeriod: 10 }] }, render: function() {} });
check("kama validates fastPeriod < slowPeriod", warnings.join("|").indexOf("fastPeriod must be smaller than slowPeriod") !== -1);

var lsmaChart = { options: { data: [{ type: "line", dataPoints: [10, 12, 11].map(function(v, idx) { return { x: idx, y: v }; }) }], indicators: [{ type: "lsma", period: 3, offset: 0 }, { type: "lsma", period: 3, offset: -1 }] }, render: function() {} };
TI.apply(lsmaChart);
check("lsma regression endpoint and forward offset", lsmaChart.options.data[1].dataPoints[0].x === 2 && near(lsmaChart.options.data[1].dataPoints[0].y, 11.5, 0.001) && near(lsmaChart.options.data[2].dataPoints[0].y, 12, 0.001));

var mcginleyChart = { options: { data: [{ type: "line", dataPoints: [{ x: 0, y: 100 }, { x: 1, y: 110 }] }], indicators: [{ type: "mcginley", period: 10, factor: 0.6 }] }, render: function() {} };
TI.apply(mcginleyChart);
check("mcginley dynamic recursive step", mcginleyChart.options.data[1].dataPoints[0].y === 100 && near(mcginleyChart.options.data[1].dataPoints[1].y, 100 + 10 / (6 * Math.pow(1.1, 4)), 0.001));
TI.apply({ options: { data: [{ type: "line", dataPoints: rampPoints }], indicators: [{ type: "mcginley", factor: 0 }] }, render: function() {} });
check("mcginley validates positive factor", warnings.join("|").indexOf("factor must be a positive number") !== -1);

// Envelope, Alligator, Chandelier, Chande Kroll, Volatility Stop, MA Crossover, Median

var envChart = { options: { data: [{ type: "line", dataPoints: [{ x: 0, y: 10 }, { x: 1, y: 20 }] }], indicators: [{ type: "env", period: 2, percent: 10 }] }, render: function() {} };
TI.apply(envChart);
check("envelope percentage bands", envChart.options.data[1].dataPoints[0].y[0] === 13.5 && envChart.options.data[1].dataPoints[0].y[1] === 16.5 && envChart.options.data[2].dataPoints[0].y === 15);

var alligatorChart = { options: { data: [{ type: "candlestick", dataPoints: [{ x: 0, y: [9, 10, 8, 9] }, { x: 1, y: [10, 12, 10, 11] }, { x: 2, y: [11, 13, 11, 12] }] }], indicators: [{ type: "alligator", jawPeriod: 2, jawOffset: 2, teethPeriod: 2, teethOffset: 1, lipsPeriod: 2, lipsOffset: 1 }] }, render: function() {} };
TI.apply(alligatorChart);
check("alligator offsets jaw/teeth/lips into future bars", alligatorChart.options.data[1].dataPoints[0].x === 3 && alligatorChart.options.data[1].dataPoints[0].y === 10 && alligatorChart.options.data[2].dataPoints[0].x === 2);

var stopCandles = [
  { x: 0, y: [9, 10, 8, 9] },
  { x: 1, y: [9, 11, 9, 10] },
  { x: 2, y: [10, 12, 10, 11] },
  { x: 3, y: [11, 13, 11, 12] },
  { x: 4, y: [12, 12, 5, 5.5] }
];
var chandelierChart = { options: { data: [{ type: "candlestick", dataPoints: stopCandles }], indicators: [{ type: "chandelier", period: 3, multiplier: 2 }] }, render: function() {} };
TI.apply(chandelierChart);
check("chandelier exit flips from long to short stop", chandelierChart.options.data[1].dataPoints[0].x === 2 && chandelierChart.options.data[1].dataPoints[2].y === null && chandelierChart.options.data[2].dataPoints[0].x === 4);

var ckChart = { options: { data: [{ type: "candlestick", dataPoints: stopCandles }], indicators: [{ type: "chandekroll", period: 2, atrMultiplier: 1, stopLength: 2 }] }, render: function() {} };
TI.apply(ckChart);
check("chande kroll stop produces upper and lower lines", ckChart.options.data[1].dataPoints.length >= 1 && ckChart.options.data[2].dataPoints.length >= 1);

var vstopChart = { options: { data: [{ type: "candlestick", dataPoints: stopCandles }], indicators: [{ type: "vstop", period: 3, multiplier: 2 }] }, render: function() {} };
TI.apply(vstopChart);
check("volatility stop tracks trailing reversal", vstopChart.options.data[1].dataPoints[0].x === 2 && vstopChart.options.data[1].dataPoints[2].y === null && vstopChart.options.data[2].dataPoints[0].x === 4);

var crossCloses = [10, 11, 12, 11, 9, 8, 10, 13];
var maCrossChart = { options: { data: [{ type: "line", dataPoints: crossCloses.map(function(v, idx) { return { x: idx, y: v }; }) }], indicators: [{ type: "macross", fastPeriod: 2, slowPeriod: 4 }] }, render: function() {} };
TI.apply(maCrossChart);
check("macross detects crossovers with scatter markers", maCrossChart.options.data[3].type === "scatter" && maCrossChart.options.data[3].dataPoints.length >= 1);

var medianChart = { options: { data: [{ type: "candlestick", dataPoints: [{ x: 0, y: [10, 12, 10, 11] }, { x: 1, y: [11, 13, 11, 12] }, { x: 2, y: [10, 12, 10, 11] }] }], indicators: [{ type: "median", period: 3, atrPeriod: 2, multiplier: 2 }] }, render: function() {} };
TI.apply(medianChart);
check("median line and atr bands", medianChart.options.data[2].dataPoints[0].x === 2 && medianChart.options.data[2].dataPoints[0].y === 11 && medianChart.options.data[1].dataPoints[0].y[0] === 7 && medianChart.options.data[1].dataPoints[0].y[1] === 15);

// ROC, Momentum, Aroon, Aroon Oscillator, Awesome Oscillator, TRIX, TSI, UO, CMO, Vortex
var momChart = { options: { charts: [{ data: [{ type: "line", dataPoints: [10, 12, 15].map(function(v, idx) { return { x: idx, y: v }; }) }] }], indicators: [{ type: "roc", period: 2 }, { type: "momentum", period: 2 }] }, render: function() {} };
TI.apply(momChart);
check("roc matches percentage change", momChart.options.charts[1].data[0].dataPoints[0].x === 2 && near(momChart.options.charts[1].data[0].dataPoints[0].y, 50, 0.001));
check("momentum matches raw difference", momChart.options.charts[2].data[0].dataPoints[0].x === 2 && momChart.options.charts[2].data[0].dataPoints[0].y === 5);

var aroonCandles = [
  { x: 0, y: [9, 10, 8, 9] },
  { x: 1, y: [9, 12, 9, 11] },
  { x: 2, y: [11, 11, 9.5, 10] }
];
var aroonChart = { options: { charts: [{ data: [{ type: "candlestick", dataPoints: aroonCandles }] }], indicators: [{ type: "aroon", period: 2 }, { type: "aroonosc", period: 2 }] }, render: function() {} };
TI.apply(aroonChart);
check("aroon up and down match bars since extreme", aroonChart.options.charts[1].data[0].dataPoints[0].y === 50 && aroonChart.options.charts[1].data[1].dataPoints[0].y === 0);
check("aroon oscillator equals up minus down", aroonChart.options.charts[2].data[0].dataPoints[0].y === 50);

var aoCandles = [
  { x: 0, y: [9, 11, 9, 10] },
  { x: 1, y: [11, 13, 11, 12] },
  { x: 2, y: [13, 15, 13, 14] },
  { x: 3, y: [15, 17, 15, 16] }
];
var aoChart = { options: { charts: [{ data: [{ type: "candlestick", dataPoints: aoCandles }] }], indicators: [{ type: "ao", fastPeriod: 2, slowPeriod: 3 }] }, render: function() {} };
TI.apply(aoChart);
check("awesome oscillator column histogram", aoChart.options.charts[1].data[0].type === "column" && near(aoChart.options.charts[1].data[0].dataPoints[0].y, 1, 0.001) && aoChart.options.charts[1].data[0].dataPoints[0].color === "#26A69A");

var trixTsiChart = { options: { charts: [{ data: [{ type: "line", dataPoints: [10, 12, 14, 16, 18].map(function(v, idx) { return { x: idx, y: v }; }) }] }], indicators: [{ type: "trix", period: 2 }, { type: "tsi", longPeriod: 2, shortPeriod: 2, signalPeriod: 2 }] }, render: function() {} };
TI.apply(trixTsiChart);
check("trix matches triple-smoothed EMA rate of change", trixTsiChart.options.charts[1].data[0].dataPoints[0].x === 4 && near(trixTsiChart.options.charts[1].data[0].dataPoints[0].y, 200 / 13, 0.001));
check("tsi reaches 100 on monotonic upward ramp", trixTsiChart.options.charts[2].data[0].dataPoints[0].x === 3 && near(trixTsiChart.options.charts[2].data[0].dataPoints[0].y, 100, 0.001));

var uoCandles = [
  { x: 0, y: [9, 10, 8, 9] },
  { x: 1, y: [9, 12, 9, 11] },
  { x: 2, y: [11, 13, 10, 12] },
  { x: 3, y: [12, 14, 11, 13] }
];
var uoChart = { options: { charts: [{ data: [{ type: "candlestick", dataPoints: uoCandles }] }], indicators: [{ type: "uo", fastPeriod: 1, mediumPeriod: 2, slowPeriod: 3 }] }, render: function() {} };
TI.apply(uoChart);
check("ultimate oscillator matches 200 / 3 on uniform buying pressure", uoChart.options.charts[1].data[0].dataPoints[0].x === 3 && near(uoChart.options.charts[1].data[0].dataPoints[0].y, 200 / 3, 0.001));

var cmoChart = { options: { charts: [{ data: [{ type: "line", dataPoints: [10, 12, 11].map(function(v, idx) { return { x: idx, y: v }; }) }] }], indicators: [{ type: "cmo", period: 2 }] }, render: function() {} };
TI.apply(cmoChart);
check("cmo matches (up - down) / (up + down) * 100", cmoChart.options.charts[1].data[0].dataPoints[0].x === 2 && near(cmoChart.options.charts[1].data[0].dataPoints[0].y, 100 / 3, 0.001));

var vortexChart = { options: { charts: [{ data: [{ type: "candlestick", dataPoints: uoCandles.slice(0, 3) }] }], indicators: [{ type: "vortex", period: 2 }] }, render: function() {} };
TI.apply(vortexChart);
check("vortex VI+ and VI- match expected ratios", near(vortexChart.options.charts[1].data[0].dataPoints[0].y, 4 / 3, 0.001) && near(vortexChart.options.charts[1].data[1].dataPoints[0].y, 0.5, 0.001));

// BB %b, BB Width, Choppiness Index
var bbDerivChart = { options: { charts: [{ data: [{ type: "line", dataPoints: [{ x: 0, y: 10 }, { x: 1, y: 20 }] }] }], indicators: [{ type: "bbpercent", period: 2, standardDeviations: 2 }, { type: "bbwidth", period: 2, standardDeviations: 2 }] }, render: function() {} };
TI.apply(bbDerivChart);
check("bbpercent matches 0.75", near(bbDerivChart.options.charts[1].data[0].dataPoints[0].y, 0.75, 0.001));
check("bbwidth matches percentage width", near(bbDerivChart.options.charts[2].data[0].dataPoints[0].y, 400 / 3, 0.001));

var chopChart = { options: { charts: [{ data: [{ type: "candlestick", dataPoints: [{ x: 0, y: [9, 10, 8, 9] }, { x: 1, y: [9, 12, 9, 11] }] }] }], indicators: [{ type: "chop", period: 2 }] }, render: function() {} };
TI.apply(chopChart);
check("choppiness index matches logarithmic TR/range ratio", near(chopChart.options.charts[1].data[0].dataPoints[0].y, 100 * Math.log(5 / 4) / Math.log(2), 0.001));

// A/D Line, Chaikin Oscillator, Elder's Force Index, Ease of Movement
var adChoCandles = [
  { x: 0, y: [9, 12, 8, 11], volume: 100 },
  { x: 1, y: [9, 12, 8, 11], volume: 100 },
  { x: 2, y: [9, 12, 8, 11], volume: 100 }
];
var adChoChart = { options: { charts: [{ data: [{ type: "candlestick", dataPoints: adChoCandles }] }], indicators: [{ type: "ad" }, { type: "cho", fastPeriod: 2, slowPeriod: 3 }] }, render: function() {} };
TI.apply(adChoChart);
check("accumulation/distribution accumulates volume", adChoChart.options.charts[1].data[0].dataPoints[0].y === 50 && adChoChart.options.charts[1].data[0].dataPoints[2].y === 150);
check("chaikin oscillator equals fast minus slow EMA of A/D", near(adChoChart.options.charts[2].data[0].dataPoints[0].y, 25, 0.001));

var efiCandles = [
  { x: 0, y: [10, 10, 10, 10], volume: 100 },
  { x: 1, y: [12, 12, 12, 12], volume: 200 },
  { x: 2, y: [15, 15, 15, 15], volume: 300 }
];
var efiChart = { options: { charts: [{ data: [{ type: "candlestick", dataPoints: efiCandles }] }], indicators: [{ type: "efi", period: 2 }] }, render: function() {} };
TI.apply(efiChart);
check("elders force index matches EMA of price change times volume", efiChart.options.charts[1].data[0].dataPoints[0].x === 2 && near(efiChart.options.charts[1].data[0].dataPoints[0].y, 650, 0.001));

var eomCandles = [
  { x: 0, y: [9, 11, 9, 10], volume: 10000 },
  { x: 1, y: [10, 13, 9, 12], volume: 20000 }
];
var eomChart = { options: { charts: [{ data: [{ type: "candlestick", dataPoints: eomCandles }] }], indicators: [{ type: "eom", period: 1, divisor: 10000 }] }, render: function() {} };
TI.apply(eomChart);
check("ease of movement matches midpoint move over box ratio", eomChart.options.charts[1].data[0].dataPoints[0].x === 1 && near(eomChart.options.charts[1].data[0].dataPoints[0].y, 2, 0.001));
console.log(failures === 0 ? "ALL PASSED" : failures + " FAILED");
process.exit(failures === 0 ? 0 : 1);
