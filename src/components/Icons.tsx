import React from 'react';
import Svg, { Path, Polyline, Line, Circle, Polygon, Rect, Text as SvgText } from 'react-native-svg';

type IconProps = {
  size?: number;
  color?: string;
};

const Icon = ({ children, size = 17, color = "currentColor" }: { children: React.ReactNode; size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    {children}
  </Svg>
);

export const Icons = {
  zap: (props: IconProps) => (
    <Icon {...props}>
      <Polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
    </Icon>
  ),
  file: (props: IconProps) => (
    <Icon {...props}>
      <Path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <Polyline points="14 2 14 8 20 8" />
    </Icon>
  ),
  users: (props: IconProps) => (
    <Icon {...props}>
      <Path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <Circle cx="9" cy="7" r="4" />
      <Path d="M23 21v-2a4 4 0 0 0-3-3.87" />
      <Path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </Icon>
  ),
  logout: (props: IconProps) => (
    <Icon {...props} size={props.size || 15}>
      <Path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <Polyline points="16 17 21 12 16 7" />
      <Line x1="21" y1="12" x2="9" y2="12" />
    </Icon>
  ),
  search: (props: IconProps) => (
    <Icon {...props} size={props.size || 16}>
      <Circle cx="11" cy="11" r="8" />
      <Line x1="21" y1="21" x2="16.65" y2="16.65" />
    </Icon>
  ),
  eye: (props: IconProps) => (
    <Icon {...props} size={props.size || 18} color={props.color}>
      <Path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <Circle cx="12" cy="12" r="3" />
    </Icon>
  ),
  eyeoff: (props: IconProps) => (
    <Icon {...props} size={props.size || 18}>
      <Path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
      <Path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
      <Line x1="1" y1="1" x2="23" y2="23" />
    </Icon>
  ),
  arrowl: (props: IconProps) => (
    <Icon {...props} size={props.size || 14}>
      <Line x1="19" y1="12" x2="5" y2="12" />
      <Polyline points="12 19 5 12 12 5" />
    </Icon>
  ),
  arrowr: (props: IconProps) => (
    <Icon {...props}>
      <Line x1="5" y1="12" x2="19" y2="12" />
      <Polyline points="12 5 19 12 12 19" />
    </Icon>
  ),
  check: (props: IconProps) => (
    <Icon {...props} size={props.size || 13}>
      <Polyline points="20 6 9 17 4 12" />
    </Icon>
  ),
  chkcirc: (props: IconProps) => (
    <Icon {...props} size={props.size || 32}>
      <Path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <Polyline points="22 4 12 14.01 9 11.01" />
    </Icon>
  ),
  clock: (props: IconProps) => (
    <Icon {...props} size={props.size || 20}>
      <Circle cx="12" cy="12" r="10" />
      <Polyline points="12 6 12 12 16 14" />
    </Icon>
  ),
  trend: (props: IconProps) => (
    <Icon {...props} size={props.size || 20}>
      <Polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
      <Polyline points="17 6 23 6 23 12" />
    </Icon>
  ),
  pin: (props: IconProps) => (
    <Icon {...props} size={props.size || 12}>
      <Path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
      <Circle cx="12" cy="10" r="3" />
    </Icon>
  ),
  dl: (props: IconProps) => (
    <Icon {...props} size={props.size || 14}>
      <Path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <Polyline points="7 10 12 15 17 10" />
      <Line x1="12" y1="15" x2="12" y2="3" />
    </Icon>
  ),
  send: (props: IconProps) => (
    <Icon {...props} size={props.size || 14}>
      <Line x1="22" y1="2" x2="11" y2="13" />
      <Polygon points="22 2 15 22 11 13 2 9 22 2" />
    </Icon>
  ),
  edit: (props: IconProps) => (
    <Icon {...props} size={props.size || 13}>
      <Path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
      <Path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
    </Icon>
  ),
  menu: (props: IconProps) => (
    <Icon {...props}>
      <Line x1="3" y1="12" x2="21" y2="12" />
      <Line x1="3" y1="6" x2="21" y2="6" />
      <Line x1="3" y1="18" x2="21" y2="18" />
    </Icon>
  ),
  x: (props: IconProps) => (
    <Icon {...props} size={props.size || 13}>
      <Line x1="18" y1="6" x2="6" y2="18" />
      <Line x1="6" y1="6" x2="18" y2="18" />
    </Icon>
  ),
  bell: (props: IconProps) => (
    <Icon {...props} size={props.size || 15}>
      <Path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
      <Path d="M13.73 21a2 2 0 0 1-3.46 0" />
    </Icon>
  ),
  plus: (props: IconProps) => (
    <Icon {...props} size={props.size || 14}>
      <Line x1="12" y1="5" x2="12" y2="19" />
      <Line x1="5" y1="12" x2="19" y2="12" />
    </Icon>
  ),
  chevr: (props: IconProps) => (
    <Icon {...props} size={props.size || 12}>
      <Polyline points="9 18 15 12 9 6" />
    </Icon>
  ),
  dollar: (props: IconProps) => {
    const s = props.size || 19;
    return (
      <Svg width={s} height={s} viewBox="0 0 24 24">
        <SvgText x="12" y="18" textAnchor="middle" fontSize="20" fontWeight="800" fill={props.color || '#000'} stroke="none">£</SvgText>
      </Svg>
    );
  },
  clip: (props: IconProps) => (
    <Icon {...props}>
      <Path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
      <Rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
    </Icon>
  ),
  upload: (props: IconProps) => (
    <Icon {...props} size={props.size || 15}>
      <Polyline points="16 16 12 12 8 16" />
      <Line x1="12" y1="12" x2="12" y2="21" />
      <Path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3" />
    </Icon>
  ),
  xcirc: (props: IconProps) => (
    <Icon {...props} size={props.size || 18}>
      <Circle cx="12" cy="12" r="10" />
      <Line x1="15" y1="9" x2="9" y2="15" />
      <Line x1="9" y1="9" x2="15" y2="15" />
    </Icon>
  ),
  filter: (props: IconProps) => (
    <Icon {...props} size={props.size || 13}>
      <Polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
    </Icon>
  ),
  award: (props: IconProps) => (
    <Icon {...props} size={props.size || 18}>
      <Circle cx="12" cy="8" r="6" />
      <Path d="M15.477 12.89L17 22l-5-3-5 3 1.523-9.11" />
    </Icon>
  ),
  grid: (props: IconProps) => (
    <Icon {...props} size={props.size || 16}>
      <Rect x="3" y="3" width="7" height="7" />
      <Rect x="14" y="3" width="7" height="7" />
      <Rect x="3" y="14" width="7" height="7" />
      <Rect x="14" y="14" width="7" height="7" />
    </Icon>
  ),
  card: (props: IconProps) => (
    <Icon {...props} size={props.size || 16}>
      <Rect x="1" y="4" width="22" height="16" rx="2" ry="2" />
      <Line x1="1" y1="10" x2="23" y2="10" />
    </Icon>
  ),
  chart: (props: IconProps) => (
    <Icon {...props}>
      <Line x1="18" y1="20" x2="18" y2="10" />
      <Line x1="12" y1="20" x2="12" y2="4" />
      <Line x1="6" y1="20" x2="6" y2="14" />
      <Line x1="2" y1="20" x2="22" y2="20" />
    </Icon>
  ),
  log: (props: IconProps) => (
    <Icon {...props}>
      <Path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <Polyline points="14 2 14 8 20 8" />
      <Line x1="16" y1="13" x2="8" y2="13" />
      <Line x1="16" y1="17" x2="8" y2="17" />
      <Polyline points="10 9 9 9 8 9" />
    </Icon>
  ),
  shield: (props: IconProps) => (
    <Icon {...props}>
      <Path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </Icon>
  ),
  info: (props: IconProps) => (
    <Icon {...props} size={props.size || 14}>
      <Circle cx="12" cy="12" r="10" />
      <Line x1="12" y1="8" x2="12" y2="12" />
      <Line x1="12" y1="16" x2="12.01" y2="16" />
    </Icon>
  ),
  percent: (props: IconProps) => (
    <Icon {...props}>
      <Line x1="19" y1="5" x2="5" y2="19" />
      <Circle cx="6.5" cy="6.5" r="2.5" />
      <Circle cx="17.5" cy="17.5" r="2.5" />
    </Icon>
  ),
  trash: (props: IconProps) => (
    <Icon {...props} size={props.size || 13}>
      <Polyline points="3 6 5 6 21 6" />
      <Path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <Path d="M10 11v6" />
      <Path d="M14 11v6" />
      <Path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
    </Icon>
  ),
  home: (props: IconProps) => (
    <Icon {...props}>
      <Path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <Polyline points="9 22 9 12 15 12 15 22" />
    </Icon>
  ),
  msg: (props: IconProps) => (
    <Icon {...props} size={props.size || 14}>
      <Path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </Icon>
  ),
  settings: (props: IconProps) => (
    <Icon {...props}>
      <Circle cx="12" cy="12" r="3" />
      <Path d="M12 1v6m0 6v6m5.3-12.7l-1.4 1.4M8.1 15.3l-1.4 1.4M23 12h-6m-6 0H5m12.7 5.3l-1.4-1.4M8.1 8.7L6.7 7.3" />
    </Icon>
  ),
  list: (props: IconProps) => (
    <Icon {...props}>
      <Line x1="8" y1="6" x2="21" y2="6" />
      <Line x1="8" y1="12" x2="21" y2="12" />
      <Line x1="8" y1="18" x2="21" y2="18" />
      <Line x1="3" y1="6" x2="3.01" y2="6" />
      <Line x1="3" y1="12" x2="3.01" y2="12" />
      <Line x1="3" y1="18" x2="3.01" y2="18" />
    </Icon>
  ),
};
