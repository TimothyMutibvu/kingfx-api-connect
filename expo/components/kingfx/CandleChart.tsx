import { useState } from "react";
import { View } from "react-native";
import Svg, { Line, Rect, Text as SvgText } from "react-native-svg";

import type { Candle } from "@/lib/market";
import type { SwingLabel } from "@/lib/strategy";
import { formatPrice } from "@/lib/symbols-fx";
import { useThemeColors } from "@/lib/theme";

const HEIGHT = 300;
const AXIS = 62;
const PAD_Y = 22;
const SHOWN = 60;

type Props = { candles: Candle[]; labels: SwingLabel[]; digits: number };

/** Candlesticks with the swing points (HH, HL, LH, LL) marked in gold and the live price on the axis. */
export function CandleChart({ candles, labels, digits }: Props) {
  const colors = useThemeColors();
  const [width, setWidth] = useState(0);
  const offset = Math.max(0, candles.length - SHOWN);
  const shown = candles.slice(offset);
  const last = shown[shown.length - 1];

  let body = null;
  if (width > 0 && last) {
    const plot = width - AXIS;
    const high = Math.max(...shown.map((c) => c.high));
    const low = Math.min(...shown.map((c) => c.low));
    const span = high - low || 1;
    const y = (price: number) => PAD_Y + ((high - price) / span) * (HEIGHT - PAD_Y * 2);
    const step = plot / SHOWN;
    const x = (index: number) => (index + 0.5) * step;
    const bodyWidth = Math.max(2, step * 0.62);
    const grid = [0, 1, 2, 3].map((i) => high - (span * i) / 3);
    const lastY = y(last.close);
    const rising = last.close >= last.open;

    body = (
      <Svg width={width} height={HEIGHT}>
        {grid.map((price) => (
          <Line key={`g${price}`} x1={0} x2={plot} y1={y(price)} y2={y(price)} stroke={colors.border} strokeWidth={1} />
        ))}
        {grid.map((price) => (
          <SvgText key={`t${price}`} x={plot + 8} y={y(price) + 4} fontSize={11} fill={colors.mutedForeground}>
            {formatPrice(price, digits)}
          </SvgText>
        ))}
        {shown.map((candle, index) => (
          <Line
            key={`w${candle.epoch}`}
            x1={x(index)}
            x2={x(index)}
            y1={y(candle.high)}
            y2={y(candle.low)}
            stroke={candle.close >= candle.open ? colors.up : colors.sell}
            strokeWidth={1}
          />
        ))}
        {shown.map((candle, index) => {
          const up = candle.close >= candle.open;
          const top = y(Math.max(candle.open, candle.close));
          const bottom = y(Math.min(candle.open, candle.close));
          return (
            <Rect
              key={`b${candle.epoch}`}
              x={x(index) - bodyWidth / 2}
              y={top}
              width={bodyWidth}
              height={Math.max(1, bottom - top)}
              rx={1}
              fill={up ? colors.up : colors.sell}
            />
          );
        })}
        {labels
          .filter((label) => label.index >= offset && label.index < candles.length)
          .map((label) => {
            const above = label.kind === "HH" || label.kind === "LH";
            return (
              <SvgText
                key={`l${label.index}${label.kind}`}
                x={x(label.index - offset)}
                y={y(label.price) + (above ? -7 : 15)}
                fontSize={11}
                fontWeight="700"
                fill={colors.primary}
                textAnchor="middle"
              >
                {label.kind}
              </SvgText>
            );
          })}
        <Line x1={0} x2={plot} y1={lastY} y2={lastY} stroke={colors.primary} strokeWidth={1} strokeDasharray="4 4" />
        <Rect x={plot + 2} y={lastY - 10} width={AXIS - 4} height={20} rx={5} fill={rising ? colors.up : colors.sell} />
        <SvgText x={plot + AXIS / 2} y={lastY + 4} fontSize={11} fontWeight="700" fill={colors.background} textAnchor="middle">
          {formatPrice(last.close, digits)}
        </SvgText>
      </Svg>
    );
  }

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={last ? `Price chart. Last price ${formatPrice(last.close, digits)}.` : "Price chart"}
      style={{ height: HEIGHT }}
      onLayout={(event) => setWidth(Math.round(event.nativeEvent.layout.width))}
    >
      {body}
    </View>
  );
}
