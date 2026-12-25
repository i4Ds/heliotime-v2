import { smoothFluxSections } from '@/api/flux/data';
import { useStableDebouncedFlux } from '@/api/flux/useFlux';
import { selectSunspots, useSunspots } from '@/api/sunspots';
import { curveMonotoneX } from '@visx/curve';
import { scaleLinear, scaleLog, scaleSqrt, scaleUtc } from '@visx/scale';
import { LinePath } from '@visx/shape';
import { useCallback, useMemo } from 'react';
import { THEME } from '@/app/theme';
import { PositionSizeProps } from '@/components/svg/base';
import { BrushView, MemoBrush } from '@/components/svg/Brush';
import React from 'react';
import { resRound } from '@/utils/math';
import {
  calcTimeTicks,
  formatDateTick,
  MAX_WATT_EXTENT,
  MemoAxisTop,
  MemoGridColumns,
  MemoLine,
  wattExtent,
} from './utils';
import FluxLine from './FluxLine';
import { usePlayerState, usePlayerRenderState } from '../state/state';
import { MIN_VIEW_SIZE_MS, usePlayerSettings } from '../state/settings';

const AXIS_LABEL_PROPS = {
  ...THEME.textSize.xs,
  ...THEME.font.style,
  fill: THEME.colors.text.DEFAULT,
  filter: 'url(#label-backdrop)',
};
const CHART_Y_PADDING = 6;
const BACKDROP_PADDING = 0.15;
const BACKDROP_BLUR_RADIUS = 0.2;

const backdropFilterOffset = -BACKDROP_PADDING - BACKDROP_BLUR_RADIUS;
const backdropFilterSize = 1 + 2 * BACKDROP_PADDING + 2 * BACKDROP_BLUR_RADIUS;
const backdropFloodOffset = -BACKDROP_PADDING;
const backdropFloodSize = 1 + 2 * BACKDROP_PADDING;

function LabelBackdropFilter() {
  return (
    <defs>
      <filter
        id="label-backdrop"
        x={backdropFilterOffset}
        y={backdropFilterOffset}
        width={backdropFilterSize}
        height={backdropFilterSize}
        primitiveUnits="objectBoundingBox"
      >
        <feFlood
          x={backdropFloodOffset}
          y={backdropFloodOffset}
          width={backdropFloodSize}
          height={backdropFloodSize}
          floodColor={THEME.colors.bg.DEFAULT}
          floodOpacity={0.5}
        />
        <feGaussianBlur
          x={backdropFilterOffset}
          y={backdropFilterOffset}
          width={backdropFilterSize}
          height={backdropFilterSize}
          stdDeviation={BACKDROP_BLUR_RADIUS}
          result="backdrop"
        />
        <feMerge>
          <feMergeNode in="backdrop" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
    </defs>
  );
}

const MemoLabelBackdropFilter = React.memo(LabelBackdropFilter);

export default function BrushChart({ width, height, top, left }: PositionSizeProps) {
  const [settings] = usePlayerSettings();
  const state = usePlayerState();
  const { range, view, timestamp } = usePlayerRenderState();
  const showMaxCurve = settings.showMaxCurve;
  const maxData = useStableDebouncedFlux(range[0], range[1], width, 'max', showMaxCurve);
  const minFetched = useStableDebouncedFlux(
    range[0],
    range[1],
    width,
    'min',
    settings.backgroundCurve
  );
  const background = useMemo(
    () => (settings.backgroundCurve ? smoothFluxSections(minFetched) : []),
    [minFetched, settings.backgroundCurve]
  );
  const compareBackgroundWithSunspots =
    settings.showSunspots && settings.backgroundCurve && !showMaxCurve;
  const scaleSeries = useMemo(() => {
    if (showMaxCurve && settings.backgroundCurve) return [...maxData.flat(), ...background.flat()];
    if (settings.backgroundCurve) return background.flat();
    if (showMaxCurve) return maxData.flat();
    return [];
  }, [background, maxData, settings.backgroundCurve, showMaxCurve]);
  const sunspots = useSunspots(settings.showSunspots);
  const monthlySunspots = useMemo(
    () => selectSunspots(sunspots?.monthly, range[0], range[1]),
    [range, sunspots]
  );
  const smoothedSunspots = useMemo(
    () => selectSunspots(sunspots?.smoothed, range[0], range[1]),
    [range, sunspots]
  );
  const overviewYRange = useMemo(
    () => [height - 2 * CHART_Y_PADDING, CHART_Y_PADDING] as [number, number],
    [height]
  );
  const sunspotScale = useMemo(() => {
    const values = [...monthlySunspots, ...smoothedSunspots].map(([, value]) => value);
    const min = values.length === 0 ? 0 : Math.min(...values);
    const max = values.length === 0 ? 1 : Math.max(...values);
    return scaleLinear({
      range: overviewYRange,
      domain: min === max ? [min, min + 1] : [min, max],
      clamp: true,
    });
  }, [monthlySunspots, overviewYRange, smoothedSunspots]);

  const timeScale = useMemo(
    () =>
      scaleUtc({
        range: [0, width],
        domain: Array.from(range),
      }),
    [range, width]
  );
  const wattScale = useMemo(() => {
    // When the sunspot curves are overlaid, place the flux on the same vertical
    // band so the three shapes can be compared. The units remain different.
    if (compareBackgroundWithSunspots) {
      const values = scaleSeries.map(([, watt]) => watt).filter((watt) => watt > 1e-9);
      const usable = values.length > 0 ? values : scaleSeries.map(([, watt]) => watt);
      const min = usable.length === 0 ? 1e-9 : Math.min(...usable);
      const max = usable.length === 0 ? 1e-8 : Math.max(...usable);
      const domain: [number, number] = min === max ? [min, min * 1.05] : [min, max];
      // A square-root map of the background flux follows the sunspot cycle
      // more closely than a linear or a logarithmic map.
      return (settings.linearOverview ? scaleLinear : scaleSqrt)({
        range: overviewYRange,
        domain,
        clamp: true,
      });
    }
    return (settings.linearOverview ? scaleLinear : scaleLog)({
      range: overviewYRange,
      domain: wattExtent(scaleSeries) ?? MAX_WATT_EXTENT,
      clamp: true,
    });
  }, [
    compareBackgroundWithSunspots,
    overviewYRange,
    scaleSeries,
    settings.linearOverview,
  ]);

  const timeTicks = calcTimeTicks(width);
  const cursorX = useMemo(() => timeScale(timestamp), [timeScale, timestamp]);

  const brushStart = resRound(timeScale(view[0]), 0.5);
  const brushEnd = resRound(timeScale(view[1]), 0.5);
  const brushView = useMemo(() => [brushStart, brushEnd] as [number, number], [brushEnd, brushStart]);
  const onBrushStart = useCallback(
    (isDrawingNew: boolean) => {
      if (!isDrawingNew) return;
      state.setView(state.view());
    },
    [state]
  );
  const onBrush = useCallback(
    (newView: BrushView) =>
      state.setView(
        newView === undefined
          ? range
          : [timeScale.invert(newView[0]).getTime(), timeScale.invert(newView[1]).getTime()]
      ),
    [state, timeScale, range]
  );
  const onBrushEnd = useCallback(() => {
    state.commitToHistory();
  }, [state]);

  return (
    <svg width={width} height={height} y={top} x={left} className="overflow-visible">
      {/* Interval shown in the main chart */}
      <rect
        x={brushView[0]}
        width={Math.max(0, brushView[1] - brushView[0])}
        height={height}
        fill={THEME.colors.bg[1]}
      />

      {/* Background */}
      <MemoGridColumns
        scale={timeScale}
        height={height}
        numTicks={timeTicks}
        stroke={THEME.colors.bg[1]}
      />

      {/* Data */}
      {settings.showSunspots && monthlySunspots.length > 1 && (
        <LinePath
          curve={curveMonotoneX}
          data={monthlySunspots}
          x={(d) => timeScale(d[0])}
          y={(d) => sunspotScale(d[1])}
          className="stroke-text-dim"
        />
      )}
      {settings.showSunspots && smoothedSunspots.length > 1 && (
        <LinePath
          curve={curveMonotoneX}
          data={smoothedSunspots}
          x={(d) => timeScale(d[0])}
          y={(d) => sunspotScale(d[1])}
          className="stroke-warn"
        />
      )}
      {showMaxCurve && <FluxLine data={maxData} timeScale={timeScale} wattScale={wattScale} />}
      {settings.backgroundCurve && (
        <FluxLine
          data={background}
          timeScale={timeScale}
          wattScale={wattScale}
          className="stroke-good"
        />
      )}

      {/* Borders */}
      <rect width={width} height={height} fill="transparent" className="stroke-bg-2" />

      {/* Current view and timestamp */}
      <MemoLine y1={0} y2={height} x1={cursorX} x2={cursorX} className="stroke-primary" />
      <MemoBrush
        width={width}
        height={height}
        view={brushView}
        minSize={resRound(timeScale(range[0] + MIN_VIEW_SIZE_MS), 0.5)}
        allowOverflow
        clickViewSize={30}
        selectionClassName="fill-transparent"
        onBrushStart={onBrushStart}
        onBrush={onBrush}
        onBrushEnd={onBrushEnd}
      />

      {/* Axis */}
      <MemoLabelBackdropFilter />
      <MemoAxisTop
        top={height}
        scale={timeScale}
        tickFormat={formatDateTick}
        numTicks={timeTicks}
        hideTicks
        tickLength={0}
        stroke={THEME.colors.text.DEFAULT}
        tickStroke={THEME.colors.text.DEFAULT}
        tickLabelProps={AXIS_LABEL_PROPS}
      />
    </svg>
  );
}
