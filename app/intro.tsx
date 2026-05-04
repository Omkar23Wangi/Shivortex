import { useAuth } from '@clerk/expo';
import { ResizeMode, Video } from 'expo-av';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { Colors } from '../constants/Colors';

export default function IntroScreen() {
    const { width, height } = useWindowDimensions();
    const [showLogin, setShowLogin] = useState(false);
    const router = useRouter();

    const { isSignedIn } = useAuth();


    // Absolute Precision Calculations for 1080x1920 (9:16)
    const videoAspectRatio = 9 / 16;
    let vWidth = width;
    let vHeight = width / videoAspectRatio;

    if (vHeight > height) {
        vHeight = height;
        vWidth = height * videoAspectRatio;
    }

    useEffect(() => {
        const timer = setTimeout(() => {
            setShowLogin(true);
        }, 2000);
        return () => clearTimeout(timer);
    }, []);

    const handleLoginPress = () => {
        router.push('/login');
    };

    const handleDashboardPress = () => {
        router.replace('/(dashboard)/home');
    };

    return (
        <View style={styles.container}>
            <View style={styles.videoWrapper}>
                <Video
                    key={`video - ${vWidth} -${vHeight} `} // Forces re-init if screen size changes
                    source={require('../assets/mobg.mp4')}
                    style={{ width: vWidth, height: vHeight }}
                    resizeMode={ResizeMode.CONTAIN}
                    isLooping
                    shouldPlay
                    isMuted
                    useNativeControls={false}
                    onError={(e: any) => { }}
                />
            </View>

            <View style={styles.overlay}>
                {showLogin && (
                    <>
                        {isSignedIn ? (
                            <TouchableOpacity style={styles.button} onPress={handleDashboardPress}>
                                <LinearGradient colors={Colors.gradient} style={styles.buttonGradient}>
                                    <Text style={styles.buttonText}>Launch App</Text>
                                </LinearGradient>
                            </TouchableOpacity>
                        ) : (
                            <TouchableOpacity style={styles.button} onPress={handleLoginPress}>
                                <LinearGradient colors={Colors.gradient} style={styles.buttonGradient}>
                                    <Text style={styles.buttonText}>Get Started</Text>
                                </LinearGradient>
                            </TouchableOpacity>
                        )}
                    </>
                )}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#000',
    },
    videoWrapper: {
        ...StyleSheet.absoluteFillObject,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#000',
    },
    video: {
        height: '100%',
        width: '100%',

    },
    overlay: {
        position: 'absolute',
        bottom: 60,
        left: 0,
        right: 0,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'transparent',
    },
    button: {
        width: 220,
        height: 56,
        borderRadius: 28,
        overflow: 'hidden',
        elevation: 10,
        shadowColor: Colors.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.5,
        shadowRadius: 10,
    },
    buttonGradient: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    buttonText: {
        color: '#000',
        fontSize: 18,
        fontFamily: 'Ubuntu-Bold',
        letterSpacing: 1.5,
        textTransform: 'uppercase',
    },
});
