import React, { useMemo, useState } from 'react';
import { Dimensions, StyleSheet, Text, View } from 'react-native';
import { LineChart } from 'react-native-gifted-charts';
import { Colors } from '../constants/Colors';
import { calculateUsageCost } from '../services/billService';

const { width } = Dimensions.get('window');

interface ReportsChartProps {
    data: any[];
    activeMetric: 'voltage' | 'current' | 'units' | 'bill';
    filter: 'daily' | 'weekly' | 'monthly';
}

export default function ReportsChart({ data, activeMetric, filter }: ReportsChartProps) {
    const chartConfig = useMemo(() => {
        let color = Colors.primary;
        let title = '';

        switch (activeMetric) {
            case 'voltage': color = '#FF005D'; title = 'Voltage (V)'; break;
            case 'current': color = '#00E5FF'; title = 'Current (A)'; break;
            case 'units': color = '#00FF00'; title = 'Energy (Units)'; break;
            case 'bill': color = '#FF9D00'; title = 'Cost (₹)'; break;
        }

        if (!data || data.length === 0) return { chartData: [], color, title };

        // We want the oldest on the left, newest on the right
        // Assuming 'data' is sorted newest first
        let sliceCount = 24;
        if (filter === 'weekly') sliceCount = 30; // Show up to 30 days for better monthly reconciliation
        else if (filter === 'monthly') sliceCount = 12;

        const recentData = data.slice(0, sliceCount).reverse();

        const chartData = recentData.map((item, index) => {
            let val = 0;

            // Standardize units calculation consistent with ReportsScreen
            let unitsForPeriod = item.units;

            if (unitsForPeriod === undefined) {
                const durationMins = item.usageMinutes || (filter === 'daily' ? 60 : 1440);
                unitsForPeriod = (Math.abs(Number(item.meanPower || 0)) * (durationMins / 60)) / 1000;
            }

            switch (activeMetric) {
                case 'voltage': val = Number(item.meanVoltage || 0); break;
                case 'current': val = Number(item.meanCurrent || 0); break;
                case 'units': val = unitsForPeriod; break;
                case 'bill': val = calculateUsageCost(unitsForPeriod); break;
            }

            // Ensure valid number, and bump exactly 0 slightly up so the SVGs trace cleanly instead of disappearing
            if (isNaN(val) || !isFinite(val)) val = 0;
            // Guarantee a minimum non-zero height so the graph trace is structurally forced to render visible on layout 
            let finalVal = val;
            if (activeMetric === 'bill' && val < 0.2) finalVal = Math.max(0.2, val); else if (val === 0) finalVal = 0.05;

            // Create a label
            let labelText = '';
            const dt = item.date || item.createdAt;
            if (dt) {
                if (filter === 'daily') {
                    // Show hour if available
                    if (item.hour !== undefined) {
                        labelText = `${item.hour}:00`;
                    } else {
                        const d = new Date(dt);
                        if (!isNaN(d.getTime())) {
                            labelText = `${d.getHours()}:00`;
                        } else {
                            labelText = '';
                        }
                    }
                } else {
                    // Show short date
                    const d = new Date(dt);
                    if (!isNaN(d.getTime())) {
                        labelText = `${d.getDate()}/${d.getMonth() + 1}`;
                    } else if (typeof dt === 'string') {
                        const parts = dt.split('/');
                        if (parts.length >= 2) {
                            labelText = `${parts[0]}/${parts[1]}`; // DD/MM
                        }
                    }
                }
            }

            return {
                value: Number(finalVal.toFixed(3)), // Increased precision for small values
                label: labelText,
                labelTextStyle: {
                    color: Colors.textDim,
                    fontSize: 10,
                    width: 65,
                    textAlign: 'center' as const,
                    marginLeft: -30
                }
            };
        });

        // thin out labels so X axis is readable
        const mod = Math.ceil(chartData.length / 6);
        chartData.forEach((d, i) => {
            if (i % mod !== 0 && i !== chartData.length - 1 && i !== 0) {
                d.label = ''; // Hide middle labels but keep the spacing
            }
        });

        // Calculate maxValue for better scaling (Gifted Charts sometimes struggles with auto-scale of tiny units)
        const maxVal = Math.max(...chartData.map(d => d.value), 0);
        let maxValue = undefined;
        let stepValue = undefined;
        let noOfSections = 5;

        // Define sensible defaults per metric if values are too small or zero
        const minMaxValues = {
            voltage: 300,
            current: 5,
            units: 1,
            bill: 10
        };

        if (maxVal > 0) {
            maxValue = Math.max(maxVal * 1.2, minMaxValues[activeMetric]);
        } else {
            maxValue = minMaxValues[activeMetric];
        }

        stepValue = maxValue / noOfSections;

        return { chartData, color, title, maxValue, stepValue, noOfSections };
    }, [data, activeMetric, filter]);

    const [containerWidth, setContainerWidth] = useState(width - 30); // Dynamic width via onLayout

    if (!chartConfig.chartData.length) return null;

    // Mathematics to perfectly fit chart inside the screen padding
    const cardWidth = containerWidth;
    const yAxisWidth = 45;
    const rightPadding = 15;
    const initialSpacing = 20;

    // 'width' for gifted-charts is the area excluding the Y axis
    const chartAreaWidth = cardWidth - yAxisWidth - rightPadding;

    // Calculate spacing between points to perfectly fill the chart area
    // This ENSURES no horizontal overflow on mobile
    const spacing = chartConfig.chartData.length > 1
        ? (chartAreaWidth - initialSpacing) / (chartConfig.chartData.length - 1)
        : 0;

    return (
        <View style={styles.container} onLayout={(e) => setContainerWidth(e.nativeEvent.layout.width)}>
            <View style={styles.header}>
                <View style={[styles.legendDot, { backgroundColor: chartConfig.color, shadowColor: chartConfig.color }]} />
                <Text style={styles.title}>{chartConfig.title} </Text>
            </View>

            {/* User Friendly Axis Labels */}
            <Text style={styles.yAxisTitle}>▲ {activeMetric.toUpperCase()} ({chartConfig.title.match(/\(([^)]+)\)/)?.[1] || ''})</Text>

            <View style={{ marginLeft: 0, paddingRight: rightPadding }}>
                <LineChart
                    data={chartConfig.chartData}
                    height={220} // Increased height
                    width={chartAreaWidth}
                    spacing={spacing} // Dynamically stretches OR scrolls depending on point density
                    initialSpacing={initialSpacing}
                    thickness={4} // Thicker line
                    color={chartConfig.color}
                    hideDataPoints={true} // Hide the dotted artifacts on Y-axis
                    dataPointsColor={chartConfig.color}
                    dataPointsRadius={4} // Larger points
                    yAxisTextStyle={{ color: Colors.textDim, fontSize: 11 }}
                    xAxisLabelTextStyle={{ color: Colors.textDim, fontSize: 10 }}
                    yAxisColor={Colors.border}
                    xAxisColor={Colors.border}
                    yAxisThickness={1}
                    xAxisThickness={1}
                    yAxisLabelWidth={45}
                    noOfSections={chartConfig.noOfSections}
                    maxValue={chartConfig.maxValue}
                    stepValue={chartConfig.stepValue}
                    formatYLabel={(val: string) => {
                        const num = parseFloat(val);
                        if (isNaN(num)) return '0';
                        if (num === 0) return '0';
                        if (num < 1) return num.toFixed(2);
                        if (num < 10) return num.toFixed(1);
                        return Math.round(num).toString();
                    }}
                    rulesColor={Colors.border}
                    rulesType="solid"
                    curved
                    isAnimated
                    animateOnDataChange
                    areaChart
                    startFillColor={chartConfig.color}
                    startOpacity={0.2}
                    endOpacity={0}
                    pointerConfig={{
                        pointerStripColor: 'rgba(255,255,255,0.2)',
                        pointerStripWidth: 2,
                        radius: 6,
                        pointerLabelWidth: 50,
                        pointerLabelHeight: 20,
                        activatePointersOnLongPress: true,
                        autoAdjustPointerLabelPosition: true,
                        pointerLabelComponent: (items: any[]) => {
                            if (!items || !items.length) return null;
                            return (
                                <View style={styles.tooltip}>
                                    <Text style={styles.tooltipText}>
                                        {Number(items[0].value) < 1 ? items[0].value.toFixed(3) : items[0].value.toFixed(2)}
                                    </Text>
                                </View>
                            );
                        }
                    }}
                />
            </View>

            <Text style={styles.xAxisTitle}>TIME / DATE ➔</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        marginBottom: 20,
        alignItems: 'center',
        paddingVertical: 15,
        backgroundColor: Colors.surface,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: Colors.border,
        overflow: 'hidden',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 15,
        width: '100%',
    },
    title: {
        color: Colors.text,
        fontSize: 15,
        fontFamily: 'Ubuntu-Bold',
        letterSpacing: 0.5,
    },
    yAxisTitle: {
        color: Colors.textDim,
        fontSize: 10,
        fontFamily: 'Ubuntu-Bold',
        alignSelf: 'flex-start',
        marginLeft: 15,
        marginBottom: 5,
        zIndex: 10,
        letterSpacing: 1,
    },
    xAxisTitle: {
        color: Colors.textDim,
        fontSize: 10,
        fontFamily: 'Ubuntu-Bold',
        alignSelf: 'flex-end',
        marginRight: 40,
        marginTop: 5,
        letterSpacing: 1,
    },
    legendDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
        marginRight: 8,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 1,
        shadowRadius: 6,
        elevation: 4,
    },
    tooltip: {
        backgroundColor: Colors.surfaceLight,
        padding: 4,
        borderRadius: 4,
        borderWidth: 1,
        borderColor: Colors.border,
    },
    tooltipText: {
        color: Colors.text,
        fontSize: 10,
        fontFamily: 'Ubuntu-Bold',
    }
});
