import Svg, { Circle, Path, Polygon, Rect } from 'react-native-svg';

import { crescentPath, eightPointStarPoints } from '../ornaments/geometry';
import { useTheme } from '../theme';

/**
 * NÛR ikon seti. Kurallar:
 * - 24×24 ızgara, 2 px kenar boşluğu
 * - tek çizgi kalınlığı (varsayılan 1.6), yuvarlak uç ve birleşim
 * - dolgu yok; vurgu yalnızca renkle yapılır
 * - motifler ortak geometriden gelir (yıldız, hilal), böylece süslemelerle akraba görünür
 */
export const iconNames = [
  'home',
  'vakit',
  'tesbih',
  'takvim',
  'ayet',
  'ayarlar',
  'bell',
  'location',
  'share',
  'bookmark',
  'chevronRight',
  'chevronLeft',
  'undo',
  'reset',
  'check',
  'history',
  'plus',
  'trash',
  'target',
  'imsak',
  'gunes',
  'ogle',
  'ikindi',
  'aksam',
  'yatsi',
  'shield',
  'info',
  'source',
  'vibrate',
  'theme',
  'kandil',
  'bayram',
] as const;

export type IconName = (typeof iconNames)[number];

type Props = {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
  accessibilityLabel?: string;
};

export function Icon({ name, size = 24, color, strokeWidth = 1.6, accessibilityLabel }: Props) {
  const { colors } = useTheme();
  const c = color ?? colors.textPrimary;
  const p = { stroke: c, strokeWidth, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      // Etiket yoksa ikon süslemedir; erişilebilirlik özniteliği hiç verilmez (web'de false yazılmasın).
      {...(accessibilityLabel ? { accessibilityLabel, accessible: true } : {})}
    >
      {glyph(name, p)}
    </Svg>
  );
}

type P = { stroke: string; strokeWidth: number; fill: string; strokeLinecap: 'round'; strokeLinejoin: 'round' };

function glyph(name: IconName, p: P) {
  switch (name) {
    case 'home': // kubbeli yapı
      return (
        <>
          <Path {...p} d="M3.5 20.5h17M5.5 20.5v-8M18.5 20.5v-8M5 12.5c0-4.2 3.1-7.3 7-7.3s7 3.1 7 7.3z" />
          <Path {...p} d="M12 5.2V2.8M10 20.5v-3.2a2 2 0 0 1 4 0v3.2" />
        </>
      );
    case 'vakit':
      return (
        <>
          <Circle {...p} cx={12} cy={12} r={8.5} />
          <Path {...p} d="M12 7.5V12l3 2" />
        </>
      );
    case 'tesbih': {
      const beads = [0, 45, 135, 180, 225, 270, 315].map((deg) => {
        const a = (deg * Math.PI) / 180;
        return <Circle key={deg} {...p} cx={12 + 5.4 * Math.cos(a)} cy={9.5 + 5.4 * Math.sin(a)} r={1.35} />;
      });
      return (
        <>
          {beads}
          <Circle {...p} cx={12} cy={15.6} r={1.6} />
          <Path {...p} d="M12 17.2v2M10.4 22l1.6-2.8 1.6 2.8" />
        </>
      );
    }
    case 'takvim':
      return (
        <>
          <Rect {...p} x={3.5} y={5} width={17} height={15.5} rx={2.5} />
          <Path {...p} d="M8 3v4M16 3v4M3.5 10h17" />
          <Path {...p} d={crescentPath(11.3, 15.2, 3.2)} />
        </>
      );
    case 'ayet': // açık kitap
      return (
        <Path
          {...p}
          d="M12 7.2C10 5.6 6.8 5.2 3.5 6v12c3.3-.8 6.5-.4 8.5 1.2 2-1.6 5.2-2 8.5-1.2V6c-3.3-.8-6.5-.4-8.5 1.2zM12 7.2v12"
        />
      );
    case 'ayarlar': // sekiz köşeli yıldız
      return (
        <>
          <Polygon {...p} points={eightPointStarPoints(12, 12, 9)} />
          <Circle {...p} cx={12} cy={12} r={2.8} />
        </>
      );
    case 'bell':
      return <Path {...p} d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 20.8a2 2 0 0 0 4 0" />;
    case 'location':
      return (
        <>
          <Path {...p} d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z" />
          <Circle {...p} cx={12} cy={10} r={2.2} />
        </>
      );
    case 'share':
      return <Path {...p} d="M12 3.5v11M8 7.5l4-4 4 4M5 13v5.5A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V13" />;
    case 'bookmark':
      return <Path {...p} d="M7 3.5h10v17l-5-3.6-5 3.6z" />;
    case 'chevronRight':
      return <Path {...p} d="M9.5 5.5 16 12l-6.5 6.5" />;
    case 'chevronLeft':
      return <Path {...p} d="M14.5 5.5 8 12l6.5 6.5" />;
    case 'undo':
      return <Path {...p} d="M9 7.5 5 11.5l4 4M5 11.5h9.5a4.5 4.5 0 0 1 0 9H12" />;
    case 'reset':
      return <Path {...p} d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 4v4.5H9" />;
    case 'history':
      return <Path {...p} d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 4v4.5H9M12 8v4.2l2.8 1.8" />;
    case 'plus':
      return <Path {...p} d="M12 5v14M5 12h14" />;
    case 'trash':
      return <Path {...p} d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5" />;
    case 'target':
      return (
        <>
          <Circle {...p} cx={12} cy={12} r={8.5} />
          <Circle {...p} cx={12} cy={12} r={4.5} />
          <Circle cx={12} cy={12} r={1.2} fill={p.stroke} />
        </>
      );
    case 'check':
      return <Path {...p} d="m5 12.5 4.5 4.5L19 7.5" />;
    case 'imsak':
      return (
        <>
          <Path {...p} d={crescentPath(10.5, 12, 7.5)} />
          <Polygon {...p} points={eightPointStarPoints(18.2, 6.2, 2.4)} />
        </>
      );
    case 'gunes':
      return <Path {...p} d="M3 18.5h18M7 18.5a5 5 0 0 1 10 0M12 7.5V5M5.6 12 4.2 10.6M18.4 12l1.4-1.4" />;
    case 'ogle':
      return (
        <>
          <Circle {...p} cx={12} cy={12} r={4} />
          <Path
            {...p}
            d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"
          />
        </>
      );
    case 'ikindi':
      return (
        <>
          <Circle {...p} cx={13.5} cy={10.5} r={3.6} />
          <Path {...p} d="M3 19h18M13.5 3.5v1.6M20.5 10.5h-1.6M18.4 5.6l-1.1 1.1M7.6 5.6l1.1 1.1" />
        </>
      );
    case 'aksam':
      return <Path {...p} d="M3 18.5h18M7 18.5a5 5 0 0 1 10 0M12 4v5M9.8 7l2.2 2.2L14.2 7" />;
    case 'yatsi':
      return (
        <>
          <Path {...p} d={crescentPath(11, 13, 7.5)} />
          <Circle cx={18.5} cy={5.5} r={0.9} fill={p.stroke} />
          <Circle cx={20.5} cy={10} r={0.7} fill={p.stroke} />
        </>
      );
    case 'shield': // kalkan, içinde yıldız (gizlilik)
      return (
        <>
          <Path {...p} d="M12 3l7 2.6v5.6c0 4.4-3 7.8-7 9.8-4-2-7-5.4-7-9.8V5.6z" />
          <Polygon {...p} points={eightPointStarPoints(12, 11.5, 3)} />
        </>
      );
    case 'info':
      return (
        <>
          <Circle {...p} cx={12} cy={12} r={8.5} />
          <Path {...p} d="M12 11v5.5" />
          <Circle cx={12} cy={7.8} r={0.9} fill={p.stroke} />
        </>
      );
    case 'source': // kitap rafı / kaynaklar
      return <Path {...p} d="M5 4.5h4v15H5zM10.5 4.5h4v15h-4zM16 5.2l3.6-.9 3 14.4-3.6.9z" />;
    case 'vibrate':
      return <Path {...p} d="M8.5 4h7a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM4.5 8.5v7M2.5 10v4M19.5 8.5v7M21.5 10v4" />;
    case 'theme': // yarım dolu daire: açık/koyu
      return (
        <>
          <Circle {...p} cx={12} cy={12} r={8.5} />
          <Path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill={p.stroke} />
        </>
      );
    case 'kandil': // kandil: kase ve alev
      return <Path {...p} d="M4 13h16a8 8 0 0 1-16 0zM12 4c1.8 2 1.8 4.2 0 6-1.8-1.8-1.8-4 0-6zM9 21h6" />;
    case 'bayram':
      return (
        <>
          <Path {...p} d={crescentPath(10.5, 12, 7.5)} />
          <Polygon points={eightPointStarPoints(17.5, 12, 2.2)} fill={p.stroke} />
        </>
      );
  }
}
