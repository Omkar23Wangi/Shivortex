import { useUser } from '@clerk/expo';
import { useFocusEffect } from '@react-navigation/native';
import { and, eq, ilike, or } from 'drizzle-orm';

import { LinearGradient } from 'expo-linear-gradient';
import { Mail, QrCode, Share2, Smartphone, Trash2, UserPlus, Users } from 'lucide-react-native';
import React, { useCallback, useState } from 'react';
import {
    ActivityIndicator,
    Image,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
    useWindowDimensions
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import Toast from 'react-native-toast-message';
import { Colors } from '../../constants/Colors';
import { useDevices } from '../../context/DeviceContext';
import { db } from '../../db';
import { friends, users as usersTable } from '../../db/schema';


export default function InviteFriendsScreen() {
    const { width } = useWindowDimensions();
    const { user } = useUser();
    const { ownedDevices, currentDeviceId, refreshDevices } = useDevices();
    const [email, setEmail] = useState('');
    const [loading, setLoading] = useState(false);
    const [members, setMembers] = useState<any[]>([]);
    const [membersLoading, setMembersLoading] = useState(false);
    const [userMap, setUserMap] = useState<Record<string, { name: string, avatar: string | null }>>({});



    const isOwner = ownedDevices.some(d => d.deviceId === currentDeviceId);

    const fetchMembers = useCallback(async () => {
        if (!currentDeviceId || !isOwner) return;
        setMembersLoading(true);
        try {
            const list = await db.select()
                .from(friends)
                .where(and(
                    eq(friends.deviceId, currentDeviceId),
                    eq(friends.status, 'accepted')
                ));
            setMembers(list);

            if (list.length > 0) {
                const emails = list.map((m: any) => m.friend_email).filter(Boolean) as string[];
                if (emails.length > 0) {
                    const conditions = emails.map(e => ilike(usersTable.email, e));
                    const userRows = await db.select({ email: usersTable.email, name: usersTable.name, avatar: usersTable.avatar_url })
                        .from(usersTable)
                        .where(emails.length === 1 ? conditions[0] : or(...conditions));
                    const uMap: Record<string, { name: string, avatar: string | null }> = {};
                    userRows.forEach(u => {
                        if (u.email) uMap[u.email.toLowerCase()] = { name: u.name || '', avatar: u.avatar || null };
                    });
                    setUserMap(uMap);
                }
            }
        } catch (error) {

        } finally {
            setMembersLoading(false);
        }
    }, [currentDeviceId, isOwner]);


    useFocusEffect(
        useCallback(() => {
            fetchMembers();
        }, [fetchMembers])
    );

    const handleInvite = async () => {
        if (!email.trim() || !currentDeviceId) return;
        setLoading(true);
        try {
            await db.insert(friends).values({
                deviceId: currentDeviceId,
                owner_email: user?.primaryEmailAddress?.emailAddress || '',
                friend_email: email.trim().toLowerCase(),
                status: 'pending',
            });
            Toast.show({ type: 'success', text1: 'Success', text2: 'Invitation sent successfully!' });
            setEmail('');
            fetchMembers();
            refreshDevices();
        } catch (error) {

            Toast.show({ type: 'error', text1: 'Error', text2: 'Failed to send invitation.' });
        } finally {
            setLoading(false);
        }
    };

    const handleRemoveMember = async (friendEmail: string) => {
        if (!currentDeviceId) return;
        setLoading(true);
        try {
            await db.delete(friends)
                .where(and(
                    eq(friends.deviceId, currentDeviceId),
                    ilike(friends.friend_email, friendEmail)
                ));
            fetchMembers();
            refreshDevices();
        } catch (error) {

            Toast.show({ type: 'error', text1: 'Error', text2: 'Failed to remove member.' });
        } finally {
            setLoading(false);
        }
    };

    return (
        <ScrollView style={styles.container} contentContainerStyle={styles.content}>
            <View style={styles.header}>
                <Share2 size={width > 400 ? 40 : 30} color={Colors.primary} />
                <Text style={[styles.title, { fontSize: width > 400 ? 26 : 22 }]}>Share Access</Text>
                <Text style={styles.subtitle}>Allow friends or family members to monitor this device&apos;s power usage.</Text>
            </View>

            {isOwner ? (
                <>
                    <View style={styles.card}>
                        <View style={styles.cardHeader}>
                            <UserPlus size={20} color={Colors.primary} />
                            <Text style={styles.cardTitle}>Invite via Email</Text>
                        </View>
                        <View style={styles.inputWrapper}>
                            <Mail size={18} color={Colors.textDim} style={styles.inputIcon} />
                            <TextInput
                                style={styles.input}
                                placeholder="Friend's email address"
                                placeholderTextColor={Colors.textDim}
                                value={email}
                                onChangeText={setEmail}
                                keyboardType="email-address"
                                autoCapitalize="none"
                            />
                        </View>
                        <TouchableOpacity
                            style={[styles.inviteButton, !email && styles.disabledBtn]}
                            onPress={handleInvite}
                            disabled={loading || !email}
                        >
                            <LinearGradient colors={!email ? [Colors.surfaceLight, Colors.surfaceLight] : Colors.gradient} style={styles.btnGradient}>
                                <Text style={[styles.inviteButtonText, { color: !email ? Colors.textDim : '#000' }]}>Send Invitation</Text>
                            </LinearGradient>
                        </TouchableOpacity>
                    </View>

                    <View style={styles.qrCard}>
                        <View style={styles.cardHeader}>
                            <QrCode size={20} color={Colors.secondary} />
                            <Text style={styles.cardTitle}>Quick Share QR</Text>
                        </View>
                        <Text style={styles.qrNote}>Let your friend scan this code to quickly request access to this device.</Text>
                        <View style={styles.qrContainer}>
                            <QRCode
                                value={currentDeviceId || 'none'}
                                size={width > 400 ? 180 : 140}
                                color="#000"
                                backgroundColor="#fff"
                            />
                        </View>
                        <View style={styles.deviceIdBadge}>
                            <Smartphone size={14} color={Colors.textDim} />
                            <Text style={styles.deviceIdText}>{currentDeviceId}</Text>
                        </View>
                    </View>

                    <View style={styles.membersSection}>
                        <View style={styles.cardHeader}>
                            <Users size={20} color={Colors.primary} />
                            <Text style={styles.cardTitle}>Device Members</Text>
                        </View>
                        {membersLoading ? (
                            <ActivityIndicator color={Colors.primary} style={{ marginVertical: 20 }} />
                        ) : members.length > 0 ? (
                            members.map((member) => {
                                const uInfo = userMap[member.friend_email?.toLowerCase()];
                                const dName = uInfo?.name || member.friend_email;
                                return (
                                    <View key={member.id} style={styles.memberItem}>
                                        <View style={styles.memberInfo}>
                                            {uInfo?.avatar ? (
                                                <Image source={{ uri: uInfo.avatar }} style={styles.avatarImage} />
                                            ) : (
                                                <Mail size={16} color={Colors.textDim} />
                                            )}
                                            <Text style={styles.memberEmail}>
                                                {dName}
                                            </Text>
                                        </View>
                                        <TouchableOpacity
                                            style={styles.removeBtn}
                                            onPress={() => handleRemoveMember(member.friend_email)}
                                        >
                                            <Trash2 size={18} color={Colors.error} />
                                        </TouchableOpacity>
                                    </View>
                                )
                            })
                        ) : (
                            <Text style={styles.emptyText}>No members have access to this device yet.</Text>
                        )}
                    </View>
                </>
            ) : (
                <View style={styles.warningCard}>
                    <Users size={48} color={Colors.textDim} />
                    <Text style={styles.warningTitle}>Access Restricted</Text>
                    <Text style={styles.warningText}>
                        Only the owner of this device can invite others or share access.
                        Please switch to a device you own to use this feature.
                    </Text>
                </View>
            )}
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: Colors.background,
    },
    content: {
        padding: 24,
    },
    header: {
        alignItems: 'center',
        marginVertical: 30,
    },
    title: {
        fontSize: 26,
        fontWeight: '900',
        color: Colors.text,
        marginTop: 15,
    },
    subtitle: {
        fontSize: 14,
        color: Colors.textDim,
        textAlign: 'center',
        marginTop: 8,
        lineHeight: 20,
    },
    card: {
        backgroundColor: Colors.surface,
        borderRadius: 24,
        padding: 24,
        marginBottom: 24,
        borderWidth: 1,
        borderColor: Colors.border,
    },
    cardHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 20,
    },
    cardTitle: {
        fontSize: 16,
        fontWeight: '800',
        color: Colors.text,
        marginLeft: 12,
    },
    inputWrapper: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: Colors.background,
        borderRadius: 14,
        paddingHorizontal: 15,
        height: 54,
        borderWidth: 1,
        borderColor: Colors.border,
        marginBottom: 16,
    },
    inputIcon: {
        marginRight: 10,
    },
    input: {
        flex: 1,
        color: Colors.text,
        fontSize: 15,
        fontWeight: '600',
    },
    inviteButton: {
        height: 54,
        borderRadius: 14,
        overflow: 'hidden',
    },
    btnGradient: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    inviteButtonText: {
        fontWeight: '800',
        fontSize: 15,
    },
    disabledBtn: {
        opacity: 0.6,
    },
    qrCard: {
        backgroundColor: Colors.surface,
        borderRadius: 24,
        padding: 24,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: Colors.border,
    },
    qrNote: {
        color: Colors.textDim,
        fontSize: 13,
        textAlign: 'center',
        marginBottom: 24,
        lineHeight: 18,
    },
    qrContainer: {
        backgroundColor: '#fff',
        padding: 20,
        borderRadius: 24,
        elevation: 10,
        shadowColor: Colors.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 10,
    },
    qrWrapper: {
        padding: 5,
    },
    deviceIdBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: Colors.surfaceLight,
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 12,
        marginTop: 24,
        borderWidth: 1,
        borderColor: Colors.border,
    },
    deviceIdText: {
        color: Colors.textDim,
        fontSize: 12,
        fontWeight: '700',
        marginLeft: 8,
        letterSpacing: 1,
    },
    warningCard: {
        backgroundColor: Colors.surface,
        borderRadius: 24,
        padding: 40,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: Colors.border,
    },
    warningTitle: {
        fontSize: 20,
        fontWeight: '800',
        color: Colors.text,
        marginTop: 20,
        marginBottom: 10,
    },
    warningText: {
        fontSize: 14,
        color: Colors.textDim,
        textAlign: 'center',
        lineHeight: 22,
    },
    membersSection: {
        backgroundColor: Colors.surface,
        borderRadius: 24,
        padding: 24,
        marginTop: 24,
        borderWidth: 1,
        borderColor: Colors.border,
    },
    memberItem: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: Colors.border,
    },
    memberInfo: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
    },
    memberEmail: {
        color: Colors.text,
        fontSize: 14,
        fontWeight: '600',
        marginLeft: 12,
    },
    removeBtn: {
        padding: 8,
    },
    emptyText: {
        color: Colors.textDim,
        fontSize: 14,
        fontStyle: 'italic',
        textAlign: 'center',
        marginTop: 10,
    },
    avatarImage: {
        width: 24,
        height: 24,
        borderRadius: 12,
    },
});
