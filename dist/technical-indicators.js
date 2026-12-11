/*! CanvasJS Technical Indicators v1.0.0 | MIT | https://github.com/vishwas-r/canvasjs-technical-indicators */
/*! TechnicalIndicators 1.0.0
 * Technical indicators for CanvasJS Chart and StockChart. Plain ES5 (IE8 compatible), no dependencies.
 * Load order: CanvasJS, this file, then only the files you need from the indicators folder.
 *
 * Overlay indicators (moving averages, bands, ...) work in Chart and StockChart.
 * Pane indicators (RSI, MACD, ...) need their own chart and work only in StockChart.
 */
(function(window) {
  "use strict";

  var registeredIndicators = {};
  var warnedMessages = {};
  var wrappedPrototypes = [];
  var defaultColors = ["#2962FF", "#FF6D00", "#8E24AA", "#00897B", "#C2185B", "#5D4037"];
  var defaultPositiveColor = "#26A69A";
  var defaultNegativeColor = "#EF5350";
  var defaultPaneHeight = 120;
  var supportedSourceFields = ["open", "high", "low", "close"];
  var inheritedAxisProperties = ["labelFontColor", "labelFontSize", "labelFontFamily", "lineColor", "tickColor", "gridColor"];
  var inheritedToolTipProperties = ["backgroundColor", "fontColor", "borderColor", "cornerRadius"];

  function isNullOrUndefined(value) {
    return (value === null || value === undefined);
  }

  function isArray(value) {
    return Object.prototype.toString.call(value) === "[object Array]";
  }

  function isDate(value) {
    return Object.prototype.toString.call(value) === "[object Date]";
  }

  function isFiniteNumber(value) {
    return (typeof value === "number" && isFinite(value));
  }

  function isPlainObject(value) {
    return (!isNullOrUndefined(value) && Object.prototype.toString.call(value) === "[object Object]");
  }

  function containsProperty(object, propertyName) {
    return Object.prototype.hasOwnProperty.call(object, propertyName);
  }

  function warn(message) {
    var fullMessage = "TechnicalIndicators: " + message;

    if(warnedMessages[fullMessage] === true) {
      return;
    }

    warnedMessages[fullMessage] = true;

    if(!isNullOrUndefined(window.console) && !isNullOrUndefined(window.console.warn)) {
      window.console.warn(fullMessage);
    }
  }

  function createFilledArray(length, fillValue) {
    var filledArray = [];

    for(var i = 0; i < length; i++) {
      filledArray.push(fillValue);
    }

    return filledArray;
  }

  /* Properties set to null or undefined are skipped, so { period: undefined } keeps the default period. */
  function copyProperties(target, source) {
    for(var propertyName in source) {
      if(containsProperty(source, propertyName) && !isNullOrUndefined(source[propertyName])) {
        target[propertyName] = source[propertyName];
      }
    }

    return target;
  }

  function mergeDeep(target, source) {
    if(isNullOrUndefined(source)) {
      return target;
    }

    for(var propertyName in source) {
      if(containsProperty(source, propertyName)) {
        if(isPlainObject(source[propertyName]) && isPlainObject(target[propertyName])) {
          mergeDeep(target[propertyName], source[propertyName]);
        } else if(isPlainObject(source[propertyName])) {
          target[propertyName] = mergeDeep({}, source[propertyName]);
        } else {
          target[propertyName] = source[propertyName];
        }
      }
    }

    return target;
  }

  function copySelectedProperties(source, target, propertyNames) {
    if(isNullOrUndefined(source)) {
      return;
    }

    for(var i = 0; i < propertyNames.length; i++) {
      if(!isNullOrUndefined(source[propertyNames[i]])) {
        target[propertyNames[i]] = source[propertyNames[i]];
      }
    }
  }

  function removeFromArray(list, item) {
    for(var i = 0; i < list.length; i++) {
      if(list[i] === item) {
        list.splice(i, 1);
        return true;
      }
    }

    return false;
  }

  function isSupportedSourceField(fieldName) {
    for(var i = 0; i < supportedSourceFields.length; i++) {
      if(supportedSourceFields[i] === fieldName) {
        return true;
      }
    }

    return false;
  }

  /* Shared math used by the indicator files. Every function returns an array as long as its input, with null where a value cannot be calculated yet. */
  var calculations = {
    extractValues: function(candles, fieldName) {
      var sourceField = fieldName;
      var values = [];

      if(isSupportedSourceField(sourceField) === false) {
        warn("source must be one of open, high, low or close. Using close.");
        sourceField = "close";
      }

      for(var i = 0; i < candles.length; i++) {
        values.push(candles[i][sourceField]);
      }

      return values;
    },

    subtract: function(firstValues, secondValues) {
      var differences = [];

      for(var i = 0; i < firstValues.length; i++) {
        if(isNullOrUndefined(firstValues[i]) || isNullOrUndefined(secondValues[i])) {
          differences.push(null);
        } else {
          differences.push(firstValues[i] - secondValues[i]);
        }
      }

      return differences;
    },

    simpleMovingAverage: function(values, period) {
      var averages = createFilledArray(values.length, null);
      var windowSum = 0;
      var validValueCount = 0;

      for(var i = 0; i < values.length; i++) {
        if(!isNullOrUndefined(values[i])) {
          windowSum += values[i];
          validValueCount++;
        }

        if(i >= period && !isNullOrUndefined(values[i - period])) {
          windowSum -= values[i - period];
          validValueCount--;
        }

        if(validValueCount === period) {
          averages[i] = windowSum / period;
        }
      }

      return averages;
    },

    weightedMovingAverage: function(values, period) {
      var averages = createFilledArray(values.length, null);
      var weightDenominator = period * (period + 1) / 2;
      var weightedSum = 0;
      var isWindowComplete = true;

      for(var i = period - 1; i < values.length; i++) {
        weightedSum = 0;
        isWindowComplete = true;

        for(var j = 0; j < period; j++) {
          if(isNullOrUndefined(values[i - period + 1 + j])) {
            isWindowComplete = false;
            break;
          }

          weightedSum += (j + 1) * values[i - period + 1 + j];
        }

        if(isWindowComplete === true) {
          averages[i] = weightedSum / weightDenominator;
        }
      }

      return averages;
    },

    /* Seeds with the simple average of the first `period` values, then smooths. smoothingFactor 2 / (period + 1) gives an exponential moving average; 1 / period gives Wilder's smoothing. */
    exponentialSmoothing: function(values, period, smoothingFactor) {
      var smoothedValues = createFilledArray(values.length, null);
      var consecutiveValueCount = 0;
      var seedSum = 0;
      var previousSmoothedValue = null;

      for(var i = 0; i < values.length; i++) {
        if(isNullOrUndefined(values[i])) {
          consecutiveValueCount = 0;
          seedSum = 0;
          previousSmoothedValue = null;
        } else if(isNullOrUndefined(previousSmoothedValue)) {
          consecutiveValueCount++;
          seedSum += values[i];

          if(consecutiveValueCount === period) {
            previousSmoothedValue = seedSum / period;
            smoothedValues[i] = previousSmoothedValue;
          }
        } else {
          previousSmoothedValue = previousSmoothedValue + (values[i] - previousSmoothedValue) * smoothingFactor;
          smoothedValues[i] = previousSmoothedValue;
        }
      }

      return smoothedValues;
    },

    standardDeviation: function(values, period) {
      var deviations = createFilledArray(values.length, null);
      var windowSum = 0;
      var windowMean = 0;
      var squaredDifferenceSum = 0;
      var isWindowComplete = true;

      for(var i = period - 1; i < values.length; i++) {
        windowSum = 0;
        isWindowComplete = true;

        for(var j = i - period + 1; j <= i; j++) {
          if(isNullOrUndefined(values[j])) {
            isWindowComplete = false;
            break;
          }

          windowSum += values[j];
        }

        if(isWindowComplete === true) {
          windowMean = windowSum / period;
          squaredDifferenceSum = 0;

          for(var k = i - period + 1; k <= i; k++) {
            squaredDifferenceSum += Math.pow(values[k] - windowMean, 2);
          }

          deviations[i] = Math.sqrt(squaredDifferenceSum / period);
        }
      }

      return deviations;
    },

    rollingExtreme: function(values, period, findHighest) {
      var extremes = createFilledArray(values.length, null);
      var extremeValue = null;

      for(var i = period - 1; i < values.length; i++) {
        extremeValue = null;

        for(var j = i - period + 1; j <= i; j++) {
          if(isNullOrUndefined(values[j])) {
            extremeValue = null;
            break;
          }

          if(isNullOrUndefined(extremeValue) || (findHighest === true && values[j] > extremeValue) || (findHighest === false && values[j] < extremeValue)) {
            extremeValue = values[j];
          }
        }

        extremes[i] = extremeValue;
      }

      return extremes;
    },

    trueRange: function(candles) {
      var ranges = [];
      var highLowRange = 0;
      var previousClose = 0;

      for(var i = 0; i < candles.length; i++) {
        highLowRange = candles[i].high - candles[i].low;

        if(i === 0) {
          ranges.push(highLowRange);
        } else {
          previousClose = candles[i - 1].close;
          ranges.push(Math.max(highLowRange, Math.abs(candles[i].high - previousClose), Math.abs(candles[i].low - previousClose)));
        }
      }

      return ranges;
    },

    relativeStrengthIndex: function(values, period) {
      var gains = [null];
      var losses = [null];
      var change = 0;
      var indexValues = [];

      if(values.length === 0) {
        return indexValues;
      }

      for(var i = 1; i < values.length; i++) {
        if(isNullOrUndefined(values[i]) || isNullOrUndefined(values[i - 1])) {
          gains.push(null);
          losses.push(null);
        } else {
          change = values[i] - values[i - 1];
          gains.push(change > 0 ? change : 0);
          losses.push(change < 0 ? -change : 0);
        }
      }

      var averageGains = this.exponentialSmoothing(gains, period, 1 / period);
      var averageLosses = this.exponentialSmoothing(losses, period, 1 / period);

      for(var j = 0; j < values.length; j++) {
        if(isNullOrUndefined(averageGains[j]) || isNullOrUndefined(averageLosses[j])) {
          indexValues.push(null);
        } else if(averageLosses[j] === 0) {
          indexValues.push(averageGains[j] === 0 ? 50 : 100);
        } else {
          indexValues.push(100 - 100 / (1 + averageGains[j] / averageLosses[j]));
        }
      }

      return indexValues;
    },

    bollingerBands: function(values, period, standardDeviations) {
      var middleBand = this.simpleMovingAverage(values, period);
      var deviations = this.standardDeviation(values, period);
      var upperBand = [];
      var lowerBand = [];

      for(var i = 0; i < middleBand.length; i++) {
        if(isNullOrUndefined(middleBand[i]) || isNullOrUndefined(deviations[i])) {
          upperBand.push(null);
          lowerBand.push(null);
        } else {
          upperBand.push(middleBand[i] + standardDeviations * deviations[i]);
          lowerBand.push(middleBand[i] - standardDeviations * deviations[i]);
        }
      }

      return { upperBand: upperBand, middleBand: middleBand, lowerBand: lowerBand };
    },

    accumulationDistribution: function(candles) {
      var values = [];
      var cumulative = 0;
      var highLowRange = 0;
      var multiplier = 0;

      for(var i = 0; i < candles.length; i++) {
        highLowRange = candles[i].high - candles[i].low;
        multiplier = (highLowRange === 0) ? 0 : ((candles[i].close - candles[i].low) - (candles[i].high - candles[i].close)) / highLowRange;
        cumulative += multiplier * candles[i].volume;
        values.push(cumulative);
      }

      return values;
    },

    aroon: function(candles, period) {
      var aroonUp = [];
      var aroonDown = [];
      var highestHigh = 0;
      var lowestLow = 0;
      var highestIndex = 0;
      var lowestIndex = 0;

      for(var i = 0; i < candles.length; i++) {
        if(i < period) {
          aroonUp.push(null);
          aroonDown.push(null);
        } else {
          highestHigh = candles[i - period].high;
          lowestLow = candles[i - period].low;
          highestIndex = i - period;
          lowestIndex = i - period;

          for(var j = i - period + 1; j <= i; j++) {
            if(candles[j].high >= highestHigh) {
              highestHigh = candles[j].high;
              highestIndex = j;
            }

            if(candles[j].low <= lowestLow) {
              lowestLow = candles[j].low;
              lowestIndex = j;
            }
          }

          aroonUp.push(((period - (i - highestIndex)) / period) * 100);
          aroonDown.push(((period - (i - lowestIndex)) / period) * 100);
        }
      }

      return { aroonUp: aroonUp, aroonDown: aroonDown };
    },

    rollingMedian: function(values, period) {
      var medians = createFilledArray(values.length, null);
      var windowValues = [];
      var isWindowComplete = true;
      var middleIndex = 0;

      for(var i = period - 1; i < values.length; i++) {
        windowValues = [];
        isWindowComplete = true;

        for(var j = i - period + 1; j <= i; j++) {
          if(isNullOrUndefined(values[j])) {
            isWindowComplete = false;
            break;
          }

          windowValues.push(values[j]);
        }

        if(isWindowComplete === true) {
          windowValues.sort(function(first, second) { return first - second; });
          middleIndex = Math.floor(period / 2);

          if(period % 2 === 1) {
            medians[i] = windowValues[middleIndex];
          } else {
            medians[i] = (windowValues[middleIndex - 1] + windowValues[middleIndex]) / 2;
          }
        }
      }

      return medians;
    }
  };

  function registerIndicator(definition) {
    if(isNullOrUndefined(definition) || isNullOrUndefined(definition.type) || !isArray(definition.series)) {
      warn("register() needs a definition with a type and a series list");
      return;
    }

    registeredIndicators[definition.type] = definition;
  }

  function getPlacement(type) {
    return containsProperty(registeredIndicators, type) ? registeredIndicators[type].placement : null;
  }

  function getRegisteredTypes() {
    var types = [];

    for(var type in registeredIndicators) {
      if(containsProperty(registeredIndicators, type)) {
        types.push(type);
      }
    }

    return types;
  }

  /* Reads price points into candles. Line and area points become candles with open = high = low = close. */
  function readCandles(dataSeries, volumeDataSeries) {
    var candles = [];
    var ohlcCount = 0;
    var volumeCount = 0;
    var dataPoints = (isNullOrUndefined(dataSeries) || isNullOrUndefined(dataSeries.dataPoints)) ? [] : dataSeries.dataPoints;
    var volumeDataPoints = (isNullOrUndefined(volumeDataSeries) || isNullOrUndefined(volumeDataSeries.dataPoints)) ? [] : volumeDataSeries.dataPoints;
    var dataPoint = null;
    var priceValue = null;
    var candle = null;

    for(var i = 0; i < dataPoints.length; i++) {
      dataPoint = dataPoints[i];
      priceValue = dataPoint.y;
      candle = null;

      if(isArray(priceValue) && priceValue.length >= 4) {
        candle = { x: dataPoint.x, open: priceValue[0], high: priceValue[1], low: priceValue[2], close: priceValue[3], volume: null };
        ohlcCount++;
      } else if(isFiniteNumber(priceValue)) {
        candle = { x: dataPoint.x, open: priceValue, high: priceValue, low: priceValue, close: priceValue, volume: null };
      }

      if(!isNullOrUndefined(candle)) {
        if(isNullOrUndefined(candle.x)) {
          candle.x = i;
        }

        if(isFiniteNumber(dataPoint.volume)) {
          candle.volume = dataPoint.volume;
        } else if(!isNullOrUndefined(volumeDataPoints[i]) && isFiniteNumber(volumeDataPoints[i].y)) {
          candle.volume = volumeDataPoints[i].y;
        }

        if(!isNullOrUndefined(candle.volume)) {
          volumeCount++;
        }

        candles.push(candle);
      }
    }

    return { candles: candles, hasOhlc: (ohlcCount === candles.length), hasVolume: (volumeCount === candles.length) };
  }

  function describeLastDataPoint(dataSeries) {
    if(isNullOrUndefined(dataSeries) || isNullOrUndefined(dataSeries.dataPoints) || dataSeries.dataPoints.length === 0) {
      return "empty";
    }

    var lastDataPoint = dataSeries.dataPoints[dataSeries.dataPoints.length - 1];

    return dataSeries.dataPoints.length + "|" + String(lastDataPoint.x) + "|" + String(lastDataPoint.y) + "|" + String(lastDataPoint.volume);
  }

  function pickColor(colorIndex, parameters, paletteOffset) {
    if(colorIndex === 0 && !isNullOrUndefined(parameters.color)) {
      return parameters.color;
    }

    return defaultColors[(colorIndex + paletteOffset) % defaultColors.length];
  }

  function createSeriesShell(descriptor, parameters, paletteOffset) {
    var color = pickColor(isNullOrUndefined(descriptor.colorIndex) ? 0 : descriptor.colorIndex, parameters, paletteOffset);
    var positiveColor = isNullOrUndefined(parameters.positiveColor) ? defaultPositiveColor : parameters.positiveColor;
    var negativeColor = isNullOrUndefined(parameters.negativeColor) ? defaultNegativeColor : parameters.negativeColor;
    var label = (typeof descriptor.label === "function") ? descriptor.label(parameters) : descriptor.label;
    var series = { type: descriptor.type, name: label, showInLegend: true, markerSize: 0, dataPoints: [] };

    if(descriptor.trendColor === "positive") {
      color = positiveColor;
    } else if(descriptor.trendColor === "negative") {
      color = negativeColor;
    }

    if(descriptor.type === "line") {
      series.color = color;
      series.lineThickness = 2;
      series.yValueFormatString = "#,##0.00";
    } else if(descriptor.type === "rangeArea") {
      series.color = color;
      series.fillOpacity = 0.15;
      series.lineThickness = 1;
    } else if(descriptor.type === "scatter") {
      series.color = color;
      series.markerSize = 4;
      series.yValueFormatString = "#,##0.00";
    } else if(descriptor.type === "column") {
      series.yValueFormatString = "#,##0.00";

      if(descriptor.colorBySign !== true) {
        series.color = color;
      }
    }

    mergeDeep(series, descriptor.seriesOptions);
    mergeDeep(series, parameters.options);

    return series;
  }

  function toNumericX(value) {
    return isDate(value) ? value.getTime() : value;
  }

  function inferBarStep(candles) {
    var minimumStep = null;
    var start = Math.max(1, candles.length - 10);
    var difference = 0;

    for(var i = start; i < candles.length; i++) {
      difference = toNumericX(candles[i].x) - toNumericX(candles[i - 1].x);

      if(isFiniteNumber(difference) && difference > 0 && (isNullOrUndefined(minimumStep) || difference < minimumStep)) {
        minimumStep = difference;
      }
    }

    if(!isNullOrUndefined(minimumStep)) {
      return minimumStep;
    }

    return isDate(candles[candles.length - 1].x) ? 86400000 : 1;
  }

  function resolveOffsetX(candles, targetIndex, inferredStep) {
    if(targetIndex < 0) {
      return null;
    }

    if(targetIndex < candles.length) {
      return candles[targetIndex].x;
    }

    if(candles.length < 2) {
      return null;
    }

    var lastX = candles[candles.length - 1].x;
    var extraBars = targetIndex - (candles.length - 1);

    if(isDate(lastX)) {
      return new Date(lastX.getTime() + extraBars * inferredStep);
    }

    return lastX + extraBars * inferredStep;
  }

  function buildDataPoints(descriptor, calculation, parameters) {
    var dataPoints = [];
    var candles = calculation.candles;
    var outputs = calculation.outputs;
    var positiveColor = isNullOrUndefined(parameters.positiveColor) ? defaultPositiveColor : parameters.positiveColor;
    var negativeColor = isNullOrUndefined(parameters.negativeColor) ? defaultNegativeColor : parameters.negativeColor;
    var barOffset = 0;
    var inferredStep = 0;
    var upperValue = null;
    var lowerValue = null;
    var value = null;
    var pointX = null;
    var dataPoint = null;
    var hasStarted = false;

    if(!isNullOrUndefined(descriptor.offset)) {
      barOffset = (typeof descriptor.offset === "function") ? descriptor.offset(parameters) : descriptor.offset;
    }

    if(barOffset > 0 && candles.length >= 2) {
      inferredStep = inferBarStep(candles);
    }

    for(var i = 0; i < candles.length; i++) {
      pointX = (barOffset === 0) ? candles[i].x : resolveOffsetX(candles, i + barOffset, inferredStep);

      if(isNullOrUndefined(pointX)) {
        continue;
      }

      if(descriptor.type === "rangeArea") {
        upperValue = outputs[descriptor.outputs[0]][i];
        lowerValue = outputs[descriptor.outputs[1]][i];

        if(!isNullOrUndefined(upperValue) && !isNullOrUndefined(lowerValue)) {
          hasStarted = true;
          dataPoints.push({ x: pointX, y: [lowerValue, upperValue] });
        } else if(descriptor.breakOnNull === true && hasStarted === true) {
          dataPoints.push({ x: pointX, y: null });
        }
      } else {
        value = outputs[descriptor.output][i];

        if(!isNullOrUndefined(value)) {
          hasStarted = true;
          dataPoint = { x: pointX, y: value };

          if(descriptor.colorBySign === true) {
            dataPoint.color = (value >= 0) ? positiveColor : negativeColor;
          } else if(!isNullOrUndefined(descriptor.colorOutput) && !isNullOrUndefined(outputs[descriptor.colorOutput][i])) {
            dataPoint.color = (outputs[descriptor.colorOutput][i] >= 0) ? positiveColor : negativeColor;
          }

          dataPoints.push(dataPoint);
        } else if(descriptor.breakOnNull === true && hasStarted === true) {
          dataPoints.push({ x: pointX, y: null });
        }
      }
    }

    return dataPoints;
  }

  function findInvalidParameter(definition, parameters) {
    var parameterNames = definition.integerParameters;
    var value = null;

    if(isNullOrUndefined(parameterNames)) {
      return null;
    }

    for(var i = 0; i < parameterNames.length; i++) {
      value = parameters[parameterNames[i]];

      if(!isFiniteNumber(value) || value < 1 || Math.floor(value) !== value) {
        return parameterNames[i];
      }
    }

    return null;
  }

  /* Holds every indicator added to one chart. `options` is the chart's options object; `chart` is optional and only used to render. */
  function createIndicatorSet(options, chart) {
    var isStockChart = isArray(options.charts);
    var entries = [];
    var createdEntryCount = 0;
    var indicatorSet = null;

    function renderChart() {
      if(!isNullOrUndefined(chart)) {
        chart.render();
      }
    }

    function findEntryIndex(identifier) {
      for(var i = 0; i < entries.length; i++) {
        if(entries[i].identifier === identifier) {
          return i;
        }
      }

      return -1;
    }

    function createIdentifier(configuration) {
      var baseIdentifier = isNullOrUndefined(configuration.id) ? configuration.type : configuration.id;
      var candidateIdentifier = baseIdentifier;
      var duplicateCounter = 1;

      while(findEntryIndex(candidateIdentifier) !== -1) {
        duplicateCounter++;
        candidateIdentifier = baseIdentifier + "-" + duplicateCounter;
      }

      return candidateIdentifier;
    }

    function getDataSeries(chartIndex, seriesIndex) {
      var dataSeriesList = null;

      if(isStockChart === true) {
        if(isNullOrUndefined(options.charts[chartIndex])) {
          return null;
        }

        dataSeriesList = options.charts[chartIndex].data;
      } else {
        dataSeriesList = options.data;
      }

      if(isNullOrUndefined(dataSeriesList) || isNullOrUndefined(dataSeriesList[seriesIndex])) {
        return null;
      }

      return dataSeriesList[seriesIndex];
    }

    function getVolumeDataSeries(parameters) {
      if(isNullOrUndefined(parameters.volumeSeriesIndex)) {
        return null;
      }

      return getDataSeries(isNullOrUndefined(parameters.volumeChartIndex) ? parameters.chartIndex : parameters.volumeChartIndex, parameters.volumeSeriesIndex);
    }

    function describeDataProblem(definition, parameters, priceData) {
      if(priceData.candles.length === 0) {
        return null;
      }

      if(definition.requiresOhlc === true && priceData.hasOhlc === false) {
        return parameters.type + " needs candlestick or OHLC data";
      }

      if(definition.requiresVolume === true && priceData.hasVolume === false) {
        return parameters.type + " needs volume. Add a volume property to each data point or set volumeSeriesIndex (and volumeChartIndex in a StockChart).";
      }

      return null;
    }

    function readPriceData(parameters) {
      return readCandles(getDataSeries(parameters.chartIndex, parameters.seriesIndex), getVolumeDataSeries(parameters));
    }

    function calculateEntry(entry) {
      var priceData = readPriceData(entry.parameters);
      var dataProblem = describeDataProblem(entry.definition, entry.parameters, priceData);

      if(!isNullOrUndefined(dataProblem)) {
        warn(dataProblem);
        return null;
      }

      return { candles: priceData.candles, outputs: entry.definition.calculate(priceData.candles, entry.parameters) };
    }

    function refreshEntry(entry) {
      var calculation = calculateEntry(entry);

      for(var i = 0; i < entry.definition.series.length; i++) {
        entry.seriesList[i].dataPoints = isNullOrUndefined(calculation) ? [] : buildDataPoints(entry.definition.series[i], calculation, entry.parameters);
      }

      entry.sourceSignature = describeLastDataPoint(getDataSeries(entry.parameters.chartIndex, entry.parameters.seriesIndex)) + "#" + describeLastDataPoint(getVolumeDataSeries(entry.parameters));
    }

    function createPane(entry) {
      var pane = {
        height: isNullOrUndefined(entry.parameters.paneHeight) ? defaultPaneHeight : entry.parameters.paneHeight,
        axisX: { crosshair: { enabled: true, snapToDataPoint: true }, tickLength: 0, labelFormatter: function() { return ""; } },
        axisY: {},
        toolTip: { shared: true },
        legend: { verticalAlign: "top", horizontalAlign: "left" },
        data: entry.seriesList
      };

      var priceChartOptions = options.charts[entry.parameters.chartIndex];

      /* Panes look like the price chart: same axis colours and fonts, tooltip and legend colours. */
      copySelectedProperties(priceChartOptions.axisX, pane.axisX, inheritedAxisProperties);
      copySelectedProperties(priceChartOptions.axisY, pane.axisY, inheritedAxisProperties);
      copySelectedProperties(priceChartOptions.toolTip, pane.toolTip, inheritedToolTipProperties);
      copySelectedProperties(priceChartOptions.legend, pane.legend, ["fontColor", "fontSize", "fontFamily"]);

      if(!isNullOrUndefined(entry.definition.paneOptions)) {
        mergeDeep(pane, entry.definition.paneOptions(entry.parameters));
      }

      mergeDeep(pane, entry.parameters.paneOptions);

      return pane;
    }

    function detachEntry(entry) {
      if(!isNullOrUndefined(entry.pane)) {
        removeFromArray(options.charts, entry.pane);
      } else {
        for(var i = 0; i < entry.seriesList.length; i++) {
          removeFromArray(entry.hostList, entry.seriesList[i]);
        }
      }
    }

    function addEntry(configuration) {
      if(isNullOrUndefined(configuration) || isNullOrUndefined(configuration.type)) {
        warn("Each indicator needs a type, for example { type: \"sma\", period: 20 }");
        return null;
      }

      if(!containsProperty(registeredIndicators, configuration.type)) {
        warn("Unknown indicator \"" + configuration.type + "\". Load its file from the indicators folder.");
        return null;
      }

      var definition = registeredIndicators[configuration.type];

      if(definition.placement === "pane" && isStockChart === false) {
        warn(configuration.type + " is supported only in StockChart");
        return null;
      }

      var parameters = copyProperties(copyProperties({ chartIndex: 0, seriesIndex: 0 }, definition.defaults), configuration);
      var invalidParameterName = findInvalidParameter(definition, parameters);

      if(!isNullOrUndefined(invalidParameterName)) {
        warn(configuration.type + ": " + invalidParameterName + " must be a whole number of at least 1");
        return null;
      }

      if(!isNullOrUndefined(definition.validate)) {
        var validationMessage = definition.validate(parameters);

        if(!isNullOrUndefined(validationMessage)) {
          warn(configuration.type + ": " + validationMessage);
          return null;
        }
      }

      if(isNullOrUndefined(getDataSeries(parameters.chartIndex, parameters.seriesIndex))) {
        warn(configuration.type + ": no data series found at seriesIndex " + parameters.seriesIndex);
        return null;
      }

      var dataProblem = describeDataProblem(definition, parameters, readPriceData(parameters));

      if(!isNullOrUndefined(dataProblem)) {
        warn(dataProblem);
        return null;
      }

      var entry = {
        identifier: createIdentifier(configuration),
        definition: definition,
        parameters: parameters,
        seriesList: [],
        pane: null,
        hostList: null,
        sourceSignature: ""
      };

      for(var i = 0; i < definition.series.length; i++) {
        entry.seriesList.push(createSeriesShell(definition.series[i], parameters, createdEntryCount));
      }

      createdEntryCount++;

      if(definition.placement === "pane") {
        entry.pane = createPane(entry);
        options.charts.push(entry.pane);
      } else {
        entry.hostList = (isStockChart === true) ? options.charts[parameters.chartIndex].data : options.data;

        for(var j = 0; j < entry.seriesList.length; j++) {
          entry.hostList.push(entry.seriesList[j]);
        }
      }

      refreshEntry(entry);
      entries.push(entry);

      return entry.identifier;
    }

    indicatorSet = {
      /* Adds an indicator and renders the chart. Returns its identifier, or null when it was ignored (a warning is logged). */
      add: function(configuration) {
        var identifier = addEntry(configuration);

        if(!isNullOrUndefined(identifier)) {
          renderChart();
        }

        return identifier;
      },

      remove: function(identifier) {
        var entryIndex = findEntryIndex(identifier);

        if(entryIndex === -1) {
          return false;
        }

        detachEntry(entries[entryIndex]);
        entries.splice(entryIndex, 1);
        renderChart();

        return true;
      },

      /* Recalculates every indicator from the current data and renders. Call it after the price data changes. */
      update: function() {
        for(var i = 0; i < entries.length; i++) {
          refreshEntry(entries[i]);
        }

        renderChart();
      },

      destroy: function() {
        for(var i = 0; i < entries.length; i++) {
          detachEntry(entries[i]);
        }

        entries = [];

        if(!isNullOrUndefined(chart)) {
          chart.technicalIndicators = null;
        }

        renderChart();
      },

      getIdentifiers: function() {
        var identifiers = [];

        for(var i = 0; i < entries.length; i++) {
          identifiers.push(entries[i].identifier);
        }

        return identifiers;
      },

      /* Used by apply(), options() and enable(); they decide when to render. */
      addWithoutRendering: addEntry,

      refreshChangedEntries: function() {
        var currentSignature = "";

        for(var i = 0; i < entries.length; i++) {
          currentSignature = describeLastDataPoint(getDataSeries(entries[i].parameters.chartIndex, entries[i].parameters.seriesIndex)) + "#" + describeLastDataPoint(getVolumeDataSeries(entries[i].parameters));

          if(currentSignature !== entries[i].sourceSignature) {
            refreshEntry(entries[i]);
          }
        }
      }
    };

    return indicatorSet;
  }

  function addConfigurations(indicatorSet, configurations) {
    if(!isArray(configurations)) {
      return;
    }

    for(var i = 0; i < configurations.length; i++) {
      indicatorSet.addWithoutRendering(configurations[i]);
    }
  }

  /* Call once the price data is in the chart options. Reads chart.options.indicators, adds the series and panes, and renders. */
  function applyIndicators(chart, indicatorConfigurations) {
    if(isNullOrUndefined(chart) || isNullOrUndefined(chart.options)) {
      warn("apply() needs a CanvasJS Chart or StockChart");
      return null;
    }

    var indicatorSet = chart.technicalIndicators;

    if(isNullOrUndefined(indicatorSet)) {
      indicatorSet = createIndicatorSet(chart.options, chart);
      chart.technicalIndicators = indicatorSet;
      addConfigurations(indicatorSet, isNullOrUndefined(indicatorConfigurations) ? chart.options.indicators : indicatorConfigurations);
      chart.render();
    } else {
      addConfigurations(indicatorSet, indicatorConfigurations);
      indicatorSet.update();
    }

    return indicatorSet;
  }

  /* Adds the indicators in options.indicators to the options object and returns it. Use it when the data points are already in the options. */
  function addIndicatorsToOptions(chartOptions) {
    addConfigurations(createIndicatorSet(chartOptions, null), chartOptions.indicators);

    return chartOptions;
  }

  function prepareChartForRender(chart) {
    if(isNullOrUndefined(chart.options) || !isArray(chart.options.indicators)) {
      return;
    }

    if(isNullOrUndefined(chart.technicalIndicators)) {
      chart.technicalIndicators = createIndicatorSet(chart.options, chart);
      addConfigurations(chart.technicalIndicators, chart.options.indicators);
    } else {
      chart.technicalIndicators.refreshChangedEntries();
    }
  }

  function wrapRender(chartConstructor) {
    if(isNullOrUndefined(chartConstructor) || isNullOrUndefined(chartConstructor.prototype) || typeof chartConstructor.prototype.render !== "function") {
      return;
    }

    var prototypeObject = chartConstructor.prototype;

    for(var i = 0; i < wrappedPrototypes.length; i++) {
      if(wrappedPrototypes[i].prototypeObject === prototypeObject) {
        return;
      }
    }

    var originalRender = prototypeObject.render;

    prototypeObject.render = function() {
      prepareChartForRender(this);

      return originalRender.apply(this, arguments);
    };

    wrappedPrototypes.push({ prototypeObject: prototypeObject, originalRender: originalRender });
  }

  /* Optional. Wraps render() once so that "indicators" in the options works without calling apply(), and indicators recalculate when the data changes. */
  function enableAutomaticMode(canvasJsNamespace) {
    var namespace = isNullOrUndefined(canvasJsNamespace) ? window.CanvasJS : canvasJsNamespace;

    if(isNullOrUndefined(namespace)) {
      warn("enable() could not find CanvasJS. Load CanvasJS first or pass it as the argument.");
      return false;
    }

    wrapRender(namespace.Chart);
    wrapRender(namespace.StockChart);

    return true;
  }

  function disableAutomaticMode() {
    for(var i = 0; i < wrappedPrototypes.length; i++) {
      wrappedPrototypes[i].prototypeObject.render = wrappedPrototypes[i].originalRender;
    }

    wrappedPrototypes = [];
  }

  window.TechnicalIndicators = {
    version: "1.0.0",
    calculations: calculations,
    isNullOrUndefined: isNullOrUndefined,
    isFiniteNumber: isFiniteNumber,
    register: registerIndicator,
    getRegisteredTypes: getRegisteredTypes,
    getPlacement: getPlacement,
    apply: applyIndicators,
    options: addIndicatorsToOptions,
    enable: enableAutomaticMode,
    disable: disableAutomaticMode
  };
})(window);

/* Accumulation / Distribution. Pane. Works only in StockChart. Needs OHLC and volume.
 * { type: "ad", paneHeight: 120 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;

  window.TechnicalIndicators.register({
    type: "ad",
    name: "Accumulation / Distribution",
    placement: "pane",
    requiresOhlc: true,
    requiresVolume: true,
    defaults: {},
    calculate: function(candles) {
      return { accumulationDistribution: calculations.accumulationDistribution(candles) };
    },
    series: [
      { type: "line", output: "accumulationDistribution", colorIndex: 0, label: "Accumulation / Distribution" }
    ]
  });
})(window);

/* Arnaud Legoux Moving Average. Overlay. Works in Chart and StockChart.
 * { type: "alma", period: 9, offset: 0.85, sigma: 6, source: "close" } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;
  var isFiniteNumber = window.TechnicalIndicators.isFiniteNumber;

  window.TechnicalIndicators.register({
    type: "alma",
    name: "Arnaud Legoux Moving Average",
    placement: "overlay",
    requiresOhlc: false,
    requiresVolume: false,
    defaults: { period: 9, offset: 0.85, sigma: 6, source: "close" },
    integerParameters: ["period"],
    validate: function(parameters) {
      if(!isFiniteNumber(parameters.offset) || parameters.offset < 0 || parameters.offset > 1) {
        return "offset must be a number between 0 and 1";
      }

      if(!isFiniteNumber(parameters.sigma) || parameters.sigma <= 0) {
        return "sigma must be a positive number";
      }

      return null;
    },
    calculate: function(candles, parameters) {
      var period = parameters.period;
      var sourceValues = calculations.extractValues(candles, parameters.source);
      var centerOffset = parameters.offset * (period - 1);
      var width = period / parameters.sigma;
      var weights = [];
      var weightSum = 0;
      var weightValue = 0;

      for(var i = 0; i < period; i++) {
        weightValue = Math.exp(-Math.pow(i - centerOffset, 2) / (2 * width * width));
        weights.push(weightValue);
        weightSum += weightValue;
      }

      var arnaudLegouxMovingAverage = [];
      var weightedSum = 0;
      var isWindowComplete = true;

      for(var j = 0; j < sourceValues.length; j++) {
        if(j < period - 1) {
          arnaudLegouxMovingAverage.push(null);
        } else {
          weightedSum = 0;
          isWindowComplete = true;

          for(var k = 0; k < period; k++) {
            if(isNullOrUndefined(sourceValues[j - period + 1 + k])) {
              isWindowComplete = false;
              break;
            }

            weightedSum += weights[k] * sourceValues[j - period + 1 + k];
          }

          arnaudLegouxMovingAverage.push(isWindowComplete === true ? weightedSum / weightSum : null);
        }
      }

      return { arnaudLegouxMovingAverage: arnaudLegouxMovingAverage };
    },
    series: [
      { type: "line", output: "arnaudLegouxMovingAverage", colorIndex: 0, label: function(parameters) { return "ALMA (" + parameters.period + ", " + parameters.offset + ", " + parameters.sigma + ")"; } }
    ]
  });
})(window);

/* Aroon Oscillator. Pane. Works only in StockChart. Needs OHLC data.
 * { type: "aroonosc", period: 14, paneHeight: 120 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;

  window.TechnicalIndicators.register({
    type: "aroonosc",
    name: "Aroon Oscillator",
    placement: "pane",
    requiresOhlc: true,
    requiresVolume: false,
    defaults: { period: 14 },
    integerParameters: ["period"],
    calculate: function(candles, parameters) {
      var lines = calculations.aroon(candles, parameters.period);

      return { aroonOscillator: calculations.subtract(lines.aroonUp, lines.aroonDown) };
    },
    series: [
      { type: "line", output: "aroonOscillator", colorIndex: 0, label: function(parameters) { return "Aroon Osc (" + parameters.period + ")"; } }
    ],
    paneOptions: function() {
      return {
        axisY: {
          minimum: -100,
          maximum: 100,
          stripLines: [
            { value: 0, color: "#9E9E9E", thickness: 1, lineDashType: "dash" }
          ]
        }
      };
    }
  });
})(window);

/* Aroon. Pane. Works only in StockChart. Needs OHLC data.
 * { type: "aroon", period: 14, overbought: 70, oversold: 30, paneHeight: 120 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;

  window.TechnicalIndicators.register({
    type: "aroon",
    name: "Aroon",
    placement: "pane",
    requiresOhlc: true,
    requiresVolume: false,
    defaults: { period: 14, overbought: 70, oversold: 30 },
    integerParameters: ["period"],
    calculate: function(candles, parameters) {
      return calculations.aroon(candles, parameters.period);
    },
    series: [
      { type: "line", output: "aroonUp", trendColor: "positive", label: function(parameters) { return "Aroon Up (" + parameters.period + ")"; } },
      { type: "line", output: "aroonDown", trendColor: "negative", label: function(parameters) { return "Aroon Down (" + parameters.period + ")"; } }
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

/* Average Directional Index (Wilder). Pane. Works only in StockChart. Needs OHLC data.
 * { type: "adx", period: 14, threshold: 25, paneHeight: 120 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;

  window.TechnicalIndicators.register({
    type: "adx",
    name: "Average Directional Index",
    placement: "pane",
    requiresOhlc: true,
    requiresVolume: false,
    defaults: { period: 14, threshold: 25 },
    integerParameters: ["period"],
    calculate: function(candles, parameters) {
      var period = parameters.period;
      var smoothingFactor = 1 / period;
      var trueRanges = calculations.trueRange(candles);
      var plusDirectionalMovement = [];
      var minusDirectionalMovement = [];
      var upwardMove = 0;
      var downwardMove = 0;

      if(candles.length > 0) {
        /* Bar 0 provides the initial high, low and close; directional movement and true range begin on bar 1. */
        trueRanges[0] = null;
        plusDirectionalMovement.push(null);
        minusDirectionalMovement.push(null);
      }

      for(var i = 1; i < candles.length; i++) {
        upwardMove = candles[i].high - candles[i - 1].high;
        downwardMove = candles[i - 1].low - candles[i].low;
        plusDirectionalMovement.push((upwardMove > downwardMove && upwardMove > 0) ? upwardMove : 0);
        minusDirectionalMovement.push((downwardMove > upwardMove && downwardMove > 0) ? downwardMove : 0);
      }

      var smoothedTrueRange = calculations.exponentialSmoothing(trueRanges, period, smoothingFactor);
      var smoothedPlusMovement = calculations.exponentialSmoothing(plusDirectionalMovement, period, smoothingFactor);
      var smoothedMinusMovement = calculations.exponentialSmoothing(minusDirectionalMovement, period, smoothingFactor);
      var plusDirectionalIndicator = [];
      var minusDirectionalIndicator = [];
      var directionalIndex = [];
      var plusValue = 0;
      var minusValue = 0;
      var directionalSum = 0;

      for(var j = 0; j < candles.length; j++) {
        if(isNullOrUndefined(smoothedTrueRange[j]) || isNullOrUndefined(smoothedPlusMovement[j]) || isNullOrUndefined(smoothedMinusMovement[j])) {
          plusDirectionalIndicator.push(null);
          minusDirectionalIndicator.push(null);
          directionalIndex.push(null);
        } else {
          plusValue = (smoothedTrueRange[j] === 0) ? 0 : (smoothedPlusMovement[j] / smoothedTrueRange[j]) * 100;
          minusValue = (smoothedTrueRange[j] === 0) ? 0 : (smoothedMinusMovement[j] / smoothedTrueRange[j]) * 100;
          directionalSum = plusValue + minusValue;
          plusDirectionalIndicator.push(plusValue);
          minusDirectionalIndicator.push(minusValue);
          directionalIndex.push(directionalSum === 0 ? 0 : Math.abs(plusValue - minusValue) / directionalSum * 100);
        }
      }

      return {
        averageDirectionalIndex: calculations.exponentialSmoothing(directionalIndex, period, smoothingFactor),
        plusDirectionalIndicator: plusDirectionalIndicator,
        minusDirectionalIndicator: minusDirectionalIndicator
      };
    },
    series: [
      { type: "line", output: "averageDirectionalIndex", colorIndex: 0, label: function(parameters) { return "ADX (" + parameters.period + ")"; } },
      { type: "line", output: "plusDirectionalIndicator", colorIndex: 3, label: "+DI", seriesOptions: { lineThickness: 1.5 } },
      { type: "line", output: "minusDirectionalIndicator", colorIndex: 4, label: "-DI", seriesOptions: { lineThickness: 1.5 } }
    ],
    paneOptions: function(parameters) {
      return {
        axisY: {
          minimum: 0,
          maximum: 100,
          stripLines: [
            { value: parameters.threshold, color: "#9E9E9E", thickness: 1, lineDashType: "dash" }
          ]
        }
      };
    }
  });
})(window);

/* Average True Range (Wilder). Pane. Works only in StockChart. Needs OHLC data.
 * { type: "atr", period: 14, paneHeight: 120 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;

  window.TechnicalIndicators.register({
    type: "atr",
    name: "Average True Range",
    placement: "pane",
    requiresOhlc: true,
    requiresVolume: false,
    defaults: { period: 14 },
    integerParameters: ["period"],
    calculate: function(candles, parameters) {
      return { averageTrueRange: calculations.exponentialSmoothing(calculations.trueRange(candles), parameters.period, 1 / parameters.period) };
    },
    series: [
      { type: "line", output: "averageTrueRange", colorIndex: 0, label: function(parameters) { return "ATR (" + parameters.period + ")"; } }
    ]
  });
})(window);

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

/* Bollinger Bands %b. Pane. Works only in StockChart.
 * { type: "bbpercent", period: 20, standardDeviations: 2, source: "close", paneHeight: 120 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;

  window.TechnicalIndicators.register({
    type: "bbpercent",
    name: "Bollinger Bands %b",
    placement: "pane",
    requiresOhlc: false,
    requiresVolume: false,
    defaults: { period: 20, standardDeviations: 2, source: "close" },
    integerParameters: ["period"],
    calculate: function(candles, parameters) {
      var sourceValues = calculations.extractValues(candles, parameters.source);
      var bands = calculations.bollingerBands(sourceValues, parameters.period, parameters.standardDeviations);
      var percentB = [];
      var bandSpan = 0;

      for(var i = 0; i < sourceValues.length; i++) {
        if(isNullOrUndefined(bands.upperBand[i]) || isNullOrUndefined(bands.lowerBand[i]) || isNullOrUndefined(sourceValues[i])) {
          percentB.push(null);
        } else {
          bandSpan = bands.upperBand[i] - bands.lowerBand[i];
          percentB.push(bandSpan === 0 ? 0.5 : (sourceValues[i] - bands.lowerBand[i]) / bandSpan);
        }
      }

      return { percentB: percentB };
    },
    series: [
      { type: "line", output: "percentB", colorIndex: 0, label: function(parameters) { return "BB %b (" + parameters.period + ", " + parameters.standardDeviations + ")"; } }
    ],
    paneOptions: function() {
      return {
        axisY: {
          stripLines: [
            { value: 1, color: "#9E9E9E", thickness: 1, lineDashType: "dash" },
            { value: 0, color: "#9E9E9E", thickness: 1, lineDashType: "dash" }
          ]
        }
      };
    }
  });
})(window);

/* Bollinger Bands. Overlay. Works in Chart and StockChart.
 * { type: "bollinger", period: 20, standardDeviations: 2, source: "close" } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;

  window.TechnicalIndicators.register({
    type: "bollinger",
    name: "Bollinger Bands",
    placement: "overlay",
    requiresOhlc: false,
    requiresVolume: false,
    defaults: { period: 20, standardDeviations: 2, source: "close" },
    integerParameters: ["period"],
    calculate: function(candles, parameters) {
      return calculations.bollingerBands(calculations.extractValues(candles, parameters.source), parameters.period, parameters.standardDeviations);
    },
    series: [
      { type: "rangeArea", outputs: ["upperBand", "lowerBand"], colorIndex: 0, label: function(parameters) { return "Bollinger Bands (" + parameters.period + ", " + parameters.standardDeviations + ")"; } },
      { type: "line", output: "middleBand", colorIndex: 0, label: "Bollinger Middle", seriesOptions: { lineThickness: 1, lineDashType: "dash" } }
    ]
  });
})(window);

/* Bollinger BandWidth. Pane. Works only in StockChart.
 * { type: "bbwidth", period: 20, standardDeviations: 2, source: "close", paneHeight: 120 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;

  window.TechnicalIndicators.register({
    type: "bbwidth",
    name: "Bollinger BandWidth",
    placement: "pane",
    requiresOhlc: false,
    requiresVolume: false,
    defaults: { period: 20, standardDeviations: 2, source: "close" },
    integerParameters: ["period"],
    calculate: function(candles, parameters) {
      var bands = calculations.bollingerBands(calculations.extractValues(candles, parameters.source), parameters.period, parameters.standardDeviations);
      var bandWidth = [];

      for(var i = 0; i < bands.middleBand.length; i++) {
        if(isNullOrUndefined(bands.upperBand[i]) || isNullOrUndefined(bands.lowerBand[i]) || isNullOrUndefined(bands.middleBand[i])) {
          bandWidth.push(null);
        } else {
          bandWidth.push(bands.middleBand[i] === 0 ? 0 : ((bands.upperBand[i] - bands.lowerBand[i]) / bands.middleBand[i]) * 100);
        }
      }

      return { bandWidth: bandWidth };
    },
    series: [
      { type: "line", output: "bandWidth", colorIndex: 0, label: function(parameters) { return "BB Width (" + parameters.period + ", " + parameters.standardDeviations + ")"; } }
    ]
  });
})(window);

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

/* Chaikin Oscillator. Pane. Works only in StockChart. Needs OHLC and volume.
 * { type: "cho", fastPeriod: 3, slowPeriod: 10, paneHeight: 120 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;

  window.TechnicalIndicators.register({
    type: "cho",
    name: "Chaikin Oscillator",
    placement: "pane",
    requiresOhlc: true,
    requiresVolume: true,
    defaults: { fastPeriod: 3, slowPeriod: 10 },
    integerParameters: ["fastPeriod", "slowPeriod"],
    validate: function(parameters) {
      if(parameters.fastPeriod >= parameters.slowPeriod) {
        return "fastPeriod must be smaller than slowPeriod";
      }

      return null;
    },
    calculate: function(candles, parameters) {
      var distributionLine = calculations.accumulationDistribution(candles);
      var fastAverage = calculations.exponentialSmoothing(distributionLine, parameters.fastPeriod, 2 / (parameters.fastPeriod + 1));
      var slowAverage = calculations.exponentialSmoothing(distributionLine, parameters.slowPeriod, 2 / (parameters.slowPeriod + 1));

      return { chaikinOscillator: calculations.subtract(fastAverage, slowAverage) };
    },
    series: [
      { type: "line", output: "chaikinOscillator", colorIndex: 0, label: function(parameters) { return "Chaikin Osc (" + parameters.fastPeriod + ", " + parameters.slowPeriod + ")"; } }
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

/* Chande Kroll Stop. Overlay. Works in Chart and StockChart. Needs OHLC data.
 * { type: "chandekroll", period: 10, atrMultiplier: 1, stopLength: 9 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;
  var isFiniteNumber = window.TechnicalIndicators.isFiniteNumber;

  window.TechnicalIndicators.register({
    type: "chandekroll",
    name: "Chande Kroll Stop",
    placement: "overlay",
    requiresOhlc: true,
    requiresVolume: false,
    defaults: { period: 10, atrMultiplier: 1, stopLength: 9 },
    integerParameters: ["period", "stopLength"],
    validate: function(parameters) {
      if(!isFiniteNumber(parameters.atrMultiplier) || parameters.atrMultiplier <= 0) {
        return "atrMultiplier must be a positive number";
      }

      return null;
    },
    calculate: function(candles, parameters) {
      var averageTrueRanges = calculations.exponentialSmoothing(calculations.trueRange(candles), parameters.period, 1 / parameters.period);
      var highestHighs = calculations.rollingExtreme(calculations.extractValues(candles, "high"), parameters.period, true);
      var lowestLows = calculations.rollingExtreme(calculations.extractValues(candles, "low"), parameters.period, false);
      var firstHighStop = [];
      var firstLowStop = [];

      for(var i = 0; i < candles.length; i++) {
        if(isNullOrUndefined(averageTrueRanges[i]) || isNullOrUndefined(highestHighs[i]) || isNullOrUndefined(lowestLows[i])) {
          firstHighStop.push(null);
          firstLowStop.push(null);
        } else {
          firstHighStop.push(highestHighs[i] - parameters.atrMultiplier * averageTrueRanges[i]);
          firstLowStop.push(lowestLows[i] + parameters.atrMultiplier * averageTrueRanges[i]);
        }
      }

      return {
        stopHigh: calculations.rollingExtreme(firstHighStop, parameters.stopLength, true),
        stopLow: calculations.rollingExtreme(firstLowStop, parameters.stopLength, false)
      };
    },
    series: [
      { type: "line", output: "stopHigh", trendColor: "negative", label: function(parameters) { return "Stop High (" + parameters.period + ", " + parameters.stopLength + ")"; } },
      { type: "line", output: "stopLow", trendColor: "positive", label: function(parameters) { return "Stop Low (" + parameters.period + ", " + parameters.stopLength + ")"; } }
    ]
  });
})(window);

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

/* Chandelier Exit. Overlay. Works in Chart and StockChart. Needs OHLC data.
 * { type: "chandelier", period: 22, multiplier: 3 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;
  var isFiniteNumber = window.TechnicalIndicators.isFiniteNumber;

  window.TechnicalIndicators.register({
    type: "chandelier",
    name: "Chandelier Exit",
    placement: "overlay",
    requiresOhlc: true,
    requiresVolume: false,
    defaults: { period: 22, multiplier: 3 },
    integerParameters: ["period"],
    validate: function(parameters) {
      if(!isFiniteNumber(parameters.multiplier) || parameters.multiplier <= 0) {
        return "multiplier must be a positive number";
      }

      return null;
    },
    calculate: function(candles, parameters) {
      var period = parameters.period;
      var multiplier = parameters.multiplier;
      var averageTrueRanges = calculations.exponentialSmoothing(calculations.trueRange(candles), period, 1 / period);
      var highestHighs = calculations.rollingExtreme(calculations.extractValues(candles, "high"), period, true);
      var lowestLows = calculations.rollingExtreme(calculations.extractValues(candles, "low"), period, false);
      var longStopSeries = [];
      var shortStopSeries = [];
      var longStop = null;
      var shortStop = null;
      var previousLongStop = null;
      var previousShortStop = null;
      var trendDirection = 1;
      var rawLongStop = 0;
      var rawShortStop = 0;

      for(var i = 0; i < candles.length; i++) {
        if(isNullOrUndefined(averageTrueRanges[i]) || isNullOrUndefined(highestHighs[i]) || isNullOrUndefined(lowestLows[i])) {
          longStopSeries.push(null);
          shortStopSeries.push(null);
        } else {
          rawLongStop = highestHighs[i] - multiplier * averageTrueRanges[i];
          rawShortStop = lowestLows[i] + multiplier * averageTrueRanges[i];

          if(isNullOrUndefined(previousLongStop) || isNullOrUndefined(previousShortStop)) {
            longStop = rawLongStop;
            shortStop = rawShortStop;
            trendDirection = (candles[i].close >= (rawLongStop + rawShortStop) / 2) ? 1 : -1;
          } else {
            longStop = (candles[i - 1].close > previousLongStop) ? Math.max(rawLongStop, previousLongStop) : rawLongStop;
            shortStop = (candles[i - 1].close < previousShortStop) ? Math.min(rawShortStop, previousShortStop) : rawShortStop;

            if(candles[i].close > previousShortStop) {
              trendDirection = 1;
            } else if(candles[i].close < previousLongStop) {
              trendDirection = -1;
            }
          }

          previousLongStop = longStop;
          previousShortStop = shortStop;

          if(trendDirection === 1) {
            longStopSeries.push(longStop);
            shortStopSeries.push(null);
          } else {
            longStopSeries.push(null);
            shortStopSeries.push(shortStop);
          }
        }
      }

      return { longStop: longStopSeries, shortStop: shortStopSeries };
    },
    series: [
      { type: "line", output: "longStop", breakOnNull: true, trendColor: "positive", label: function(parameters) { return "Chandelier Long (" + parameters.period + ", " + parameters.multiplier + ")"; }, seriesOptions: { connectNullData: false } },
      { type: "line", output: "shortStop", breakOnNull: true, trendColor: "negative", label: function(parameters) { return "Chandelier Short (" + parameters.period + ", " + parameters.multiplier + ")"; }, seriesOptions: { connectNullData: false } }
    ]
  });
})(window);

/* Choppiness Index. Pane. Works only in StockChart. Needs OHLC data.
 * { type: "chop", period: 14, highThreshold: 61.8, lowThreshold: 38.2, paneHeight: 120 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;

  window.TechnicalIndicators.register({
    type: "chop",
    name: "Choppiness Index",
    placement: "pane",
    requiresOhlc: true,
    requiresVolume: false,
    defaults: { period: 14, highThreshold: 61.8, lowThreshold: 38.2 },
    integerParameters: ["period"],
    validate: function(parameters) {
      if(parameters.period < 2) {
        return "period must be at least 2";
      }

      return null;
    },
    calculate: function(candles, parameters) {
      var period = parameters.period;
      var trueRanges = calculations.trueRange(candles);
      var highestHighs = calculations.rollingExtreme(calculations.extractValues(candles, "high"), period, true);
      var lowestLows = calculations.rollingExtreme(calculations.extractValues(candles, "low"), period, false);
      var choppinessIndex = [];
      var logPeriod = Math.log(period);
      var trueRangeSum = 0;
      var priceRange = 0;

      for(var i = 0; i < candles.length; i++) {
        trueRangeSum += trueRanges[i];

        if(i >= period) {
          trueRangeSum -= trueRanges[i - period];
        }

        if(i < period - 1 || isNullOrUndefined(highestHighs[i]) || isNullOrUndefined(lowestLows[i])) {
          choppinessIndex.push(null);
        } else {
          priceRange = highestHighs[i] - lowestLows[i];
          choppinessIndex.push((priceRange === 0 || trueRangeSum <= 0) ? 50 : 100 * Math.log(trueRangeSum / priceRange) / logPeriod);
        }
      }

      return { choppinessIndex: choppinessIndex };
    },
    series: [
      { type: "line", output: "choppinessIndex", colorIndex: 0, label: function(parameters) { return "CHOP (" + parameters.period + ")"; } }
    ],
    paneOptions: function(parameters) {
      return {
        axisY: {
          minimum: 0,
          maximum: 100,
          stripLines: [
            { value: parameters.highThreshold, color: "#9E9E9E", thickness: 1, lineDashType: "dash" },
            { value: parameters.lowThreshold, color: "#9E9E9E", thickness: 1, lineDashType: "dash" }
          ]
        }
      };
    }
  });
})(window);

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

/* Donchian Channels. Overlay. Works in Chart and StockChart. Needs OHLC data.
 * { type: "donchian", period: 20 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;

  window.TechnicalIndicators.register({
    type: "donchian",
    name: "Donchian Channels",
    placement: "overlay",
    requiresOhlc: true,
    requiresVolume: false,
    defaults: { period: 20 },
    integerParameters: ["period"],
    calculate: function(candles, parameters) {
      var upperBand = calculations.rollingExtreme(calculations.extractValues(candles, "high"), parameters.period, true);
      var lowerBand = calculations.rollingExtreme(calculations.extractValues(candles, "low"), parameters.period, false);
      var middleBand = [];

      for(var i = 0; i < upperBand.length; i++) {
        if(isNullOrUndefined(upperBand[i]) || isNullOrUndefined(lowerBand[i])) {
          middleBand.push(null);
        } else {
          middleBand.push((upperBand[i] + lowerBand[i]) / 2);
        }
      }

      return { upperBand: upperBand, middleBand: middleBand, lowerBand: lowerBand };
    },
    series: [
      { type: "rangeArea", outputs: ["upperBand", "lowerBand"], colorIndex: 0, label: function(parameters) { return "Donchian (" + parameters.period + ")"; } },
      { type: "line", output: "middleBand", colorIndex: 0, label: "Donchian Middle", seriesOptions: { lineThickness: 1, lineDashType: "dash" } }
    ]
  });
})(window);

/* Double Exponential Moving Average. Overlay. Works in Chart and StockChart.
 * { type: "dema", period: 20, source: "close" } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;

  window.TechnicalIndicators.register({
    type: "dema",
    name: "Double Exponential Moving Average",
    placement: "overlay",
    requiresOhlc: false,
    requiresVolume: false,
    defaults: { period: 20, source: "close" },
    integerParameters: ["period"],
    calculate: function(candles, parameters) {
      var smoothingFactor = 2 / (parameters.period + 1);
      var firstEma = calculations.exponentialSmoothing(calculations.extractValues(candles, parameters.source), parameters.period, smoothingFactor);
      var secondEma = calculations.exponentialSmoothing(firstEma, parameters.period, smoothingFactor);
      var doubleExponentialMovingAverage = [];

      for(var i = 0; i < firstEma.length; i++) {
        if(isNullOrUndefined(firstEma[i]) || isNullOrUndefined(secondEma[i])) {
          doubleExponentialMovingAverage.push(null);
        } else {
          doubleExponentialMovingAverage.push(2 * firstEma[i] - secondEma[i]);
        }
      }

      return { doubleExponentialMovingAverage: doubleExponentialMovingAverage };
    },
    series: [
      { type: "line", output: "doubleExponentialMovingAverage", colorIndex: 0, label: function(parameters) { return "DEMA (" + parameters.period + ")"; } }
    ]
  });
})(window);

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

/* Elder's Force Index. Pane. Works only in StockChart. Needs volume.
 * { type: "efi", period: 13, paneHeight: 120 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;

  window.TechnicalIndicators.register({
    type: "efi",
    name: "Elder's Force Index",
    placement: "pane",
    requiresOhlc: false,
    requiresVolume: true,
    defaults: { period: 13 },
    integerParameters: ["period"],
    calculate: function(candles, parameters) {
      var rawForce = [];

      if(candles.length > 0) {
        rawForce.push(null);
      }

      for(var i = 1; i < candles.length; i++) {
        rawForce.push((candles[i].close - candles[i - 1].close) * candles[i].volume);
      }

      return { forceIndex: calculations.exponentialSmoothing(rawForce, parameters.period, 2 / (parameters.period + 1)) };
    },
    series: [
      { type: "line", output: "forceIndex", colorIndex: 0, label: function(parameters) { return "EFI (" + parameters.period + ")"; } }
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

/* Moving Average Envelope. Overlay. Works in Chart and StockChart.
 * { type: "env", period: 20, percent: 10, exponential: false, source: "close" } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;
  var isFiniteNumber = window.TechnicalIndicators.isFiniteNumber;

  window.TechnicalIndicators.register({
    type: "env",
    name: "Envelope",
    placement: "overlay",
    requiresOhlc: false,
    requiresVolume: false,
    defaults: { period: 20, percent: 10, exponential: false, source: "close" },
    integerParameters: ["period"],
    validate: function(parameters) {
      if(!isFiniteNumber(parameters.percent) || parameters.percent <= 0) {
        return "percent must be a positive number";
      }

      return null;
    },
    calculate: function(candles, parameters) {
      var sourceValues = calculations.extractValues(candles, parameters.source);
      var middleBand = (parameters.exponential === true)
        ? calculations.exponentialSmoothing(sourceValues, parameters.period, 2 / (parameters.period + 1))
        : calculations.simpleMovingAverage(sourceValues, parameters.period);
      var upperBand = [];
      var lowerBand = [];
      var ratio = parameters.percent / 100;

      for(var i = 0; i < middleBand.length; i++) {
        if(isNullOrUndefined(middleBand[i])) {
          upperBand.push(null);
          lowerBand.push(null);
        } else {
          upperBand.push(middleBand[i] * (1 + ratio));
          lowerBand.push(middleBand[i] * (1 - ratio));
        }
      }

      return { upperBand: upperBand, middleBand: middleBand, lowerBand: lowerBand };
    },
    series: [
      { type: "rangeArea", outputs: ["upperBand", "lowerBand"], colorIndex: 0, label: function(parameters) { return "Envelope (" + parameters.period + ", " + parameters.percent + "%)"; } },
      { type: "line", output: "middleBand", colorIndex: 0, label: "Envelope Basis", seriesOptions: { lineThickness: 1, lineDashType: "dash" } }
    ]
  });
})(window);

/* Exponential Moving Average. Overlay. Works in Chart and StockChart.
 * { type: "ema", period: 20, source: "close" } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;

  window.TechnicalIndicators.register({
    type: "ema",
    name: "Exponential Moving Average",
    placement: "overlay",
    requiresOhlc: false,
    requiresVolume: false,
    defaults: { period: 20, source: "close" },
    integerParameters: ["period"],
    calculate: function(candles, parameters) {
      var sourceValues = calculations.extractValues(candles, parameters.source);

      return { average: calculations.exponentialSmoothing(sourceValues, parameters.period, 2 / (parameters.period + 1)) };
    },
    series: [
      { type: "line", output: "average", colorIndex: 0, label: function(parameters) { return "EMA (" + parameters.period + ")"; } }
    ]
  });
})(window);

/* Hull Moving Average. Overlay. Works in Chart and StockChart.
 * { type: "hma", period: 20, source: "close" } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;

  window.TechnicalIndicators.register({
    type: "hma",
    name: "Hull Moving Average",
    placement: "overlay",
    requiresOhlc: false,
    requiresVolume: false,
    defaults: { period: 20, source: "close" },
    integerParameters: ["period"],
    calculate: function(candles, parameters) {
      var sourceValues = calculations.extractValues(candles, parameters.source);
      var halfPeriod = Math.max(1, Math.floor(parameters.period / 2));
      var sqrtPeriod = Math.max(1, Math.floor(Math.sqrt(parameters.period)));
      var halfWeighted = calculations.weightedMovingAverage(sourceValues, halfPeriod);
      var fullWeighted = calculations.weightedMovingAverage(sourceValues, parameters.period);
      var differenceSeries = [];

      for(var i = 0; i < sourceValues.length; i++) {
        if(isNullOrUndefined(halfWeighted[i]) || isNullOrUndefined(fullWeighted[i])) {
          differenceSeries.push(null);
        } else {
          differenceSeries.push(2 * halfWeighted[i] - fullWeighted[i]);
        }
      }

      return { hullMovingAverage: calculations.weightedMovingAverage(differenceSeries, sqrtPeriod) };
    },
    series: [
      { type: "line", output: "hullMovingAverage", colorIndex: 0, label: function(parameters) { return "HMA (" + parameters.period + ")"; } }
    ]
  });
})(window);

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

/* Kaufman's Adaptive Moving Average. Overlay. Works in Chart and StockChart.
 * { type: "kama", period: 10, fastPeriod: 2, slowPeriod: 30, source: "close" } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;

  window.TechnicalIndicators.register({
    type: "kama",
    name: "Kaufman's Adaptive Moving Average",
    placement: "overlay",
    requiresOhlc: false,
    requiresVolume: false,
    defaults: { period: 10, fastPeriod: 2, slowPeriod: 30, source: "close" },
    integerParameters: ["period", "fastPeriod", "slowPeriod"],
    validate: function(parameters) {
      if(parameters.fastPeriod >= parameters.slowPeriod) {
        return "fastPeriod must be smaller than slowPeriod";
      }

      return null;
    },
    calculate: function(candles, parameters) {
      var period = parameters.period;
      var sourceValues = calculations.extractValues(candles, parameters.source);
      var fastConstant = 2 / (parameters.fastPeriod + 1);
      var slowConstant = 2 / (parameters.slowPeriod + 1);
      var adaptiveMovingAverage = [];
      var volatility = 0;
      var direction = 0;
      var efficiencyRatio = 0;
      var smoothingConstant = 0;
      var currentKama = null;

      for(var i = 0; i < sourceValues.length; i++) {
        if(i < period - 1) {
          adaptiveMovingAverage.push(null);
        } else if(i === period - 1) {
          currentKama = sourceValues[i];
          adaptiveMovingAverage.push(currentKama);
        } else {
          direction = Math.abs(sourceValues[i] - sourceValues[i - period]);
          volatility = 0;

          for(var j = i - period + 1; j <= i; j++) {
            volatility += Math.abs(sourceValues[j] - sourceValues[j - 1]);
          }

          efficiencyRatio = (volatility === 0) ? 0 : direction / volatility;
          smoothingConstant = Math.pow(efficiencyRatio * (fastConstant - slowConstant) + slowConstant, 2);
          currentKama = currentKama + smoothingConstant * (sourceValues[i] - currentKama);
          adaptiveMovingAverage.push(currentKama);
        }
      }

      return { kaufmansAdaptiveMovingAverage: adaptiveMovingAverage };
    },
    series: [
      { type: "line", output: "kaufmansAdaptiveMovingAverage", colorIndex: 0, label: function(parameters) { return "KAMA (" + parameters.period + ", " + parameters.fastPeriod + ", " + parameters.slowPeriod + ")"; } }
    ]
  });
})(window);

/* Keltner Channels. Overlay. Works in Chart and StockChart. Needs OHLC data.
 * { type: "keltner", period: 20, atrPeriod: 10, multiplier: 2, source: "close" } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;
  var isFiniteNumber = window.TechnicalIndicators.isFiniteNumber;

  window.TechnicalIndicators.register({
    type: "keltner",
    name: "Keltner Channels",
    placement: "overlay",
    requiresOhlc: true,
    requiresVolume: false,
    defaults: { period: 20, atrPeriod: 10, multiplier: 2, source: "close" },
    integerParameters: ["period", "atrPeriod"],
    validate: function(parameters) {
      if(!isFiniteNumber(parameters.multiplier) || parameters.multiplier <= 0) {
        return "multiplier must be a positive number";
      }

      return null;
    },
    calculate: function(candles, parameters) {
      var sourceValues = calculations.extractValues(candles, parameters.source);
      var middleBand = calculations.exponentialSmoothing(sourceValues, parameters.period, 2 / (parameters.period + 1));
      var averageTrueRanges = calculations.exponentialSmoothing(calculations.trueRange(candles), parameters.atrPeriod, 1 / parameters.atrPeriod);
      var upperBand = [];
      var lowerBand = [];

      for(var i = 0; i < candles.length; i++) {
        if(isNullOrUndefined(middleBand[i]) || isNullOrUndefined(averageTrueRanges[i])) {
          upperBand.push(null);
          lowerBand.push(null);
        } else {
          upperBand.push(middleBand[i] + parameters.multiplier * averageTrueRanges[i]);
          lowerBand.push(middleBand[i] - parameters.multiplier * averageTrueRanges[i]);
        }
      }

      return { upperBand: upperBand, middleBand: middleBand, lowerBand: lowerBand };
    },
    series: [
      { type: "rangeArea", outputs: ["upperBand", "lowerBand"], colorIndex: 0, label: function(parameters) { return "Keltner (" + parameters.period + ", " + parameters.multiplier + ", " + parameters.atrPeriod + ")"; } },
      { type: "line", output: "middleBand", colorIndex: 0, label: "Keltner Middle", seriesOptions: { lineThickness: 1, lineDashType: "dash" } }
    ]
  });
})(window);

/* Least Squares Moving Average. Overlay. Works in Chart and StockChart.
 * { type: "lsma", period: 25, offset: 0, source: "close" } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;
  var isFiniteNumber = window.TechnicalIndicators.isFiniteNumber;

  window.TechnicalIndicators.register({
    type: "lsma",
    name: "Least Squares Moving Average",
    placement: "overlay",
    requiresOhlc: false,
    requiresVolume: false,
    defaults: { period: 25, offset: 0, source: "close" },
    integerParameters: ["period"],
    validate: function(parameters) {
      if(!isFiniteNumber(parameters.offset) || Math.floor(parameters.offset) !== parameters.offset) {
        return "offset must be a whole number";
      }

      return null;
    },
    calculate: function(candles, parameters) {
      var period = parameters.period;
      var sourceValues = calculations.extractValues(candles, parameters.source);
      var meanX = (period - 1) / 2;
      var varianceSumX = period * (period * period - 1) / 12;
      var evaluationX = period - 1 - parameters.offset;
      var leastSquaresMovingAverage = [];
      var sumY = 0;
      var sumXY = 0;
      var meanY = 0;
      var slope = 0;
      var intercept = 0;
      var isWindowComplete = true;

      for(var i = 0; i < sourceValues.length; i++) {
        if(i < period - 1) {
          leastSquaresMovingAverage.push(null);
        } else {
          sumY = 0;
          sumXY = 0;
          isWindowComplete = true;

          for(var j = 0; j < period; j++) {
            if(isNullOrUndefined(sourceValues[i - period + 1 + j])) {
              isWindowComplete = false;
              break;
            }

            sumY += sourceValues[i - period + 1 + j];
            sumXY += j * sourceValues[i - period + 1 + j];
          }

          if(isWindowComplete === false) {
            leastSquaresMovingAverage.push(null);
          } else if(period === 1) {
            leastSquaresMovingAverage.push(sumY);
          } else {
            meanY = sumY / period;
            slope = (sumXY - period * meanX * meanY) / varianceSumX;
            intercept = meanY - slope * meanX;
            leastSquaresMovingAverage.push(intercept + slope * evaluationX);
          }
        }
      }

      return { leastSquaresMovingAverage: leastSquaresMovingAverage };
    },
    series: [
      { type: "line", output: "leastSquaresMovingAverage", colorIndex: 0, label: function(parameters) { return "LSMA (" + parameters.period + ")"; } }
    ]
  });
})(window);

/* McGinley Dynamic. Overlay. Works in Chart and StockChart.
 * { type: "mcginley", period: 14, factor: 0.6, source: "close" } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;
  var isFiniteNumber = window.TechnicalIndicators.isFiniteNumber;

  window.TechnicalIndicators.register({
    type: "mcginley",
    name: "McGinley Dynamic",
    placement: "overlay",
    requiresOhlc: false,
    requiresVolume: false,
    defaults: { period: 14, factor: 0.6, source: "close" },
    integerParameters: ["period"],
    validate: function(parameters) {
      if(!isFiniteNumber(parameters.factor) || parameters.factor <= 0) {
        return "factor must be a positive number";
      }

      return null;
    },
    calculate: function(candles, parameters) {
      var sourceValues = calculations.extractValues(candles, parameters.source);
      var mcGinleyDynamic = [];
      var previousValue = null;
      var ratio = 0;
      var denominator = 0;

      for(var i = 0; i < sourceValues.length; i++) {
        if(isNullOrUndefined(sourceValues[i])) {
          mcGinleyDynamic.push(null);
        } else if(isNullOrUndefined(previousValue)) {
          previousValue = sourceValues[i];
          mcGinleyDynamic.push(previousValue);
        } else if(previousValue === 0 || sourceValues[i] <= 0) {
          previousValue = sourceValues[i];
          mcGinleyDynamic.push(previousValue);
        } else {
          ratio = sourceValues[i] / previousValue;
          denominator = parameters.factor * parameters.period * Math.pow(ratio, 4);
          previousValue = (denominator === 0 || !isFiniteNumber(denominator)) ? previousValue : previousValue + (sourceValues[i] - previousValue) / denominator;
          mcGinleyDynamic.push(previousValue);
        }
      }

      return { mcGinleyDynamic: mcGinleyDynamic };
    },
    series: [
      { type: "line", output: "mcGinleyDynamic", colorIndex: 0, label: function(parameters) { return "McGinley (" + parameters.period + ")"; } }
    ]
  });
})(window);

/* Median. Overlay. Works in Chart and StockChart. Needs OHLC data.
 * { type: "median", period: 3, atrPeriod: 14, multiplier: 2 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;
  var isFiniteNumber = window.TechnicalIndicators.isFiniteNumber;

  window.TechnicalIndicators.register({
    type: "median",
    name: "Median",
    placement: "overlay",
    requiresOhlc: true,
    requiresVolume: false,
    defaults: { period: 3, atrPeriod: 14, multiplier: 2 },
    integerParameters: ["period", "atrPeriod"],
    validate: function(parameters) {
      if(!isFiniteNumber(parameters.multiplier) || parameters.multiplier <= 0) {
        return "multiplier must be a positive number";
      }

      return null;
    },
    calculate: function(candles, parameters) {
      var midpoints = [];

      for(var i = 0; i < candles.length; i++) {
        midpoints.push((candles[i].high + candles[i].low) / 2);
      }

      var medianLine = calculations.rollingMedian(midpoints, parameters.period);
      var medianEma = calculations.exponentialSmoothing(medianLine, parameters.period, 2 / (parameters.period + 1));
      var averageTrueRanges = calculations.exponentialSmoothing(calculations.trueRange(candles), parameters.atrPeriod, 1 / parameters.atrPeriod);
      var upperBand = [];
      var lowerBand = [];

      for(var j = 0; j < candles.length; j++) {
        if(isNullOrUndefined(medianLine[j]) || isNullOrUndefined(averageTrueRanges[j])) {
          upperBand.push(null);
          lowerBand.push(null);
        } else {
          upperBand.push(medianLine[j] + parameters.multiplier * averageTrueRanges[j]);
          lowerBand.push(medianLine[j] - parameters.multiplier * averageTrueRanges[j]);
        }
      }

      return { upperBand: upperBand, medianLine: medianLine, medianEma: medianEma, lowerBand: lowerBand };
    },
    series: [
      { type: "rangeArea", outputs: ["upperBand", "lowerBand"], colorIndex: 0, label: function(parameters) { return "Median Bands (" + parameters.period + ", " + parameters.multiplier + ")"; } },
      { type: "line", output: "medianLine", colorIndex: 0, label: function(parameters) { return "Median (" + parameters.period + ")"; } },
      { type: "line", output: "medianEma", colorIndex: 1, label: "Median EMA", seriesOptions: { lineThickness: 1, lineDashType: "dash" } }
    ]
  });
})(window);

/* Momentum. Pane. Works only in StockChart.
 * { type: "momentum", period: 10, source: "close", paneHeight: 120 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;

  window.TechnicalIndicators.register({
    type: "momentum",
    name: "Momentum",
    placement: "pane",
    requiresOhlc: false,
    requiresVolume: false,
    defaults: { period: 10, source: "close" },
    integerParameters: ["period"],
    calculate: function(candles, parameters) {
      var period = parameters.period;
      var sourceValues = calculations.extractValues(candles, parameters.source);
      var momentum = [];

      for(var i = 0; i < sourceValues.length; i++) {
        if(i < period || isNullOrUndefined(sourceValues[i]) || isNullOrUndefined(sourceValues[i - period])) {
          momentum.push(null);
        } else {
          momentum.push(sourceValues[i] - sourceValues[i - period]);
        }
      }

      return { momentum: momentum };
    },
    series: [
      { type: "line", output: "momentum", colorIndex: 0, label: function(parameters) { return "Momentum (" + parameters.period + ")"; } }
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

/* Moving Average Convergence Divergence. Pane. Works only in StockChart.
 * { type: "macd", fast: 12, slow: 26, signal: 9, source: "close", paneHeight: 120 }
 * Histogram colours: positiveColor and negativeColor. */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;

  window.TechnicalIndicators.register({
    type: "macd",
    name: "Moving Average Convergence Divergence",
    placement: "pane",
    requiresOhlc: false,
    requiresVolume: false,
    defaults: { fast: 12, slow: 26, signal: 9, source: "close" },
    integerParameters: ["fast", "slow", "signal"],
    validate: function(parameters) {
      if(parameters.fast >= parameters.slow) {
        return "fast must be smaller than slow";
      }

      return null;
    },
    calculate: function(candles, parameters) {
      var sourceValues = calculations.extractValues(candles, parameters.source);
      var fastAverages = calculations.exponentialSmoothing(sourceValues, parameters.fast, 2 / (parameters.fast + 1));
      var slowAverages = calculations.exponentialSmoothing(sourceValues, parameters.slow, 2 / (parameters.slow + 1));
      var convergenceDivergence = calculations.subtract(fastAverages, slowAverages);
      var signalLine = calculations.exponentialSmoothing(convergenceDivergence, parameters.signal, 2 / (parameters.signal + 1));

      return { convergenceDivergence: convergenceDivergence, signalLine: signalLine, histogram: calculations.subtract(convergenceDivergence, signalLine) };
    },
    series: [
      { type: "column", output: "histogram", colorBySign: true, label: "MACD Histogram" },
      { type: "line", output: "convergenceDivergence", colorIndex: 0, label: function(parameters) { return "MACD (" + parameters.fast + ", " + parameters.slow + ")"; } },
      { type: "line", output: "signalLine", colorIndex: 1, label: function(parameters) { return "Signal (" + parameters.signal + ")"; } }
    ]
  });
})(window);

/* Moving Average Crossover. Overlay. Works in Chart and StockChart.
 * { type: "macross", fastPeriod: 9, slowPeriod: 21, exponential: false, source: "close" } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;

  window.TechnicalIndicators.register({
    type: "macross",
    name: "Moving Average Crossover",
    placement: "overlay",
    requiresOhlc: false,
    requiresVolume: false,
    defaults: { fastPeriod: 9, slowPeriod: 21, exponential: false, source: "close" },
    integerParameters: ["fastPeriod", "slowPeriod"],
    validate: function(parameters) {
      if(parameters.fastPeriod >= parameters.slowPeriod) {
        return "fastPeriod must be smaller than slowPeriod";
      }

      return null;
    },
    calculate: function(candles, parameters) {
      var sourceValues = calculations.extractValues(candles, parameters.source);
      var fastAverage = (parameters.exponential === true)
        ? calculations.exponentialSmoothing(sourceValues, parameters.fastPeriod, 2 / (parameters.fastPeriod + 1))
        : calculations.simpleMovingAverage(sourceValues, parameters.fastPeriod);
      var slowAverage = (parameters.exponential === true)
        ? calculations.exponentialSmoothing(sourceValues, parameters.slowPeriod, 2 / (parameters.slowPeriod + 1))
        : calculations.simpleMovingAverage(sourceValues, parameters.slowPeriod);
      var crossovers = [];
      var crossDirection = [];
      var previousDifference = null;
      var currentDifference = 0;

      for(var i = 0; i < sourceValues.length; i++) {
        if(isNullOrUndefined(fastAverage[i]) || isNullOrUndefined(slowAverage[i])) {
          crossovers.push(null);
          crossDirection.push(null);
        } else {
          currentDifference = fastAverage[i] - slowAverage[i];

          if(!isNullOrUndefined(previousDifference) && previousDifference <= 0 && currentDifference > 0) {
            crossovers.push(slowAverage[i]);
            crossDirection.push(1);
          } else if(!isNullOrUndefined(previousDifference) && previousDifference >= 0 && currentDifference < 0) {
            crossovers.push(slowAverage[i]);
            crossDirection.push(-1);
          } else {
            crossovers.push(null);
            crossDirection.push(null);
          }

          previousDifference = currentDifference;
        }
      }

      return { fastAverage: fastAverage, slowAverage: slowAverage, crossovers: crossovers, crossDirection: crossDirection };
    },
    series: [
      { type: "line", output: "fastAverage", colorIndex: 0, label: function(parameters) { return "Fast MA (" + parameters.fastPeriod + ")"; } },
      { type: "line", output: "slowAverage", colorIndex: 1, label: function(parameters) { return "Slow MA (" + parameters.slowPeriod + ")"; } },
      { type: "scatter", output: "crossovers", colorOutput: "crossDirection", colorIndex: 2, label: "Crossovers", seriesOptions: { markerSize: 7 } }
    ]
  });
})(window);

/* On-Balance Volume. Pane. Works only in StockChart. Needs volume.
 * { type: "obv", volumeChartIndex: 1, volumeSeriesIndex: 0, paneHeight: 120 }
 * Volume comes from a volume property on each data point, or from volumeSeriesIndex (plus volumeChartIndex in a StockChart). */
(function(window) {
  "use strict";

  window.TechnicalIndicators.register({
    type: "obv",
    name: "On-Balance Volume",
    placement: "pane",
    requiresOhlc: false,
    requiresVolume: true,
    defaults: { source: "close" },
    calculate: function(candles) {
      var onBalanceVolume = [];
      var runningTotal = 0;

      for(var i = 0; i < candles.length; i++) {
        if(i > 0) {
          if(candles[i].close > candles[i - 1].close) {
            runningTotal += candles[i].volume;
          } else if(candles[i].close < candles[i - 1].close) {
            runningTotal -= candles[i].volume;
          }
        }

        onBalanceVolume.push(runningTotal);
      }

      return { onBalanceVolume: onBalanceVolume };
    },
    series: [
      { type: "line", output: "onBalanceVolume", colorIndex: 0, label: "OBV" }
    ]
  });
})(window);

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

/* Rate of Change. Pane. Works only in StockChart.
 * { type: "roc", period: 9, source: "close", paneHeight: 120 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;

  window.TechnicalIndicators.register({
    type: "roc",
    name: "Rate of Change",
    placement: "pane",
    requiresOhlc: false,
    requiresVolume: false,
    defaults: { period: 9, source: "close" },
    integerParameters: ["period"],
    calculate: function(candles, parameters) {
      var period = parameters.period;
      var sourceValues = calculations.extractValues(candles, parameters.source);
      var rateOfChange = [];

      for(var i = 0; i < sourceValues.length; i++) {
        if(i < period || isNullOrUndefined(sourceValues[i]) || isNullOrUndefined(sourceValues[i - period])) {
          rateOfChange.push(null);
        } else if(sourceValues[i - period] === 0) {
          rateOfChange.push(0);
        } else {
          rateOfChange.push(((sourceValues[i] - sourceValues[i - period]) / sourceValues[i - period]) * 100);
        }
      }

      return { rateOfChange: rateOfChange };
    },
    series: [
      { type: "line", output: "rateOfChange", colorIndex: 0, label: function(parameters) { return "ROC (" + parameters.period + ")"; } }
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

/* Relative Strength Index (Wilder). Pane. Works only in StockChart.
 * { type: "rsi", period: 14, overbought: 70, oversold: 30, source: "close", paneHeight: 120 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;

  window.TechnicalIndicators.register({
    type: "rsi",
    name: "Relative Strength Index",
    placement: "pane",
    requiresOhlc: false,
    requiresVolume: false,
    defaults: { period: 14, overbought: 70, oversold: 30, source: "close" },
    integerParameters: ["period"],
    calculate: function(candles, parameters) {
      return {
        relativeStrengthIndex: calculations.relativeStrengthIndex(calculations.extractValues(candles, parameters.source), parameters.period)
      };
    },
    series: [
      { type: "line", output: "relativeStrengthIndex", colorIndex: 0, label: function(parameters) { return "RSI (" + parameters.period + ")"; } }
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

/* Simple Moving Average. Overlay. Works in Chart and StockChart.
 * { type: "sma", period: 20, source: "close" } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;

  window.TechnicalIndicators.register({
    type: "sma",
    name: "Simple Moving Average",
    placement: "overlay",
    requiresOhlc: false,
    requiresVolume: false,
    defaults: { period: 20, source: "close" },
    integerParameters: ["period"],
    calculate: function(candles, parameters) {
      var sourceValues = calculations.extractValues(candles, parameters.source);

      return { average: calculations.simpleMovingAverage(sourceValues, parameters.period) };
    },
    series: [
      { type: "line", output: "average", colorIndex: 0, label: function(parameters) { return "SMA (" + parameters.period + ")"; } }
    ]
  });
})(window);

/* Smoothed Moving Average. Overlay. Works in Chart and StockChart.
 * { type: "smma", period: 14, source: "close" } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;

  window.TechnicalIndicators.register({
    type: "smma",
    name: "Smoothed Moving Average",
    placement: "overlay",
    requiresOhlc: false,
    requiresVolume: false,
    defaults: { period: 14, source: "close" },
    integerParameters: ["period"],
    calculate: function(candles, parameters) {
      return { smoothedMovingAverage: calculations.exponentialSmoothing(calculations.extractValues(candles, parameters.source), parameters.period, 1 / parameters.period) };
    },
    series: [
      { type: "line", output: "smoothedMovingAverage", colorIndex: 0, label: function(parameters) { return "SMMA (" + parameters.period + ")"; } }
    ]
  });
})(window);

/* Stochastic Oscillator. Pane. Works only in StockChart. Needs OHLC data.
 * { type: "stochastic", period: 14, smoothing: 3, signalPeriod: 3, overbought: 80, oversold: 20, paneHeight: 120 }
 * smoothing: 1 gives the fast stochastic; 3 gives the common slow stochastic. */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;

  window.TechnicalIndicators.register({
    type: "stochastic",
    name: "Stochastic Oscillator",
    placement: "pane",
    requiresOhlc: true,
    requiresVolume: false,
    defaults: { period: 14, smoothing: 3, signalPeriod: 3, overbought: 80, oversold: 20 },
    integerParameters: ["period", "smoothing", "signalPeriod"],
    calculate: function(candles, parameters) {
      var highestHighs = calculations.rollingExtreme(calculations.extractValues(candles, "high"), parameters.period, true);
      var lowestLows = calculations.rollingExtreme(calculations.extractValues(candles, "low"), parameters.period, false);
      var rawValues = [];
      var priceRange = 0;

      for(var i = 0; i < candles.length; i++) {
        if(isNullOrUndefined(highestHighs[i]) || isNullOrUndefined(lowestLows[i])) {
          rawValues.push(null);
        } else {
          priceRange = highestHighs[i] - lowestLows[i];
          rawValues.push(priceRange === 0 ? 50 : (candles[i].close - lowestLows[i]) / priceRange * 100);
        }
      }

      var stochasticLine = (parameters.smoothing === 1) ? rawValues : calculations.simpleMovingAverage(rawValues, parameters.smoothing);

      return { stochasticLine: stochasticLine, signalLine: calculations.simpleMovingAverage(stochasticLine, parameters.signalPeriod) };
    },
    series: [
      { type: "line", output: "stochasticLine", colorIndex: 0, label: function(parameters) { return "Stochastic (" + parameters.period + ", " + parameters.smoothing + ", " + parameters.signalPeriod + ")"; } },
      { type: "line", output: "signalLine", colorIndex: 1, label: "Signal" }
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

/* Supertrend. Overlay. Works in Chart and StockChart. Needs OHLC data.
 * { type: "supertrend", period: 10, multiplier: 3 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;
  var isFiniteNumber = window.TechnicalIndicators.isFiniteNumber;

  window.TechnicalIndicators.register({
    type: "supertrend",
    name: "Supertrend",
    placement: "overlay",
    requiresOhlc: true,
    requiresVolume: false,
    defaults: { period: 10, multiplier: 3 },
    integerParameters: ["period"],
    validate: function(parameters) {
      if(!isFiniteNumber(parameters.multiplier) || parameters.multiplier <= 0) {
        return "multiplier must be a positive number";
      }

      return null;
    },
    calculate: function(candles, parameters) {
      var period = parameters.period;
      var multiplier = parameters.multiplier;
      var averageTrueRanges = calculations.exponentialSmoothing(calculations.trueRange(candles), period, 1 / period);
      var uptrend = [];
      var downtrend = [];
      var midpoint = 0;
      var basicUpperBand = 0;
      var basicLowerBand = 0;
      var finalUpperBand = null;
      var finalLowerBand = null;
      var previousFinalUpper = null;
      var previousFinalLower = null;
      var trendDirection = 1;

      for(var i = 0; i < candles.length; i++) {
        if(isNullOrUndefined(averageTrueRanges[i])) {
          uptrend.push(null);
          downtrend.push(null);
        } else {
          midpoint = (candles[i].high + candles[i].low) / 2;
          basicUpperBand = midpoint + multiplier * averageTrueRanges[i];
          basicLowerBand = midpoint - multiplier * averageTrueRanges[i];

          if(isNullOrUndefined(previousFinalUpper) || isNullOrUndefined(previousFinalLower)) {
            finalUpperBand = basicUpperBand;
            finalLowerBand = basicLowerBand;
            trendDirection = (candles[i].close >= midpoint) ? 1 : -1;
          } else {
            finalUpperBand = (basicUpperBand < previousFinalUpper || candles[i - 1].close > previousFinalUpper) ? basicUpperBand : previousFinalUpper;
            finalLowerBand = (basicLowerBand > previousFinalLower || candles[i - 1].close < previousFinalLower) ? basicLowerBand : previousFinalLower;

            if(trendDirection === 1 && candles[i].close < finalLowerBand) {
              trendDirection = -1;
            } else if(trendDirection === -1 && candles[i].close > finalUpperBand) {
              trendDirection = 1;
            }
          }

          previousFinalUpper = finalUpperBand;
          previousFinalLower = finalLowerBand;

          if(trendDirection === 1) {
            uptrend.push(finalLowerBand);
            downtrend.push(null);
          } else {
            uptrend.push(null);
            downtrend.push(finalUpperBand);
          }
        }
      }

      return { uptrend: uptrend, downtrend: downtrend };
    },
    series: [
      { type: "line", output: "uptrend", breakOnNull: true, trendColor: "positive", label: function(parameters) { return "Supertrend Up (" + parameters.period + ", " + parameters.multiplier + ")"; }, seriesOptions: { connectNullData: false } },
      { type: "line", output: "downtrend", breakOnNull: true, trendColor: "negative", label: function(parameters) { return "Supertrend Down (" + parameters.period + ", " + parameters.multiplier + ")"; }, seriesOptions: { connectNullData: false } }
    ]
  });
})(window);

/* Triple Exponential Moving Average. Overlay. Works in Chart and StockChart.
 * { type: "tema", period: 20, source: "close" } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;

  window.TechnicalIndicators.register({
    type: "tema",
    name: "Triple Exponential Moving Average",
    placement: "overlay",
    requiresOhlc: false,
    requiresVolume: false,
    defaults: { period: 20, source: "close" },
    integerParameters: ["period"],
    calculate: function(candles, parameters) {
      var smoothingFactor = 2 / (parameters.period + 1);
      var firstEma = calculations.exponentialSmoothing(calculations.extractValues(candles, parameters.source), parameters.period, smoothingFactor);
      var secondEma = calculations.exponentialSmoothing(firstEma, parameters.period, smoothingFactor);
      var thirdEma = calculations.exponentialSmoothing(secondEma, parameters.period, smoothingFactor);
      var tripleExponentialMovingAverage = [];

      for(var i = 0; i < firstEma.length; i++) {
        if(isNullOrUndefined(firstEma[i]) || isNullOrUndefined(secondEma[i]) || isNullOrUndefined(thirdEma[i])) {
          tripleExponentialMovingAverage.push(null);
        } else {
          tripleExponentialMovingAverage.push(3 * firstEma[i] - 3 * secondEma[i] + thirdEma[i]);
        }
      }

      return { tripleExponentialMovingAverage: tripleExponentialMovingAverage };
    },
    series: [
      { type: "line", output: "tripleExponentialMovingAverage", colorIndex: 0, label: function(parameters) { return "TEMA (" + parameters.period + ")"; } }
    ]
  });
})(window);

/* TRIX. Pane. Works only in StockChart.
 * { type: "trix", period: 18, source: "close", paneHeight: 120 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;

  window.TechnicalIndicators.register({
    type: "trix",
    name: "TRIX",
    placement: "pane",
    requiresOhlc: false,
    requiresVolume: false,
    defaults: { period: 18, source: "close" },
    integerParameters: ["period"],
    calculate: function(candles, parameters) {
      var smoothingFactor = 2 / (parameters.period + 1);
      var firstEma = calculations.exponentialSmoothing(calculations.extractValues(candles, parameters.source), parameters.period, smoothingFactor);
      var secondEma = calculations.exponentialSmoothing(firstEma, parameters.period, smoothingFactor);
      var thirdEma = calculations.exponentialSmoothing(secondEma, parameters.period, smoothingFactor);
      var trix = [];

      if(candles.length > 0) {
        trix.push(null);
      }

      for(var i = 1; i < thirdEma.length; i++) {
        if(isNullOrUndefined(thirdEma[i]) || isNullOrUndefined(thirdEma[i - 1])) {
          trix.push(null);
        } else if(thirdEma[i - 1] === 0) {
          trix.push(0);
        } else {
          trix.push(((thirdEma[i] - thirdEma[i - 1]) / thirdEma[i - 1]) * 100);
        }
      }

      return { trix: trix };
    },
    series: [
      { type: "line", output: "trix", colorIndex: 0, label: function(parameters) { return "TRIX (" + parameters.period + ")"; } }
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

/* True Strength Index. Pane. Works only in StockChart.
 * { type: "tsi", longPeriod: 25, shortPeriod: 13, signalPeriod: 13, source: "close", paneHeight: 120 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;

  window.TechnicalIndicators.register({
    type: "tsi",
    name: "True Strength Index",
    placement: "pane",
    requiresOhlc: false,
    requiresVolume: false,
    defaults: { longPeriod: 25, shortPeriod: 13, signalPeriod: 13, source: "close" },
    integerParameters: ["longPeriod", "shortPeriod", "signalPeriod"],
    calculate: function(candles, parameters) {
      var sourceValues = calculations.extractValues(candles, parameters.source);
      var momentum = [];
      var absoluteMomentum = [];
      var difference = 0;

      if(sourceValues.length > 0) {
        momentum.push(null);
        absoluteMomentum.push(null);
      }

      for(var i = 1; i < sourceValues.length; i++) {
        if(isNullOrUndefined(sourceValues[i]) || isNullOrUndefined(sourceValues[i - 1])) {
          momentum.push(null);
          absoluteMomentum.push(null);
        } else {
          difference = sourceValues[i] - sourceValues[i - 1];
          momentum.push(difference);
          absoluteMomentum.push(Math.abs(difference));
        }
      }

      var longFactor = 2 / (parameters.longPeriod + 1);
      var shortFactor = 2 / (parameters.shortPeriod + 1);
      var doubleSmoothedMomentum = calculations.exponentialSmoothing(calculations.exponentialSmoothing(momentum, parameters.longPeriod, longFactor), parameters.shortPeriod, shortFactor);
      var doubleSmoothedAbs = calculations.exponentialSmoothing(calculations.exponentialSmoothing(absoluteMomentum, parameters.longPeriod, longFactor), parameters.shortPeriod, shortFactor);
      var trueStrengthIndex = [];

      for(var j = 0; j < sourceValues.length; j++) {
        if(isNullOrUndefined(doubleSmoothedMomentum[j]) || isNullOrUndefined(doubleSmoothedAbs[j])) {
          trueStrengthIndex.push(null);
        } else {
          trueStrengthIndex.push(doubleSmoothedAbs[j] === 0 ? 0 : (doubleSmoothedMomentum[j] / doubleSmoothedAbs[j]) * 100);
        }
      }

      return {
        trueStrengthIndex: trueStrengthIndex,
        signalLine: calculations.exponentialSmoothing(trueStrengthIndex, parameters.signalPeriod, 2 / (parameters.signalPeriod + 1))
      };
    },
    series: [
      { type: "line", output: "trueStrengthIndex", colorIndex: 0, label: function(parameters) { return "TSI (" + parameters.longPeriod + ", " + parameters.shortPeriod + ")"; } },
      { type: "line", output: "signalLine", colorIndex: 1, label: function(parameters) { return "Signal (" + parameters.signalPeriod + ")"; } }
    ],
    paneOptions: function() {
      return {
        axisY: {
          minimum: -100,
          maximum: 100,
          stripLines: [
            { value: 0, color: "#9E9E9E", thickness: 1, lineDashType: "dash" }
          ]
        }
      };
    }
  });
})(window);

/* Ultimate Oscillator. Pane. Works only in StockChart. Needs OHLC data.
 * { type: "uo", fastPeriod: 7, mediumPeriod: 14, slowPeriod: 28, overbought: 70, oversold: 30, paneHeight: 120 } */
(function(window) {
  "use strict";

  function windowRatio(buyingPressures, trueRanges, endIndex, period) {
    var buyingSum = 0;
    var rangeSum = 0;

    for(var i = endIndex - period + 1; i <= endIndex; i++) {
      buyingSum += buyingPressures[i];
      rangeSum += trueRanges[i];
    }

    return (rangeSum === 0) ? 0 : buyingSum / rangeSum;
  }

  window.TechnicalIndicators.register({
    type: "uo",
    name: "Ultimate Oscillator",
    placement: "pane",
    requiresOhlc: true,
    requiresVolume: false,
    defaults: { fastPeriod: 7, mediumPeriod: 14, slowPeriod: 28, overbought: 70, oversold: 30 },
    integerParameters: ["fastPeriod", "mediumPeriod", "slowPeriod"],
    validate: function(parameters) {
      if(parameters.fastPeriod >= parameters.mediumPeriod || parameters.mediumPeriod >= parameters.slowPeriod) {
        return "periods must satisfy fastPeriod < mediumPeriod < slowPeriod";
      }

      return null;
    },
    calculate: function(candles, parameters) {
      var buyingPressures = [];
      var trueRanges = [];
      var ultimateOscillator = [];
      var trueLow = 0;
      var trueHigh = 0;
      var averageFast = 0;
      var averageMedium = 0;
      var averageSlow = 0;

      if(candles.length > 0) {
        buyingPressures.push(null);
        trueRanges.push(null);
        ultimateOscillator.push(null);
      }

      for(var i = 1; i < candles.length; i++) {
        trueLow = Math.min(candles[i].low, candles[i - 1].close);
        trueHigh = Math.max(candles[i].high, candles[i - 1].close);
        buyingPressures.push(candles[i].close - trueLow);
        trueRanges.push(trueHigh - trueLow);

        if(i < parameters.slowPeriod) {
          ultimateOscillator.push(null);
        } else {
          averageFast = windowRatio(buyingPressures, trueRanges, i, parameters.fastPeriod);
          averageMedium = windowRatio(buyingPressures, trueRanges, i, parameters.mediumPeriod);
          averageSlow = windowRatio(buyingPressures, trueRanges, i, parameters.slowPeriod);
          ultimateOscillator.push(100 * (4 * averageFast + 2 * averageMedium + averageSlow) / 7);
        }
      }

      return { ultimateOscillator: ultimateOscillator };
    },
    series: [
      { type: "line", output: "ultimateOscillator", colorIndex: 0, label: function(parameters) { return "UO (" + parameters.fastPeriod + ", " + parameters.mediumPeriod + ", " + parameters.slowPeriod + ")"; } }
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

/* Volatility Stop. Overlay. Works in Chart and StockChart. Needs OHLC data.
 * { type: "vstop", period: 20, multiplier: 2, source: "close" } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;
  var isFiniteNumber = window.TechnicalIndicators.isFiniteNumber;

  window.TechnicalIndicators.register({
    type: "vstop",
    name: "Volatility Stop",
    placement: "overlay",
    requiresOhlc: true,
    requiresVolume: false,
    defaults: { period: 20, multiplier: 2, source: "close" },
    integerParameters: ["period"],
    validate: function(parameters) {
      if(!isFiniteNumber(parameters.multiplier) || parameters.multiplier <= 0) {
        return "multiplier must be a positive number";
      }

      return null;
    },
    calculate: function(candles, parameters) {
      var sourceValues = calculations.extractValues(candles, parameters.source);
      var averageTrueRanges = calculations.exponentialSmoothing(calculations.trueRange(candles), parameters.period, 1 / parameters.period);
      var uptrend = [];
      var downtrend = [];
      var isUptrend = true;
      var extremePrice = null;
      var stopValue = null;
      var atrStep = 0;

      for(var i = 0; i < candles.length; i++) {
        if(isNullOrUndefined(averageTrueRanges[i]) || isNullOrUndefined(sourceValues[i])) {
          uptrend.push(null);
          downtrend.push(null);
        } else {
          atrStep = parameters.multiplier * averageTrueRanges[i];

          if(isNullOrUndefined(stopValue)) {
            extremePrice = sourceValues[i];
            stopValue = extremePrice - atrStep;
            isUptrend = true;
          } else if(isUptrend === true) {
            if(sourceValues[i] > extremePrice) {
              extremePrice = sourceValues[i];
            }

            stopValue = Math.max(stopValue, extremePrice - atrStep);

            if(sourceValues[i] < stopValue) {
              isUptrend = false;
              extremePrice = sourceValues[i];
              stopValue = extremePrice + atrStep;
            }
          } else {
            if(sourceValues[i] < extremePrice) {
              extremePrice = sourceValues[i];
            }

            stopValue = Math.min(stopValue, extremePrice + atrStep);

            if(sourceValues[i] > stopValue) {
              isUptrend = true;
              extremePrice = sourceValues[i];
              stopValue = extremePrice - atrStep;
            }
          }

          if(isUptrend === true) {
            uptrend.push(stopValue);
            downtrend.push(null);
          } else {
            uptrend.push(null);
            downtrend.push(stopValue);
          }
        }
      }

      return { uptrend: uptrend, downtrend: downtrend };
    },
    series: [
      { type: "line", output: "uptrend", breakOnNull: true, trendColor: "positive", label: function(parameters) { return "VStop Up (" + parameters.period + ", " + parameters.multiplier + ")"; }, seriesOptions: { connectNullData: false } },
      { type: "line", output: "downtrend", breakOnNull: true, trendColor: "negative", label: function(parameters) { return "VStop Down (" + parameters.period + ", " + parameters.multiplier + ")"; }, seriesOptions: { connectNullData: false } }
    ]
  });
})(window);

/* Volume Weighted Average Price. Overlay. Works in Chart and StockChart. Needs OHLC data and volume.
 * { type: "vwap", reset: "day" }   reset: "day" restarts every day (intraday bars), "none" runs over the whole series.
 * Volume comes from a volume property on each data point, or from volumeSeriesIndex (plus volumeChartIndex in a StockChart). */
(function(window) {
  "use strict";

  function createSessionKey(xValue) {
    var date = new Date(xValue);

    return date.getFullYear() + "-" + date.getMonth() + "-" + date.getDate();
  }

  window.TechnicalIndicators.register({
    type: "vwap",
    name: "Volume Weighted Average Price",
    placement: "overlay",
    requiresOhlc: true,
    requiresVolume: true,
    defaults: { reset: "day" },
    calculate: function(candles, parameters) {
      var weightedAveragePrices = [];
      var cumulativeTypicalPriceVolume = 0;
      var cumulativeVolume = 0;
      var previousSessionKey = null;
      var sessionKey = "";
      var typicalPrice = 0;

      for(var i = 0; i < candles.length; i++) {
        sessionKey = (parameters.reset === "day") ? createSessionKey(candles[i].x) : "all";

        if(sessionKey !== previousSessionKey) {
          cumulativeTypicalPriceVolume = 0;
          cumulativeVolume = 0;
          previousSessionKey = sessionKey;
        }

        typicalPrice = (candles[i].high + candles[i].low + candles[i].close) / 3;
        cumulativeTypicalPriceVolume += typicalPrice * candles[i].volume;
        cumulativeVolume += candles[i].volume;
        weightedAveragePrices.push((cumulativeVolume === 0) ? null : cumulativeTypicalPriceVolume / cumulativeVolume);
      }

      return { weightedAveragePrice: weightedAveragePrices };
    },
    series: [
      { type: "line", output: "weightedAveragePrice", colorIndex: 0, label: "VWAP" }
    ]
  });
})(window);

/* Volume-Weighted Moving Average. Overlay. Works in Chart and StockChart. Needs volume.
 * { type: "vwma", period: 20, source: "close" } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;

  window.TechnicalIndicators.register({
    type: "vwma",
    name: "Volume-Weighted Moving Average",
    placement: "overlay",
    requiresOhlc: false,
    requiresVolume: true,
    defaults: { period: 20, source: "close" },
    integerParameters: ["period"],
    calculate: function(candles, parameters) {
      var period = parameters.period;
      var sourceValues = calculations.extractValues(candles, parameters.source);
      var simpleAverages = calculations.simpleMovingAverage(sourceValues, period);
      var weightedValues = [];
      var volumeWeightedMovingAverage = [];
      var priceVolumeSum = 0;
      var volumeSum = 0;

      for(var i = 0; i < candles.length; i++) {
        weightedValues.push(sourceValues[i] * candles[i].volume);
        priceVolumeSum += weightedValues[i];
        volumeSum += candles[i].volume;

        if(i >= period) {
          priceVolumeSum -= weightedValues[i - period];
          volumeSum -= candles[i - period].volume;
        }

        if(i < period - 1) {
          volumeWeightedMovingAverage.push(null);
        } else {
          volumeWeightedMovingAverage.push(volumeSum === 0 ? simpleAverages[i] : priceVolumeSum / volumeSum);
        }
      }

      return { volumeWeightedMovingAverage: volumeWeightedMovingAverage };
    },
    series: [
      { type: "line", output: "volumeWeightedMovingAverage", colorIndex: 0, label: function(parameters) { return "VWMA (" + parameters.period + ")"; } }
    ]
  });
})(window);

/* Vortex Indicator. Pane. Works only in StockChart. Needs OHLC data.
 * { type: "vortex", period: 14, paneHeight: 120 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;

  window.TechnicalIndicators.register({
    type: "vortex",
    name: "Vortex Indicator",
    placement: "pane",
    requiresOhlc: true,
    requiresVolume: false,
    defaults: { period: 14 },
    integerParameters: ["period"],
    calculate: function(candles, parameters) {
      var period = parameters.period;
      var trueRanges = calculations.trueRange(candles);
      var positiveMovements = [];
      var negativeMovements = [];
      var plusVortex = [];
      var minusVortex = [];
      var positiveSum = 0;
      var negativeSum = 0;
      var rangeSum = 0;

      if(candles.length > 0) {
        positiveMovements.push(0);
        negativeMovements.push(0);
        plusVortex.push(null);
        minusVortex.push(null);
      }

      for(var i = 1; i < candles.length; i++) {
        positiveMovements.push(Math.abs(candles[i].high - candles[i - 1].low));
        negativeMovements.push(Math.abs(candles[i].low - candles[i - 1].high));
        positiveSum += positiveMovements[i];
        negativeSum += negativeMovements[i];
        rangeSum += trueRanges[i];

        if(i > period) {
          positiveSum -= positiveMovements[i - period];
          negativeSum -= negativeMovements[i - period];
          rangeSum -= trueRanges[i - period];
        }

        if(i < period) {
          plusVortex.push(null);
          minusVortex.push(null);
        } else {
          plusVortex.push(rangeSum === 0 ? 0 : positiveSum / rangeSum);
          minusVortex.push(rangeSum === 0 ? 0 : negativeSum / rangeSum);
        }
      }

      return { plusVortex: plusVortex, minusVortex: minusVortex };
    },
    series: [
      { type: "line", output: "plusVortex", trendColor: "positive", label: function(parameters) { return "VI+ (" + parameters.period + ")"; } },
      { type: "line", output: "minusVortex", trendColor: "negative", label: function(parameters) { return "VI- (" + parameters.period + ")"; } }
    ],
    paneOptions: function() {
      return {
        axisY: {
          stripLines: [
            { value: 1, color: "#9E9E9E", thickness: 1, lineDashType: "dash" }
          ]
        }
      };
    }
  });
})(window);

/* Weighted Moving Average. Overlay. Works in Chart and StockChart.
 * { type: "wma", period: 20, source: "close" } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;

  window.TechnicalIndicators.register({
    type: "wma",
    name: "Weighted Moving Average",
    placement: "overlay",
    requiresOhlc: false,
    requiresVolume: false,
    defaults: { period: 20, source: "close" },
    integerParameters: ["period"],
    calculate: function(candles, parameters) {
      return { weightedMovingAverage: calculations.weightedMovingAverage(calculations.extractValues(candles, parameters.source), parameters.period) };
    },
    series: [
      { type: "line", output: "weightedMovingAverage", colorIndex: 0, label: function(parameters) { return "WMA (" + parameters.period + ")"; } }
    ]
  });
})(window);

/* Williams Alligator. Overlay. Works in Chart and StockChart. Needs OHLC data.
 * { type: "alligator", jawPeriod: 13, jawOffset: 8, teethPeriod: 8, teethOffset: 5, lipsPeriod: 5, lipsOffset: 3 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;

  function jawShift(parameters) { return parameters.jawOffset; }
  function teethShift(parameters) { return parameters.teethOffset; }
  function lipsShift(parameters) { return parameters.lipsOffset; }

  window.TechnicalIndicators.register({
    type: "alligator",
    name: "Williams Alligator",
    placement: "overlay",
    requiresOhlc: true,
    requiresVolume: false,
    defaults: { jawPeriod: 13, jawOffset: 8, teethPeriod: 8, teethOffset: 5, lipsPeriod: 5, lipsOffset: 3 },
    integerParameters: ["jawPeriod", "jawOffset", "teethPeriod", "teethOffset", "lipsPeriod", "lipsOffset"],
    calculate: function(candles, parameters) {
      var midpoints = [];

      for(var i = 0; i < candles.length; i++) {
        midpoints.push((candles[i].high + candles[i].low) / 2);
      }

      return {
        jaw: calculations.exponentialSmoothing(midpoints, parameters.jawPeriod, 1 / parameters.jawPeriod),
        teeth: calculations.exponentialSmoothing(midpoints, parameters.teethPeriod, 1 / parameters.teethPeriod),
        lips: calculations.exponentialSmoothing(midpoints, parameters.lipsPeriod, 1 / parameters.lipsPeriod)
      };
    },
    series: [
      { type: "line", output: "jaw", offset: jawShift, colorIndex: 0, label: function(parameters) { return "Jaw (" + parameters.jawPeriod + ", " + parameters.jawOffset + ")"; } },
      { type: "line", output: "teeth", offset: teethShift, colorIndex: 4, label: function(parameters) { return "Teeth (" + parameters.teethPeriod + ", " + parameters.teethOffset + ")"; } },
      { type: "line", output: "lips", offset: lipsShift, colorIndex: 3, label: function(parameters) { return "Lips (" + parameters.lipsPeriod + ", " + parameters.lipsOffset + ")"; } }
    ]
  });
})(window);

/* Williams %R. Pane. Works only in StockChart. Needs OHLC data.
 * { type: "williamsr", period: 14, overbought: -20, oversold: -80, paneHeight: 120 } */
(function(window) {
  "use strict";

  var calculations = window.TechnicalIndicators.calculations;
  var isNullOrUndefined = window.TechnicalIndicators.isNullOrUndefined;

  window.TechnicalIndicators.register({
    type: "williamsr",
    name: "Williams %R",
    placement: "pane",
    requiresOhlc: true,
    requiresVolume: false,
    defaults: { period: 14, overbought: -20, oversold: -80 },
    integerParameters: ["period"],
    calculate: function(candles, parameters) {
      var highestHighs = calculations.rollingExtreme(calculations.extractValues(candles, "high"), parameters.period, true);
      var lowestLows = calculations.rollingExtreme(calculations.extractValues(candles, "low"), parameters.period, false);
      var williamsPercentRange = [];
      var priceRange = 0;

      for(var i = 0; i < candles.length; i++) {
        if(isNullOrUndefined(highestHighs[i]) || isNullOrUndefined(lowestLows[i])) {
          williamsPercentRange.push(null);
        } else {
          priceRange = highestHighs[i] - lowestLows[i];
          williamsPercentRange.push(priceRange === 0 ? -50 : ((highestHighs[i] - candles[i].close) / priceRange) * -100);
        }
      }

      return { williamsPercentRange: williamsPercentRange };
    },
    series: [
      { type: "line", output: "williamsPercentRange", colorIndex: 0, label: function(parameters) { return "Williams %R (" + parameters.period + ")"; } }
    ],
    paneOptions: function(parameters) {
      return {
        axisY: {
          minimum: -100,
          maximum: 0,
          stripLines: [
            { value: parameters.overbought, color: "#9E9E9E", thickness: 1, lineDashType: "dash" },
            { value: parameters.oversold, color: "#9E9E9E", thickness: 1, lineDashType: "dash" }
          ]
        }
      };
    }
  });
})(window);
