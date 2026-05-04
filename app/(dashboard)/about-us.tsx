import { useRouter } from 'expo-router';
import { Cpu, Globe, Info, Mail, MessageSquare, ShieldCheck, Zap } from 'lucide-react-native';
import React, { useRef } from 'react';
import { Animated, Image, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { Colors } from '../../constants/Colors';

export default function AboutUsScreen() {
    const { width, height } = useWindowDimensions();
    const scrollY = useRef(new Animated.Value(0)).current;
    const router = useRouter();

    const renderHeader = () => {
        const logoScale = scrollY.interpolate({
            inputRange: [0, 200],
            outputRange: [1, 0.8],
            extrapolate: 'clamp',
        });

        const headerOpacity = scrollY.interpolate({
            inputRange: [0, 300],
            outputRange: [1, 0],
            extrapolate: 'clamp',
        });

        return (
            <Animated.View style={[styles.heroSection, { height: height * 0.7, opacity: headerOpacity }]}>
                <Animated.View style={{ transform: [{ scale: logoScale }], alignItems: 'center' }}>
                    <Image
                        source={require('../../assets/logo.png')}
                        style={styles.heroLogo}
                        resizeMode="contain"
                    />
                    <Text style={styles.heroTitle}>SHIVORTEX</Text>
                    <View style={styles.heroBadge}>
                        <Text style={styles.heroBadgeText}>AI POWERED IOT</Text>
                    </View>
                </Animated.View>
            </Animated.View>
        );
    };

    const GlassCard = ({ title, content, icon: Icon, color }: any) => (
        <View style={styles.glassCard}>
            <View style={styles.cardHeader}>
                <View style={[styles.iconBox, { backgroundColor: color + '20' }]}>
                    <Icon size={22} color={color} />
                </View>
                <Text style={styles.cardTitle}>{title}</Text>
            </View>
            <Text style={styles.cardContent}>{content}</Text>
        </View>
    );

    return (
        <View style={styles.container}>


            <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.4)' }]} />

            <Animated.ScrollView
                style={styles.scrollView}
                onScroll={Animated.event(
                    [{ nativeEvent: { contentOffset: { y: scrollY } } }],
                    { useNativeDriver: true }
                )}
                scrollEventThrottle={16}
                showsVerticalScrollIndicator={false}
            >
                {renderHeader()}

                <View style={styles.content}>
                    {/* Mission Section */}
                    <GlassCard
                        icon={Info}
                        color={Colors.primary}
                        title="Our Mission"
                        content="Shivortex is dedicated to democratizing electrical intelligence. Our AI-driven IoT ecosystem translates complex power harmonics into actionable safety insights, ensuring every home and industry operates with maximum transparency and zero risk."
                    />

                    {/* Stats Grid */}
                    <View style={styles.statsGrid}>
                        <View style={styles.statItem}>
                            <View style={styles.statIconBox}>
                                <Cpu size={20} color={Colors.voltage} />
                            </View>
                            <Text style={styles.statValue}>V3.2</Text>
                            <Text style={styles.statLabel}>CHIPSET</Text>
                        </View>
                        <View style={styles.statItem}>
                            <View style={styles.statIconBox}>
                                <ShieldCheck size={20} color={Colors.power} />
                            </View>
                            <Text style={styles.statValue}>100%</Text>
                            <Text style={styles.statLabel}>SECURE</Text>
                        </View>
                        <View style={styles.statItem}>
                            <View style={styles.statIconBox}>
                                <Zap size={20} color={Colors.current} />
                            </View>
                            <Text style={styles.statValue}>50HZ</Text>
                            <Text style={styles.statLabel}>POLLING</Text>
                        </View>
                    </View>

                    {/* Technology Section */}
                    <GlassCard
                        icon={Zap}
                        color={Colors.primary}
                        title="Hyper-Accuracy"
                        content="Utilizing high-frequency sampling (50Hz), Shivortex detects even the most subtle voltage sags and surges that standard meters miss. Our localized AI models learn your usage patterns to predict monthly costs with over 95% accuracy."
                    />

                    {/* Contact/Connect Section */}
                    <View style={styles.footer}>
                        <Text style={styles.footerHeading}>STAY CONNECTED</Text>
                        <View style={styles.socialRow}>
                            <TouchableOpacity style={styles.socialBtn} onPress={() => router.push('/contact-us')}>
                                <Mail size={20} color="#fff" />
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.socialBtn} onPress={() => router.push('/contact-us')}>
                                <Globe size={20} color="#fff" />
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.socialBtn} onPress={() => router.push('/contact-us')}>
                                <MessageSquare size={20} color="#fff" />
                            </TouchableOpacity>
                        </View>
                        <Text style={styles.copyright}>© 2026 SHIVORTEX IOT SYSTEMS</Text>
                    </View>
                </View>
            </Animated.ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#000',
    },
    scrollView: {
        flex: 1,
    },
    heroSection: {
        justifyContent: 'center',
        alignItems: 'center',
    },
    heroLogo: {
        width: 140,
        height: 140,
        marginBottom: 20,
    },
    heroTitle: {
        fontSize: 42,
        fontFamily: 'Ubuntu-Bold',
        color: '#fff',
        letterSpacing: 8,
        textAlign: 'center',
    },
    heroBadge: {
        backgroundColor: Colors.primary + '20',
        paddingHorizontal: 15,
        paddingVertical: 6,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: Colors.primary + '40',
        marginTop: 15,
    },
    heroBadgeText: {
        color: Colors.primary,
        fontSize: 12,
        fontFamily: 'Ubuntu-Bold',
        letterSpacing: 2,
    },
    content: {
        paddingHorizontal: 20,
        paddingBottom: 40,
    },
    glassCard: {
        backgroundColor: 'rgba(20, 20, 20, 0.7)',
        borderRadius: 24,
        padding: 24,
        marginBottom: 20,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.1)',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.3,
        shadowRadius: 20,
        elevation: 5,
    },
    cardHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 15,
    },
    iconBox: {
        width: 44,
        height: 44,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 15,
    },
    cardTitle: {
        fontSize: 18,
        fontFamily: 'Ubuntu-Bold',
        color: '#fff',
        letterSpacing: 0.5,
    },
    cardContent: {
        fontSize: 14,
        lineHeight: 24,
        color: '#CBD5E1',
        fontFamily: 'Ubuntu-Regular',
    },
    statsGrid: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 20,
    },
    statItem: {
        width: '31%',
        backgroundColor: 'rgba(20, 20, 20, 0.7)',
        borderRadius: 20,
        padding: 15,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.05)',
    },
    statIconBox: {
        marginBottom: 8,
    },
    statValue: {
        fontSize: 18,
        fontFamily: 'Ubuntu-Bold',
        color: '#fff',
    },
    statLabel: {
        fontSize: 9,
        fontFamily: 'Ubuntu-Bold',
        color: '#64748B',
        marginTop: 2,
        letterSpacing: 1,
    },
    footer: {
        marginTop: 40,
        alignItems: 'center',
        paddingVertical: 20,
    },
    footerHeading: {
        fontSize: 12,
        fontFamily: 'Ubuntu-Bold',
        color: '#64748B',
        letterSpacing: 3,
        marginBottom: 20,
    },
    socialRow: {
        flexDirection: 'row',
        gap: 20,
        marginBottom: 30,
    },
    socialBtn: {
        width: 50,
        height: 50,
        borderRadius: 25,
        backgroundColor: 'rgba(255, 255, 255, 0.05)',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.1)',
    },
    copyright: {
        fontSize: 10,
        color: '#475569',
        fontFamily: 'Ubuntu-Medium',
        letterSpacing: 1,
    },
});
