import { useFocusEffect } from '@react-navigation/native';
import { ChevronRight, Cpu, Smartphone, Star, Trash2, Users, Zap } from 'lucide-react-native';
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import Toast from 'react-native-toast-message';
import { Colors } from '../../constants/Colors';
import { useDevices } from '../../context/DeviceContext';
import { useLoading } from '../../context/LoadingContext';

export default function SwitchDeviceScreen() {
    const { width } = useWindowDimensions();
    const { ownedDevices, sharedDevices, currentDeviceId, updateCurrentDeviceId, refreshDevices, disownDevice } = useDevices();
    const [unlinking, setUnlinking] = useState<string | null>(null);
    const { startLoading, stopLoading } = useLoading();

    useFocusEffect(
        useCallback(() => {
            refreshDevices();
        }, [refreshDevices])
    );

    const handleUnlinkDevice = async (deviceId: string) => {
        Alert.alert(
            `Unlink Device`,
            `Are you sure you want to delete this device? This will release ownership, allowing others to register it.`,
            [
                { text: `Cancel`, style: `cancel` },
                {
                    text: `Delete`,
                    style: `destructive`,
                    onPress: async () => {
                        startLoading();
                        try {
                            await disownDevice(deviceId);
                            Toast.show({ type: 'success', text1: 'Success', text2: 'Device unlinked successfully.' });
                        } catch (error) {

                            Toast.show({ type: 'error', text1: 'Error', text2: 'Failed to unlink device.' });
                        } finally {
                            setUnlinking(null);
                            stopLoading();
                        }
                    }
                }
            ]
        );
    };

    const renderDevice = (device: any, isOwner: boolean) => (
        <TouchableOpacity
            key={device.deviceId}
            style={[
                styles.deviceCard,
                currentDeviceId === device.deviceId && styles.activeCard
            ]}
            onPress={async () => {
                startLoading();
                await updateCurrentDeviceId(device.deviceId);
                setTimeout(stopLoading, 500);
            }}
        >
            <View style={styles.deviceIconContainer}>
                {isOwner ? (
                    <Smartphone size={24} color={currentDeviceId === device.deviceId ? Colors.primary : Colors.textDim} />
                ) : (
                    <Users size={24} color={currentDeviceId === device.deviceId ? Colors.secondary : Colors.textDim} />
                )}
            </View>
            <View style={styles.deviceInfo}>
                <Text style={styles.deviceName}>
                    {isOwner ? 'My Device' : 'Shared Device'}
                </Text>
                <Text style={[styles.deviceIdText, { fontSize: width > 400 ? 13 : 11 }]}>{device.deviceId}</Text>
            </View>

            {isOwner && (
                <TouchableOpacity
                    style={styles.deleteButton}
                    onPress={() => handleUnlinkDevice(device.deviceId)}
                    disabled={unlinking === device.deviceId}
                >
                    {unlinking === device.deviceId ? (
                        <ActivityIndicator size="small" color={Colors.error} />
                    ) : (
                        <Trash2 size={20} color={Colors.error} opacity={0.7} />
                    )}
                </TouchableOpacity>
            )}

            {currentDeviceId === device.deviceId && (
                <View style={[styles.activeBadge, { paddingHorizontal: width > 400 ? 10 : 6 }]}>
                    <Text style={[styles.activeBadgeText, { fontSize: width > 400 ? 10 : 8 }]}>ACTIVE</Text>
                </View>
            )}
            <ChevronRight size={20} color={Colors.border} />
        </TouchableOpacity>
    );

    return (
        <ScrollView style={styles.container} contentContainerStyle={styles.content}>
            <View style={styles.header}>
                <Cpu size={width > 400 ? 40 : 30} color={Colors.primary} />
                <Text style={styles.modalTitle}>Switch Active Device</Text>
                <Text style={styles.modalSubtitle}>Your current selection is {currentDeviceId}</Text>
            </View>

            <View style={styles.section}>
                <View style={styles.sectionHeader}>
                    <Star size={18} color={Colors.primary} />
                    <Text style={styles.sectionTitle}>OWNED DEVICES</Text>
                </View>
                {ownedDevices.length > 0 ? (
                    ownedDevices.map(d => renderDevice(d, true))
                ) : (
                    <View style={styles.emptyBox}>
                        <Text style={styles.emptyText}>No devices owned yet.</Text>
                    </View>
                )}
            </View>

            <View style={styles.section}>
                <View style={styles.sectionHeader}>
                    <Zap size={18} color={Colors.secondary} />
                    <Text style={styles.sectionTitle}>SHARED WITH ME</Text>
                </View>
                {sharedDevices.length > 0 ? (
                    sharedDevices.map(d => renderDevice(d, false))
                ) : (
                    <View style={styles.emptyBox}>
                        <Text style={styles.emptyText}>No shared devices available.</Text>
                    </View>
                )}
            </View>

            <View style={styles.footerInfo}>
                <Text style={styles.footerNote}>
                    {"To add more devices, use the \"Add Device\" option from the side menu."}
                </Text>
            </View>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: Colors.background,
    },
    content: {
        padding: 20,
        paddingBottom: 40,
    },
    header: {
        alignItems: 'center',
        marginBottom: 30,
        marginTop: 20,
    },
    modalTitle: {
        fontSize: 24,
        fontWeight: 'bold',
        color: Colors.text,
        marginTop: 15,
    },
    modalSubtitle: {
        color: Colors.textDim,
        marginTop: 5,
        fontSize: 14,
    },
    section: {
        marginBottom: 30,
    },
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 15,
        paddingHorizontal: 5,
    },
    sectionTitle: {
        color: Colors.textDim,
        fontWeight: 'bold',
        marginLeft: 8,
        letterSpacing: 1,
        fontSize: 12,
    },
    deviceCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: Colors.surface,
        padding: 15,
        borderRadius: 12,
        marginBottom: 10,
        borderWidth: 1,
        borderColor: Colors.border,
    },
    activeCard: {
        borderColor: Colors.primary + '88',
        backgroundColor: Colors.surfaceLight,
    },
    deviceIconContainer: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: Colors.surfaceLight,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 15,
    },
    deviceInfo: {
        flex: 1,
    },
    deviceName: {
        color: Colors.text,
        fontWeight: 'bold',
        fontSize: 16,
    },
    deviceIdText: {
        color: Colors.textDim,
        marginTop: 4,
    },
    deleteButton: {
        padding: 10,
        marginRight: 5,
    },
    activeBadge: {
        backgroundColor: Colors.primary + '33',
        paddingVertical: 4,
        borderRadius: 4,
        marginRight: 10,
    },
    activeBadgeText: {
        color: Colors.primary,
        fontWeight: 'bold',
    },
    emptyBox: {
        padding: 20,
        alignItems: 'center',
        backgroundColor: Colors.surface,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: Colors.border,
        borderStyle: 'dashed',
    },
    emptyText: {
        color: Colors.textDim,
        fontStyle: 'italic',
    },
    footerInfo: {
        alignItems: 'center',
        marginTop: 20,
    },
    footerNote: {
        color: Colors.textDim,
        fontSize: 12,
        textAlign: 'center',
    }
});
