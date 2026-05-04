import React from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Defs, G, Path, RadialGradient, Stop, Text as SvgText } from 'react-native-svg';
import { Colors } from '../constants/Colors';

interface SpeedometerProps {
    value: number;
    min: number;
    max: number;
    label: string;
    unit: string;
    color?: string;
    size?: number;
}

export const Speedometer = ({
    value,
    min,
    max,
    label,
    unit,
    color = Colors.primary,
    size = 200,
}: SpeedometerProps) => {
    const { width: windowWidth } = useWindowDimensions();
    const isMobile = windowWidth < 600;

    const centerX = size / 2;
    const centerY = size / 2;
    // Responsive scaling factors
    const strokeWidth = size * 0.025;
    const radius = (size - strokeWidth * 2) / 2 - 5;
    const innerRadius = radius - size * 0.08;

    const clampedValue = Math.min(Math.max(value, min), max);
    const percentage = (clampedValue - min) / (max - min);

    // Car dashboard style: starts from 135° to 405° (270° span)
    const startAngle = 135;
    const endAngle = 405;
    const totalSpan = 270;
    const currentAngle = startAngle + (percentage * totalSpan);

    const polarToCartesian = (cx: number, cy: number, r: number, angleInDegrees: number) => {
        const angleInRadians = (angleInDegrees * Math.PI) / 180.0;
        return {
            x: cx + r * Math.cos(angleInRadians),
            y: cy + r * Math.sin(angleInRadians),
        };
    };

    const describeArc = (start: number, end: number, r: number) => {
        const startP = polarToCartesian(centerX, centerY, r, start);
        const endP = polarToCartesian(centerX, centerY, r, end);
        const largeArcFlag = Math.abs(end - start) <= 180 ? '0' : '1';
        const sweepFlag = end > start ? '1' : '0';
        return `M ${startP.x} ${startP.y} A ${r} ${r} 0 ${largeArcFlag} ${sweepFlag} ${endP.x} ${endP.y}`;
    };

    // Generate Ticks based on size
    const mainTickCount = size < 120 ? 5 : 9;
    const subTicksPerMain = size < 120 ? 2 : 4;
    const mainTicks = [];
    const subTicks = [];

    for (let i = 0; i < mainTickCount; i++) {
        const angle = startAngle + (i / (mainTickCount - 1)) * totalSpan;
        const p1 = polarToCartesian(centerX, centerY, innerRadius, angle);
        const p2 = polarToCartesian(centerX, centerY, innerRadius - size * 0.05, angle);
        const textP = polarToCartesian(centerX, centerY, innerRadius - size * 0.15, angle);
        const val = Math.round(min + (i / (mainTickCount - 1)) * (max - min));

        mainTicks.push(
            <G key={`main-${i}`}>
                <Path d={`M ${p1.x} ${p1.y} L ${p2.x} ${p2.y}`} stroke="#FFFFFF" strokeWidth={size * 0.007} opacity={0.6} />
                {size >= 100 && (
                    <SvgText
                        x={textP.x}
                        y={textP.y}
                        fill="#FFFFFF"
                        fontSize={size * 0.038}
                        fontWeight="700"
                        textAnchor="middle"
                        alignmentBaseline="middle"
                        opacity={0.7}
                    >
                        {val}
                    </SvgText>
                )}
            </G>
        );

        if (i < mainTickCount - 1) {
            for (let j = 1; j <= subTicksPerMain; j++) {
                const sAngle = angle + (j / (subTicksPerMain + 1)) * (totalSpan / (mainTickCount - 1));
                const sp1 = polarToCartesian(centerX, centerY, innerRadius, sAngle);
                const sp2 = polarToCartesian(centerX, centerY, innerRadius - size * 0.03, sAngle);
                subTicks.push(
                    <Path
                        key={`sub-${i}-${j}`}
                        d={`M ${sp1.x} ${sp1.y} L ${sp2.x} ${sp2.y}`}
                        stroke="#888888"
                        strokeWidth={size * 0.004}
                        opacity={0.4}
                    />
                );
            }
        }
    }

    return (
        <View style={[styles.container, { width: size, height: size }]}>
            <Svg width={size} height={size}>
                <Defs>
                    <RadialGradient id="bgGrad" cx="50%" cy="50%" rx="50%" ry="50%">
                        <Stop offset="0%" stopColor="#222222" stopOpacity="0.4" />
                        <Stop offset="90%" stopColor="#000000" stopOpacity="0" />
                    </RadialGradient>
                </Defs>

                {/* Background Shadow Glow */}
                <Circle cx={centerX} cy={centerY} r={radius} fill="url(#bgGrad)" />

                {/* Base Track */}
                <Path
                    d={describeArc(startAngle, endAngle, radius)}
                    fill="none"
                    stroke="#1A1A1A"
                    strokeWidth={strokeWidth}
                    strokeLinecap="round"
                />

                {/* Active Progress */}
                <Path
                    d={describeArc(startAngle, currentAngle, radius)}
                    fill="none"
                    stroke={color}
                    strokeWidth={strokeWidth}
                    strokeLinecap="round"
                />

                {/* Thin Glow Path */}
                <Path
                    d={describeArc(startAngle, currentAngle, radius)}
                    fill="none"
                    stroke={color}
                    strokeWidth={strokeWidth * 2}
                    strokeLinecap="round"
                    opacity={0.2}
                />

                {/* Ticks */}
                {subTicks}
                {mainTicks}

                {/* Minimalist Center Circle - Increased for 3-digit fit */}
                <Circle
                    cx={centerX}
                    cy={centerY}
                    r={innerRadius - size * 0.22}
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth={1}
                    opacity={0.1}
                />
            </Svg>

            {/* Scale-Aware Central Content */}
            <View style={styles.centerContent}>
                <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    style={[
                        styles.valueText,
                        {
                            fontSize: size * (
                                isMobile
                                    ? (value > 999 ? 0.14 : value > 99 ? 0.16 : 0.19)
                                    : (value > 999 ? 0.16 : value > 99 ? 0.19 : 0.22)
                            ),
                            width: size * 0.65, // Increased width for better fit
                            textAlign: 'center'
                        }
                    ]}
                >
                    {Math.round(value)}
                </Text>

                <View style={[styles.labelRow, { marginTop: -size * 0.01 }]}>
                    <Text style={[styles.labelText, { fontSize: size * 0.045 }]}>{label}</Text>
                    <Text style={[styles.unitText, { color, fontSize: size * 0.05, marginLeft: 4 }]}>{unit}</Text>
                </View>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'transparent',
    },
    centerContent: {
        position: 'absolute',
        alignItems: 'center',
        justifyContent: 'center',
    },
    valueRow: {
        flexDirection: 'row',
        alignItems: 'baseline',
    },
    labelRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    valueText: {
        fontFamily: 'Ubuntu-Bold',
        color: '#FFFFFF',
        letterSpacing: -0.5,
    },
    unitText: {
        fontFamily: 'Ubuntu-Bold',
        textTransform: 'uppercase',
    },
    labelText: {
        fontFamily: 'Ubuntu-Medium',
        color: '#94A3B8',
        textTransform: 'uppercase',
        letterSpacing: 1,
        opacity: 0.8,
    },
});
