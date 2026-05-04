import { Audio, InterruptionModeAndroid, InterruptionModeIOS } from 'expo-av';
import { LinearGradient } from 'expo-linear-gradient';
import { AlertTriangle, Divide, Info, Skull, Zap } from 'lucide-react-native';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Modal, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';

interface CriticalAlertProps {
    visible: boolean;
    onMute: () => void;
}

const TriangleGrid = () => {
    const { width, height } = useWindowDimensions();
    const triangles = useMemo(() => [...Array(40)].map((_, i) => ({
        id: i,
        top: Math.random() * height,
        left: Math.random() * width,
        opacity: 0.04 + Math.random() * 0.08,
        rotate: `${Math.random() * 360}deg`,
        scale: 0.4 + Math.random() * 1,
    })), [width, height]);

    return (
        <View style={StyleSheet.absoluteFill}>
            {triangles.map((t) => (
                <View
                    key={t.id}
                    style={[
                        styles.triangle,
                        {
                            top: t.top,
                            left: t.left,
                            opacity: t.opacity,
                            transform: [{ rotate: t.rotate }, { scale: t.scale }],
                        }
                    ]}
                />
            ))}
        </View>
    );
};

const HazardStripes = ({ width: stripeWidth }: { width: number }) => {
    const stripeCount = Math.ceil(stripeWidth / 18) + 2;
    return (
        <View style={[styles.hazardContainer, { width: stripeWidth }]}>
            <View style={styles.stripeRow}>
                {[...Array(stripeCount)].map((_, i) => (
                    <View key={i} style={styles.stripe} />
                ))}
            </View>
        </View>
    );
};

export const CriticalAlert: React.FC<CriticalAlertProps> = ({ visible, onMute }) => {
    const { width } = useWindowDimensions();
    const [sound, setSound] = useState<Audio.Sound | null>(null);
    const [isMuted, setIsMuted] = useState(false);
    const pulseAnim = useRef(new Animated.Value(1)).current;

    useEffect(() => {
        setIsMuted(false);
    }, [visible]);

    // Direct Audio Lifecycle: Load when needed, play when visible
    useEffect(() => {
        let isMounted = true;
        let localSound: Audio.Sound | null = null;

        const setupAudio = async () => {
            try {
                // Ensure audio mode is set up (only needs to happen once generally, but keeps it safe here)
                await Audio.setAudioModeAsync({
                    playsInSilentModeIOS: true,
                    shouldDuckAndroid: true,
                    staysActiveInBackground: true,
                    allowsRecordingIOS: false,
                    interruptionModeIOS: InterruptionModeIOS.DuckOthers,
                    interruptionModeAndroid: InterruptionModeAndroid.DuckOthers,
                });

                const { sound: newSound } = await Audio.Sound.createAsync(
                    require('../assets/siren.wav'),
                    { shouldPlay: !isMuted, isLooping: true, volume: 1.0 }
                );

                localSound = newSound;
                if (isMounted) setSound(newSound);
            } catch (e) {
                // Error handled silently
            }
        };

        if (visible) {
            setupAudio();
            startPulse();
        } else {
            cleanupAudio();
        }

        return () => {
            isMounted = false;
            cleanupAudio();
        };

        async function cleanupAudio() {
            pulseAnim.stopAnimation();
            if (localSound) {
                try {
                    await localSound.stopAsync();
                    await localSound.unloadAsync();
                } catch (e) { }
                localSound = null;
            }
            if (isMounted) setSound(null);
        }
    }, [visible]);

    // Handle Mute logic separately for responsiveness
    useEffect(() => {
        if (sound) {
            if (isMuted) {
                sound.stopAsync();
            } else if (visible) {
                sound.playAsync();
            }
        }
    }, [isMuted, sound, visible]);

    const handleMute = () => {
        setIsMuted(!isMuted);
        onMute();
    };

    const startPulse = () => {
        Animated.loop(
            Animated.sequence([
                Animated.timing(pulseAnim, {
                    toValue: 1.06,
                    duration: 500,
                    useNativeDriver: true,
                }),
                Animated.timing(pulseAnim, {
                    toValue: 1,
                    duration: 500,
                    useNativeDriver: true,
                }),
            ])
        ).start();
    };

    // Responsive Tweak: Smaller font to prevent any logical overflow
    const isSmall = width < 360;
    const attentionSize = isSmall ? 38 : 46;

    if (!visible) return null;

    return (
        <Modal transparent visible={visible} animationType="fade">
            <View style={styles.overlay}>
                <TriangleGrid />

                <LinearGradient
                    colors={['transparent', 'rgba(255, 0, 0, 0.25)', 'transparent']}
                    style={styles.vignette}
                />

                <View style={[styles.content, { width: width - 20 }]}>
                    {/* Header Decor */}
                    <View style={styles.headerFrame}>
                        <View style={styles.cornerL} />
                        <View style={styles.line} />
                        <View style={styles.cornerR} />
                    </View>

                    {/* Central Icon */}
                    <Animated.View style={[styles.boxContainer, { transform: [{ scale: pulseAnim }] }]}>
                        <View style={styles.outerSquare}>
                            <View style={styles.innerSquare}>
                                <AlertTriangle size={70} color="#FF0000" strokeWidth={2.5} />
                            </View>
                        </View>
                    </Animated.View>

                    {/* Attention and Hazard Stripes */}
                    <View style={styles.labelContainer}>
                        <HazardStripes width={width * 0.85} />
                        <Text
                            style={[styles.attentionText, { fontSize: attentionSize }]}
                            numberOfLines={1}
                            adjustsFontSizeToFit
                            minimumFontScale={0.5}
                        >
                            ATTENTION
                        </Text>
                        <HazardStripes width={width * 0.85} />
                        <Text style={styles.problemText}>ANOMALY DETECTED IN ENERGY FLOW</Text>
                    </View>

                    {/* Industrial Footer Status */}
                    <View style={styles.statusRow}>
                        <View style={styles.statusBox}><Info size={16} color="#FF0000" /></View>
                        <View style={styles.statusBox}><Divide size={16} color="#FF0000" /></View>
                        <View style={styles.statusBox}><Zap size={16} color="#FF0000" /></View>
                        <View style={styles.statusBox}><Skull size={16} color="#FF0000" /></View>
                    </View>

                    {/* Mute Control */}
                    <View style={styles.controls}>
                        <TouchableOpacity style={styles.muteBtn} onPress={handleMute} activeOpacity={0.7}>
                            <Text style={styles.muteBtnText}>{isMuted ? "UNMUTE SIREN" : "MUTE SIREN"}</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: '#060000',
        justifyContent: 'center',
        alignItems: 'center',
    },
    vignette: {
        ...StyleSheet.absoluteFillObject,
    },
    triangle: {
        position: 'absolute',
        width: 0,
        height: 0,
        backgroundColor: 'transparent',
        borderStyle: 'solid',
        borderLeftWidth: 8,
        borderRightWidth: 8,
        borderBottomWidth: 14,
        borderLeftColor: 'transparent',
        borderRightColor: 'transparent',
        borderBottomColor: '#CC0000',
    },
    content: {
        alignItems: 'center',
    },
    headerFrame: {
        flexDirection: 'row',
        alignItems: 'center',
        width: '70%',
        marginBottom: 40,
    },
    line: {
        flex: 1,
        height: 1,
        backgroundColor: '#FF0000',
        marginHorizontal: 10,
    },
    cornerL: { width: 10, height: 10, borderLeftWidth: 2, borderTopWidth: 2, borderColor: '#FF0000' },
    cornerR: { width: 10, height: 10, borderRightWidth: 2, borderTopWidth: 2, borderColor: '#FF0000' },
    boxContainer: {
        marginBottom: 35,
    },
    outerSquare: {
        width: 140,
        height: 140,
        borderWidth: 1,
        borderColor: 'rgba(255, 0, 0, 0.5)',
        borderRadius: 22,
        padding: 8,
        justifyContent: 'center',
        alignItems: 'center',
    },
    innerSquare: {
        width: '100%',
        height: '100%',
        borderWidth: 3.5,
        borderColor: '#FF0000',
        borderRadius: 14,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'rgba(255, 0, 0, 0.08)',
    },
    labelContainer: {
        alignItems: 'center',
        width: '100%',
    },
    attentionText: {
        color: '#FF0000',
        fontFamily: 'Ubuntu-Bold',
        letterSpacing: 3,
        marginVertical: 10,
        textAlign: 'center',
        width: '100%',
    },
    problemText: {
        color: '#FF0000',
        fontSize: 10,
        fontFamily: 'Ubuntu-Medium',
        letterSpacing: 1.5,
        marginTop: 15,
        opacity: 0.6,
        textAlign: 'center',
    },
    hazardContainer: {
        height: 4,
        overflow: 'hidden',
    },
    stripeRow: {
        flexDirection: 'row',
    },
    stripe: {
        width: 10,
        height: 8,
        backgroundColor: '#FF0000',
        marginRight: 10,
        transform: [{ skewX: '-45deg' }],
    },
    controls: {
        marginTop: 50,
        width: '100%',
        alignItems: 'center',
    },
    muteBtn: {
        borderWidth: 1.5,
        borderColor: '#FF0000',
        paddingVertical: 12,
        paddingHorizontal: 25,
        borderRadius: 4,
        backgroundColor: 'rgba(255, 0, 0, 0.1)',
    },
    muteBtnText: {
        color: '#FF0000',
        fontSize: 13,
        fontFamily: 'Ubuntu-Bold',
        letterSpacing: 1.5,
    },
    statusRow: {
        flexDirection: 'row',
        marginTop: 40,
        gap: 12,
    },
    statusBox: {
        borderWidth: 1,
        borderColor: 'rgba(255, 0, 0, 0.3)',
        padding: 8,
        borderRadius: 4,
    }
});
