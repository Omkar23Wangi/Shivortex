import { useUser } from '@clerk/expo';
import { and, eq, ilike, or } from 'drizzle-orm';
import { Check, Mail, X } from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Image as RNImage, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Toast from 'react-native-toast-message';
import { Colors } from '../../constants/Colors';
import { db } from '../../db';
import { friends, users as usersTable } from '../../db/schema';

import { useRouter } from 'expo-router';
import { useDevices } from '../../context/DeviceContext';

export default function InvitationsScreen() {
    const { user } = useUser();
    const router = useRouter();
    const { refreshDevices, updateCurrentDeviceId } = useDevices();
    const [invitations, setInvitations] = useState<any[]>([]);
    const [userMap, setUserMap] = useState<Record<string, { name: string, avatar: string | null }>>({});
    const [loading, setLoading] = useState(true);
    const invitationsRef = React.useRef<any[]>([]);

    const fetchInvitations = useCallback(async (isSilent = false) => {
        if (!user?.primaryEmailAddress?.emailAddress) return;
        if (!isSilent) setLoading(true);
        try {
            const userEmail = user.primaryEmailAddress.emailAddress;
            const pending = await db.select()
                .from(friends)
                .where(and(
                    eq(friends.friend_email, userEmail),
                    eq(friends.status, 'pending')
                ));

            // Check for changes to avoid unnecessary re-renders
            const pendingStr = JSON.stringify(pending);
            const currentStr = JSON.stringify(invitationsRef.current);

            if (pendingStr !== currentStr) {
                setInvitations(pending);
                invitationsRef.current = pending;

                if (pending.length > 0) {
                    const ownerEmails = Array.from(new Set(pending.map(i => i.owner_email).filter(Boolean))) as string[];
                    if (ownerEmails.length > 0) {
                        const conditions = ownerEmails.map(e => ilike(usersTable.email, e));
                        const userRows = await db.select({ email: usersTable.email, name: usersTable.name, avatar: usersTable.avatar_url })
                            .from(usersTable)
                            .where(ownerEmails.length === 1 ? conditions[0] : or(...conditions));

                        const uMap: Record<string, { name: string, avatar: string | null }> = {};
                        userRows.forEach(u => {
                            if (u.email) uMap[u.email.toLowerCase()] = { name: u.name || '', avatar: u.avatar || null };
                        });
                        setUserMap(uMap);
                    }
                }
            }
        } catch (error) {
            // Error handled silently
        } finally {
            if (!isSilent) setLoading(false);
        }
    }, [user]);

    useEffect(() => {
        fetchInvitations();

        // Background polling for real-time updates
        const interval = setInterval(() => {
            fetchInvitations(true);
        }, 5000);

        return () => clearInterval(interval);
    }, [fetchInvitations]);

    const handleResponse = async (invitationId: number, deviceId: string, newStatus: 'accepted' | 'rejected') => {
        try {
            if (newStatus === 'accepted') {
                await db.update(friends)
                    .set({ status: 'accepted' })
                    .where(eq(friends.id, invitationId));

                await refreshDevices();
                await updateCurrentDeviceId(deviceId);

                Toast.show({ type: 'success', text1: 'Accepted', text2: 'You have joined the device.' });
                router.replace('/(dashboard)/home');
            } else {
                await db.delete(friends)
                    .where(eq(friends.id, invitationId));
                Toast.show({ type: 'info', text1: 'Rejected', text2: 'Invitation removed.' });
                fetchInvitations();
            }
        } catch (error) {
            Toast.show({ type: 'error', text1: 'Error', text2: `Could not process the invitation. Please try again.` });
        }
    };

    if (loading) {
        return (
            <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
                <ActivityIndicator size="large" color={Colors.primary} />
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <FlatList
                data={invitations}
                keyExtractor={(item) => item.id.toString()}
                ListHeaderComponent={() => (
                    <View style={styles.header}>
                        <Mail size={30} color={Colors.primary} />
                        <Text style={styles.title}>Pending Invitations</Text>
                    </View>
                )}
                renderItem={({ item }) => {
                    const ownerProfile = item.owner_email ? userMap[item.owner_email.toLowerCase()] : null;
                    return (
                        <View style={styles.invitationCard}>
                            <View style={styles.profileContainer}>
                                {ownerProfile?.avatar ? (
                                    <RNImage source={{ uri: ownerProfile.avatar! }} style={styles.avatar} />
                                ) : (
                                    <View style={styles.avatarPlaceholder}>
                                        <Text style={styles.avatarInitial}>
                                            {(ownerProfile?.name || item.owner_email || '?')[0].toUpperCase()}
                                        </Text>
                                    </View>
                                )}
                                <View style={styles.infoContainer}>
                                    <Text style={styles.fromText}>{ownerProfile?.name || 'New Owner'}</Text>
                                    <Text style={styles.emailText}>{item.owner_email}</Text>
                                    <Text style={styles.deviceText}>Device Access: {item.deviceId}</Text>
                                </View>
                            </View>
                            <View style={styles.actionsContainer}>
                                <TouchableOpacity style={[styles.actionButton, styles.acceptButton]} onPress={() => handleResponse(item.id, item.deviceId, 'accepted')}>
                                    <Check size={20} color="#fff" />
                                </TouchableOpacity>
                                <TouchableOpacity style={[styles.actionButton, styles.rejectButton]} onPress={() => handleResponse(item.id, item.deviceId, 'rejected')}>
                                    <X size={20} color="#fff" />
                                </TouchableOpacity>
                            </View>
                        </View>
                    );
                }}
                ListEmptyComponent={() => (
                    <View style={styles.emptyState}>
                        <Text style={styles.emptyText}>You have no pending invitations.</Text>
                    </View>
                )}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: Colors.background,
        padding: 20,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 20,
    },
    title: {
        fontSize: 24,
        fontWeight: 'bold',
        color: Colors.text,
        marginLeft: 10,
    },
    invitationCard: {
        backgroundColor: Colors.surface,
        borderRadius: 16,
        padding: 16,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: Colors.border,
    },
    profileContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 15,
    },
    avatar: {
        width: 50,
        height: 50,
        borderRadius: 25,
    },
    avatarPlaceholder: {
        width: 50,
        height: 50,
        borderRadius: 25,
        backgroundColor: Colors.surfaceLight,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: Colors.primary + '44',
    },
    avatarInitial: {
        color: Colors.primary,
        fontSize: 20,
        fontWeight: 'bold',
    },
    infoContainer: {
        flex: 1,
        marginLeft: 12,
    },
    fromText: {
        color: Colors.text,
        fontSize: 18,
        fontWeight: 'bold',
    },
    emailText: {
        color: Colors.textDim,
        fontSize: 12,
        marginTop: 2,
    },
    deviceText: {
        color: Colors.primary,
        fontSize: 13,
        fontWeight: '600',
        marginTop: 4,
    },
    actionsContainer: {
        flexDirection: 'row',
        borderTopWidth: 1,
        borderTopColor: Colors.border,
        paddingTop: 15,
        justifyContent: 'flex-end',
    },
    actionButton: {
        padding: 10,
        borderRadius: 5,
        marginLeft: 10,
    },
    acceptButton: {
        backgroundColor: Colors.success,
    },
    rejectButton: {
        backgroundColor: Colors.error,
    },
    emptyState: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: 50,
    },
    emptyText: {
        color: Colors.textDim,
        fontSize: 16,
    },
});
