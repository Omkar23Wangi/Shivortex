import { useAuth, useUser } from '@clerk/expo';

import { DrawerContentScrollView, DrawerItem, DrawerItemList } from '@react-navigation/drawer';
import { DrawerActions } from '@react-navigation/native';
import { Redirect, useNavigation } from 'expo-router';
import { Drawer } from 'expo-router/drawer';
import { BarChart2, Home, Info, LayoutGrid, LogOut, Mail, PhoneCall, PlusCircle, Repeat, Users } from 'lucide-react-native';
import React, { useEffect } from 'react';
import { ActivityIndicator, Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Colors } from '../../constants/Colors';
import { DeviceProvider, useDevices } from '../../context/DeviceContext';
import { db } from '../../db';
import { users } from '../../db/schema';

function StatusIndicator() {
    const { isOnline, currentDeviceId } = useDevices();
    if (!currentDeviceId) return null;

    return (
        <View style={[styles.statusBadge, { backgroundColor: isOnline ? Colors.success + '22' : Colors.error + '22' }]}>
            <View style={[styles.statusDot, { backgroundColor: isOnline ? Colors.success : Colors.error }]} />
            <Text style={[styles.statusText, { color: isOnline ? Colors.success : Colors.error }]}>
                {isOnline ? 'LIVE' : 'OFFLINE'}
            </Text>
        </View>
    );
}

function CustomDrawerContent(props: any) {
    const { user, isLoaded } = useUser();
    const { signOut } = useAuth();

    if (!isLoaded) return null;

    const handleSignOut = async () => {
        try {
            await signOut();
        } catch (error) {

        }
    };

    return (
        <View style={{ flex: 1, backgroundColor: Colors.background }}>
            <DrawerContentScrollView {...props} contentContainerStyle={styles.drawerContent}>


                <Image
                    source={require('../../assets/logo.png')}
                    style={{ width: 80, height: 80, marginVertical: 20, alignSelf: 'center' }}
                    resizeMode="contain"
                />


                <DrawerItemList {...props} />
            </DrawerContentScrollView>

            <View style={styles.footer}>
                <View style={styles.footerUserRow}>
                    {user?.imageUrl ? (
                        <Image source={{ uri: user.imageUrl }} style={styles.userAvatar} />
                    ) : (
                        <View style={styles.userAvatarFallback}>
                            <Text style={styles.avatarInitial}>{user?.firstName?.[0] || 'U'}</Text>
                        </View>
                    )}
                    <View style={styles.footerUserInfo}>
                        <Text style={styles.footerUserName}>{user?.fullName || 'User'}</Text>
                        <Text style={styles.footerUserEmail}>{user?.primaryEmailAddress?.emailAddress}</Text>
                    </View>
                </View>
                <DrawerItem
                    label="Sign Out"
                    onPress={handleSignOut}
                    icon={({ color, size }: { color: string, size: number }) => <LogOut color={color} size={size} />}
                    labelStyle={styles.footerLabel}
                    inactiveTintColor={Colors.textDim}
                />
            </View>
        </View>
    );
}


export default function DashboardLayout() {
    const { isLoaded, isSignedIn } = useAuth();
    const { user } = useUser();
    const navigation = useNavigation();

    useEffect(() => {
        if (!isLoaded || !isSignedIn || !user) return;
        const syncUser = async () => {
            try {
                await db.insert(users)
                    .values({
                        clerk_id: user.id,
                        email: user.primaryEmailAddress?.emailAddress || '',
                        name: user.fullName || '',
                        avatar_url: user.imageUrl || '',
                    })
                    .onConflictDoUpdate({
                        target: users.clerk_id,
                        set: {
                            email: user.primaryEmailAddress?.emailAddress || '',
                            name: user.fullName || '',
                            avatar_url: user.imageUrl || '',
                        },
                    });
            } catch (error) {

            }
        };
        syncUser();
    }, [isLoaded, isSignedIn, user?.id]);

    if (!isLoaded) {
        return (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.background }}>
                <ActivityIndicator size="large" color={Colors.primary} />
            </View>
        );
    }

    if (!isSignedIn) {
        return <Redirect href="/login" />;
    }

    return (
        <DeviceProvider>
            <Drawer
                drawerContent={(props: any) => <CustomDrawerContent {...props} />}
                screenOptions={({ navigation }: any) => ({
                    headerShown: true,
                    headerStyle: {
                        backgroundColor: Colors.background,
                        elevation: 0,
                        shadowOpacity: 0,
                        borderBottomWidth: 1,
                        borderBottomColor: Colors.border,
                    },
                    headerTintColor: Colors.text,
                    headerLeft: () => (
                        <TouchableOpacity
                            onPress={() => navigation.dispatch(DrawerActions.toggleDrawer())}
                            style={{ marginLeft: 20, marginRight: 20 }}
                        >
                            <LayoutGrid size={24} color={Colors.text} />
                        </TouchableOpacity>
                    ),
                    drawerStyle: {
                        backgroundColor: Colors.background,
                        width: 280,
                    },
                    drawerActiveBackgroundColor: Colors.surface,
                    drawerActiveTintColor: Colors.primary,
                    drawerInactiveTintColor: Colors.textDim,
                    drawerLabelStyle: {
                        fontWeight: '600',
                    },
                    headerRight: () => <StatusIndicator />,
                })}
            >
                <Drawer.Screen
                    name="home"
                    options={{
                        drawerLabel: 'Home',
                        title: 'Dashboard',
                        drawerIcon: ({ color, size }: { color: string, size: number }) => <Home color={color} size={size} />,
                    }}
                />
                <Drawer.Screen
                    name="add-device"
                    options={{
                        drawerLabel: 'Add Device',
                        title: 'Connect New Device',
                        drawerIcon: ({ color, size }: { color: string, size: number }) => <PlusCircle color={color} size={size} />,
                    }}
                />
                <Drawer.Screen
                    name="invite-friends"
                    options={{
                        drawerLabel: 'Invite Friends',
                        title: 'Share Access',
                        drawerIcon: ({ color, size }: { color: string, size: number }) => <Users color={color} size={size} />,
                    }}
                />
                <Drawer.Screen
                    name="invitations"
                    options={{
                        drawerLabel: 'Invitations',
                        title: 'My Invitations',
                        drawerIcon: ({ color, size }: { color: string, size: number }) => <Mail color={color} size={size} />,
                    }}
                />
                <Drawer.Screen
                    name="switch-device"
                    options={{
                        drawerLabel: 'Switch Device',
                        title: 'My Devices',
                        drawerIcon: ({ color, size }: { color: string, size: number }) => <Repeat color={color} size={size} />,
                    }}
                />
                <Drawer.Screen
                    name="reports"
                    options={{
                        drawerLabel: 'Reports',
                        title: 'Usage Analytics',
                        drawerIcon: ({ color, size }: { color: string, size: number }) => <BarChart2 color={color} size={size} />,
                    }}
                />
                <Drawer.Screen
                    name="about-us"
                    options={{
                        drawerLabel: 'About Us',
                        title: 'About Shivortex',
                        drawerIcon: ({ color, size }: { color: string, size: number }) => <Info color={color} size={size} />,
                    }}
                />
                <Drawer.Screen
                    name="contact-us"
                    options={{
                        drawerLabel: 'Contact Us',
                        title: 'Support',
                        drawerIcon: ({ color, size }: { color: string, size: number }) => <PhoneCall color={color} size={size} />,
                    }}
                />
            </Drawer>
        </DeviceProvider>
    );
}

const styles = StyleSheet.create({
    drawerContent: {
        paddingTop: 0,
    },
    header: {
        padding: 20,
        backgroundColor: '#000',
        marginBottom: 10,
    },
    appName: {
        fontSize: 24,
        fontWeight: 'bold',
        color: '#fff', // Text color for the fallback, but LinearGradient handles the look
        letterSpacing: 2,
        paddingHorizontal: 10,
        paddingVertical: 5,
        backgroundColor: 'transparent',
    },
    footer: {
        borderTopWidth: 1,
        borderTopColor: Colors.border,
        paddingVertical: 15,
        paddingHorizontal: 10,
    },
    footerUserRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 15,
        marginBottom: 10,
    },
    footerUserInfo: {
        marginLeft: 12,
    },
    footerUserName: {
        color: Colors.text,
        fontSize: 14,
        fontWeight: '700',
    },
    footerUserEmail: {
        color: Colors.textDim,
        fontSize: 11,
    },
    userAvatar: {
        width: 40,
        height: 40,
        borderRadius: 20,
    },
    userAvatarFallback: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: Colors.surface,
        justifyContent: 'center',
        alignItems: 'center',
    },
    avatarInitial: {
        color: Colors.primary,
        fontWeight: 'bold',
        fontSize: 18,
    },
    footerLabel: {
        fontWeight: '600',
        color: Colors.text,
    },
    statusBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 20,
        marginRight: 15,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
    },
    statusDot: {
        width: 6,
        height: 6,
        borderRadius: 3,
        marginRight: 6,
    },
    statusText: {
        fontSize: 10,
        fontWeight: '900',
        letterSpacing: 1,
    },
});
