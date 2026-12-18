import { useId, useState, type ReactNode } from 'react';
import { StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Pattern, Polygon, Rect, Stop } from 'react-native-svg';

import { useTheme } from '../theme';
import { crescentPath, eightPointStarPoints, pointedArchPath } from './geometry';

/** SVG kimliklerinde ":" gibi karakterler `url(#…)` içinde sorun çıkarır. */
function useSvgId(prefix: string): string {
  return `${prefix}-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
}

/**
 * Altın varak geçişi: koyu → şampanya → açık parıltı → şampanya → koyu.
 * Yalnızca süslemelerde kullanılır; düz yüzeylerde gradyan yoktur.
 */
function GoldLeafGradient({ id }: { id: string }) {
  const { colors } = useTheme();
  return (
    <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
      <Stop offset="0" stopColor={colors.goldDeep} />
      <Stop offset="0.35" stopColor={colors.gold} />
      <Stop offset="0.5" stopColor={colors.goldLight} />
      <Stop offset="0.65" stopColor={colors.gold} />
      <Stop offset="1" stopColor={colors.goldDeep} />
    </LinearGradient>
  );
}

// ─── Sekiz köşeli yıldız ────────────────────────────────────────────────────

type StarProps = {
  size: number;
  /** outline: ince altın tel · gold: varak dolgulu · solid: tek renk dolgu */
  variant?: 'outline' | 'gold' | 'solid';
  color?: string;
  children?: ReactNode;
};

export function EightPointStar({ size, variant = 'outline', color }: StarProps) {
  const { colors, stroke } = useTheme();
  const gid = useSvgId('star');
  const c = size / 2;
  const pts = eightPointStarPoints(c, c, c - 1.5);
  const tone = color ?? colors.gold;
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      {variant === 'gold' && (
        <Defs>
          <GoldLeafGradient id={gid} />
        </Defs>
      )}
      <Polygon
        points={pts}
        fill={variant === 'gold' ? `url(#${gid})` : variant === 'solid' ? tone : 'none'}
        stroke={variant === 'solid' ? 'none' : tone}
        strokeWidth={stroke.ornament}
        strokeLinejoin="round"
      />
      {variant === 'outline' && <Circle cx={c} cy={c} r={size * 0.12} fill="none" stroke={tone} strokeWidth={1} />}
    </Svg>
  );
}

// ─── Hilal ──────────────────────────────────────────────────────────────────

export function Crescent({ size, color, withStar = false }: { size: number; color?: string; withStar?: boolean }) {
  const { colors } = useTheme();
  const tone = color ?? colors.gold;
  const R = size * 0.42;
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <Path d={crescentPath(size * 0.46, size / 2, R)} fill={tone} />
      {withStar && (
        <Polygon points={eightPointStarPoints(size * 0.74, size / 2, size * 0.11)} fill={tone} />
      )}
    </Svg>
  );
}

// ─── İznik çini deseni (tekrarlı karo) ──────────────────────────────────────

type TileProps = {
  /** Karo kenarı (px). */
  tile?: number;
  color?: string;
  /** Desen her zaman geri planda kalır: varsayılan opaklık düşük. */
  opacity?: number;
  style?: StyleProp<ViewStyle>;
};

/**
 * Yıldız-haç döşemesi: her karonun merkezinde ve köşelerinde sekiz köşeli
 * yıldız, kenar ortalarında baklava. Komşu karolarla kesintisiz birleşir.
 */
export function IznikPattern({ tile = 56, color, opacity = 0.08, style }: TileProps) {
  const { colors } = useTheme();
  const pid = useSvgId('iznik');
  const tone = color ?? colors.gold;
  const h = tile / 2;
  const R = tile * 0.3;
  const d = tile * 0.09;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern id={pid} patternUnits="userSpaceOnUse" width={tile} height={tile}>
            <G stroke={tone} strokeWidth={1} fill="none">
              <Polygon points={eightPointStarPoints(h, h, R)} />
              <Polygon points={eightPointStarPoints(h, h, R * 0.45)} />
              <Polygon points={eightPointStarPoints(0, 0, R)} />
              <Polygon points={eightPointStarPoints(tile, 0, R)} />
              <Polygon points={eightPointStarPoints(0, tile, R)} />
              <Polygon points={eightPointStarPoints(tile, tile, R)} />
              <Polygon points={`${h},${-d} ${h + d},0 ${h},${d} ${h - d},0`} />
              <Polygon points={`${h},${tile - d} ${h + d},${tile} ${h},${tile + d} ${h - d},${tile}`} />
              <Polygon points={`${-d},${h} 0,${h - d} ${d},${h} 0,${h + d}`} />
              <Polygon points={`${tile - d},${h} ${tile},${h - d} ${tile + d},${h} ${tile},${h + d}`} />
            </G>
          </Pattern>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${pid})`} opacity={opacity} />
      </Svg>
    </View>
  );
}

// ─── Tezhip köşesi ──────────────────────────────────────────────────────────

type CornerPos = 'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight';

/**
 * Köşe süslemesi: çift kıvrımlı altın tel, rûmî yaprak ve üç nokta (tezhipteki
 * "nokta süsleme"). 36×36 kutuda sol-üst için çizilir, diğer köşeler yansıtılır.
 */
export function TezhipCorner({ position, size = 36, gradientId }: { position: CornerPos; size?: number; gradientId?: string }) {
  const { colors } = useTheme();
  const tone = gradientId ? `url(#${gradientId})` : colors.gold;
  const flip = {
    topLeft: '',
    topRight: 'translate(36 0) scale(-1 1)',
    bottomLeft: 'translate(0 36) scale(1 -1)',
    bottomRight: 'translate(36 36) scale(-1 -1)',
  }[position];
  return (
    <Svg width={size} height={size} viewBox="0 0 36 36">
      <G transform={flip}>
        <Path d="M3 33 V15 Q3 3 15 3 H33" fill="none" stroke={tone} strokeWidth={1.5} strokeLinecap="round" />
        <Path d="M8 28 V16 Q8 8 16 8 H28" fill="none" stroke={tone} strokeWidth={0.9} strokeLinecap="round" />
        {/* rûmî yaprak: köşegende damla biçimi */}
        <Path d="M12.5 12.5 C15.5 9.5 20 10 21 13 C18 12.5 15.5 14.5 15.5 17.5 C12.5 16.5 11.5 14 12.5 12.5 Z" fill={tone} />
        <Circle cx={24} cy={4.5} r={1.1} fill={tone} />
        <Circle cx={4.5} cy={24} r={1.1} fill={tone} />
        <Circle cx={21} cy={21} r={1} fill={tone} />
      </G>
    </Svg>
  );
}

// ─── Altın çerçeve (çift tel + tezhip köşeleri) ─────────────────────────────

type FrameProps = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Çerçevenin kart kenarından içeri mesafesi. */
  inset?: number;
  corners?: boolean;
  radius?: number;
};

/**
 * Kartın içine çizilen çift altın tel: dışta varak geçişli 1.5 px,
 * içte 0.75 px ince tel. Ölçü `onLayout` ile alınır; içerik akışı bozulmaz.
 */
export function GoldFrame({ children, style, inset = 10, corners = true, radius = 14 }: FrameProps) {
  const [box, setBox] = useState({ w: 0, h: 0 });
  const gid = useSvgId('frame');
  const { colors } = useTheme();
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width !== box.w || height !== box.h) setBox({ w: width, h: height });
  };
  const { w, h } = box;
  const inner = 5;
  return (
    <View style={style} onLayout={onLayout}>
      {w > 0 && (
        <Svg pointerEvents="none" style={StyleSheet.absoluteFill} width={w} height={h}>
          <Defs>
            <GoldLeafGradient id={gid} />
          </Defs>
          <Rect x={inset} y={inset} width={w - inset * 2} height={h - inset * 2} rx={radius} fill="none" stroke={`url(#${gid})`} strokeWidth={1.5} />
          <Rect
            x={inset + inner}
            y={inset + inner}
            width={w - (inset + inner) * 2}
            height={h - (inset + inner) * 2}
            rx={Math.max(radius - inner, 2)}
            fill="none"
            stroke={colors.gold}
            strokeOpacity={0.6}
            strokeWidth={0.75}
          />
        </Svg>
      )}
      {corners && w > 0 && (
        <>
          <View pointerEvents="none" style={[styles.corner, { left: inset - 4, top: inset - 4 }]}>
            <TezhipCorner position="topLeft" />
          </View>
          <View pointerEvents="none" style={[styles.corner, { right: inset - 4, top: inset - 4 }]}>
            <TezhipCorner position="topRight" />
          </View>
          <View pointerEvents="none" style={[styles.corner, { left: inset - 4, bottom: inset - 4 }]}>
            <TezhipCorner position="bottomLeft" />
          </View>
          <View pointerEvents="none" style={[styles.corner, { right: inset - 4, bottom: inset - 4 }]}>
            <TezhipCorner position="bottomRight" />
          </View>
        </>
      )}
      {children}
    </View>
  );
}

// ─── Ayırıcı: tel — yıldız — tel ────────────────────────────────────────────

export function OrnamentDivider({ width = 180, color }: { width?: number; color?: string }) {
  const { colors } = useTheme();
  const tone = color ?? colors.gold;
  const c = width / 2;
  return (
    <Svg width={width} height={16} viewBox={`0 0 ${width} 16`}>
      <Line x1={0} y1={8} x2={c - 16} y2={8} stroke={tone} strokeWidth={0.75} />
      <Line x1={c + 16} y1={8} x2={width} y2={8} stroke={tone} strokeWidth={0.75} />
      <Circle cx={c - 22} cy={8} r={1.4} fill={tone} />
      <Circle cx={c + 22} cy={8} r={1.4} fill={tone} />
      <Polygon points={eightPointStarPoints(c, 8, 7)} fill="none" stroke={tone} strokeWidth={1} />
      <Circle cx={c} cy={8} r={1.6} fill={tone} />
    </Svg>
  );
}

// ─── Mihrap kemeri ──────────────────────────────────────────────────────────

/**
 * Mihrap kemeri: içerik bir mihrap nişinin içindeymiş gibi durur (ayet kartı).
 * `springDepth`: tepeden kemerin dikey kenara indiği noktaya kadar yükseklik.
 */
export function MihrabArch({
  width,
  height,
  springDepth = 120,
  color,
}: {
  width: number;
  height: number;
  springDepth?: number;
  color?: string;
}) {
  const { colors } = useTheme();
  const gid = useSvgId('arch');
  const tone = color ?? colors.gold;
  const outer = pointedArchPath(1, 6, width - 2, height - 7, 6 + springDepth);
  const innerPath = pointedArchPath(7, 16, width - 14, height - 22, 16 + springDepth * 0.96);
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} pointerEvents="none">
      <Defs>
        <GoldLeafGradient id={gid} />
      </Defs>
      <Path d={outer} fill="none" stroke={`url(#${gid})`} strokeWidth={1.5} />
      <Path d={`${innerPath} Z`} fill="none" stroke={tone} strokeOpacity={0.55} strokeWidth={0.75} />
      <Path d={`M1 ${height - 1} H${width - 1}`} stroke={`url(#${gid})`} strokeWidth={1.5} />
      <Polygon points={eightPointStarPoints(width / 2, 6, 6)} fill={`url(#${gid})`} />
    </Svg>
  );
}

// ─── Ayet sonu işareti (gül) ────────────────────────────────────────────────

/** Mushaflardaki ayet sonu gülü: yıldız + daire, içinde numara (çağıran yazar). */
export function AyahRosette({ size = 34, color }: { size?: number; color?: string }) {
  const { colors } = useTheme();
  const tone = color ?? colors.gold;
  const c = size / 2;
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <Polygon points={eightPointStarPoints(c, c, c - 1)} fill="none" stroke={tone} strokeWidth={1} />
      <Circle cx={c} cy={c} r={c * 0.62} fill="none" stroke={tone} strokeWidth={1} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  corner: { position: 'absolute' },
});
