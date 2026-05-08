import { useAuth, useSSO } from '@clerk/expo';
import * as AuthSession from 'expo-auth-session';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from "expo-router";
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, Platform, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from "react-native";
import Toast from 'react-native-toast-message';
import { Colors } from '../constants/Colors';

WebBrowser.maybeCompleteAuthSession();

function useWarmUpBrowser() {
    useEffect(() => {
        // Warm up the android browser to improve UX (native only)
        // https://docs.expo.dev/guides/authentication/#improving-user-experience
        if (Platform.OS !== 'web') {
            void WebBrowser.warmUpAsync();
        }
        return () => {
            if (Platform.OS !== 'web') {
                void WebBrowser.coolDownAsync();
            }
        };
    }, []);
}

export default function LoginScreen() {
    const { width, height } = useWindowDimensions();
    const { startSSOFlow } = useSSO();
    const { isSignedIn } = useAuth();
    const router = useRouter();
    const [loading, setLoading] = useState(false);

    useWarmUpBrowser();

    useEffect(() => {
        if (isSignedIn) {
            router.replace('/(dashboard)/home');
        }
    }, [isSignedIn]);

    const onLoginPress = useCallback(async () => {
        setLoading(true);
        try {
            const redirectUrl = Platform.OS === 'web'
                ? window.location.origin + '/home'
                : Linking.createURL('/home', { scheme: 'shivortex' });
            const { createdSessionId, setActive } = await startSSOFlow({
                strategy: 'oauth_google',
                redirectUrl,
            });

            if (createdSessionId && setActive) {
                await setActive({ session: createdSessionId });
            }
        } catch (err: any) {
            Toast.show({
                type: 'error',
                text1: 'Sign in failed',
                text2: err.errors?.[0]?.longMessage || "An error occurred during login. Please try again.",
            });
        } finally {
            setLoading(false);
        }
    }, [startSSOFlow]);


    const logoSize = width * 0.20;

    if (isSignedIn) {
        return (
            <View style={{ flex: 1, backgroundColor: '#000', justifyContent: 'center', alignItems: 'center' }}>
                <ActivityIndicator size="large" color={Colors.primary} />
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <LinearGradient
                colors={['#000', '#000000ff', '#000']}
                style={styles.gradient}
            >
                <View style={[styles.content, { paddingHorizontal: width * 0.1 }]}>

                    <Image
                        source={require('../assets/logo.png')}
                        style={{ width: logoSize, height: logoSize, marginBottom: 15, alignSelf: 'center' }}
                        resizeMode="contain"
                    />

                    <Text style={[styles.tagline2, { marginBottom: height * 0.05 }]}>SHIVORTEX</Text>
                    <Text style={[styles.tagline, { marginBottom: height * 0.08 }]}>Smart Hyper-Integrated Voltage Observation & Real-Time Transmission Exchange</Text>


                    <Text style={[styles.tagline, { marginBottom: height * 0.08 }]}>The Future of Power Monitoring</Text>

                    <TouchableOpacity
                        style={[styles.googleButton, { width: width * 0.8 }, loading && styles.disabledButton]}
                        onPress={onLoginPress}
                        disabled={loading}
                    >
                        <LinearGradient
                            colors={['#fff', '#f0f0f0']}
                            style={styles.googleBtnGradient}
                        >
                            {loading ? (
                                <ActivityIndicator color={Colors.background} />
                            ) : (
                                <View style={styles.googleContent}>
                                    <Image
                                        source={require('../assets/google.png')}
                                        style={styles.googleIcon}
                                        resizeMode="contain"
                                    />
                                    <Text style={styles.googleButtonText}>Continue with Google</Text>
                                </View>
                            )}
                        </LinearGradient>
                    </TouchableOpacity>

                    <Text style={styles.footerNote}>
                        By continuing, you agree to our Terms and Privacy Policy.
                    </Text>
                </View>
            </LinearGradient>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#000',
    },
    gradient: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    content: {
        width: '100%',
        alignItems: 'center',
    },
    logoContainer: {
        alignItems: 'center',
        marginBottom: 10,
    },
    logo: {
        fontFamily: 'Ubuntu-Bold',
        color: '#fff',
        letterSpacing: 4,
        paddingHorizontal: 10,
        backgroundColor: 'transparent',
    },
    underline: {
        height: 4,
        backgroundColor: Colors.secondary,
        marginTop: 5,
        borderRadius: 2,
    },
    tagline: {
        fontSize: 12,
        color: Colors.textDim,
        fontFamily: 'Ubuntu-Regular',
        letterSpacing: 2,
        textTransform: 'uppercase',
        textAlign: 'center',
    },
    tagline2: {
        fontSize: 15,
        color: Colors.textDim,
        fontFamily: 'Ubuntu-Bold',
        letterSpacing: 2,
        textTransform: 'uppercase',
        textAlign: 'center',
    },
    googleButton: {
        height: 60,
        borderRadius: 16,
        overflow: 'hidden',
        elevation: 10,
        shadowColor: Colors.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 10,
        marginBottom: 40,
    },
    disabledButton: {
        opacity: 0.8,
    },
    googleBtnGradient: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    googleContent: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
    },
    googleIcon: {
        width: 24,
        height: 24,
        marginRight: 12,
    },
    googleButtonText: {
        color: '#000',
        fontSize: 16,
        fontFamily: 'Ubuntu-Bold',
        letterSpacing: 0.5,
    },
    footerNote: {
        fontSize: 11,
        color: Colors.textDim,
        fontFamily: 'Ubuntu-Regular',
        textAlign: 'center',
        opacity: 0.6,
    },
});
