import { LinearGradient } from 'expo-linear-gradient';
import { Mail, MessageSquare, PhoneCall, Send, X } from 'lucide-react-native';
import React, { useRef, useState } from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import Toast from 'react-native-toast-message';
import { Colors } from '../../constants/Colors';
import { useLoading } from '../../context/LoadingContext';
import { chatWithGemini } from '../../services/aiService';

export default function ContactUsScreen() {
    const [isChatOpen, setIsChatOpen] = useState(false);
    const [messages, setMessages] = useState<{ role: string, text: string }[]>([]);
    const [inputText, setInputText] = useState('');
    const [isTyping, setIsTyping] = useState(false);
    const flatListRef = useRef<FlatList>(null);
    const { startLoading, stopLoading } = useLoading();

    const [formName, setFormName] = useState('');
    const [formEmail, setFormEmail] = useState('');
    const [formMessage, setFormMessage] = useState('');
    const [isSending, setIsSending] = useState(false);
    const [sentStatus, setSentStatus] = useState<'idle' | 'success' | 'error'>('idle');

    const handleSendForm = async () => {
        if (!formName || !formEmail || !formMessage) {
            Toast.show({ type: 'error', text1: 'Error', text2: 'Please fill in all fields' });
            return;
        }

        setIsSending(true);
        setSentStatus('idle');
        startLoading();

        try {
            const response = await fetch('/api/contact', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: formName,
                    email: formEmail,
                    message: formMessage,
                }),
            });

            const result = await response.json();

            if (result.success) {
                setSentStatus('success');
                setFormName('');
                setFormEmail('');
                setFormMessage('');
                setTimeout(() => setSentStatus('idle'), 5000);
            } else {
                setSentStatus('error');
            }
        } catch (error) {

            setSentStatus('error');
        } finally {
            setIsSending(false);
            stopLoading();
        }
    };

    const handleSendMessage = async () => {
        if (!inputText.trim()) return;
        const userMsg = inputText.trim();
        setInputText('');

        const newHistory = [...messages, { role: 'user', text: userMsg }];
        setMessages(newHistory);
        setIsTyping(true);

        const formattedHistory = messages.map(m => ({
            role: m.role === 'ai' ? 'model' : 'user',
            parts: [{ text: m.text }]
        }));

        try {
            const response = await chatWithGemini(userMsg, formattedHistory);
            setMessages([...newHistory, { role: 'ai', text: response }]);
        } catch (error) {
            setMessages([...newHistory, { role: 'ai', text: "Sorry, I'm having trouble connecting right now." }]);
        } finally {
            setIsTyping(false);
        }
    };
    return (
        <ScrollView style={styles.container} contentContainerStyle={styles.content}>
            <View style={styles.header}>
                <LinearGradient colors={Colors.gradient} style={styles.iconCircle}>
                    <PhoneCall size={32} color="#000" />
                </LinearGradient>
                <Text style={styles.title}>Contact Us</Text>
                <Text style={styles.subtitle}>We&apos;re here to help you 24/7</Text>
            </View>

            <View style={styles.grid}>
                <TouchableOpacity style={styles.card}>
                    <View style={[styles.iconBox, { backgroundColor: Colors.primary + '11' }]}>
                        <PhoneCall size={24} color={Colors.primary} />
                    </View>
                    <Text style={styles.cardTitle}>Call Support</Text>
                    <Text style={styles.cardValue}>+91 98765 43210</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.card}>
                    <View style={[styles.iconBox, { backgroundColor: Colors.secondary + '11' }]}>
                        <Mail size={24} color={Colors.secondary} />
                    </View>
                    <Text style={styles.cardTitle}>Email Us</Text>
                    <Text style={styles.cardValue}>support@shivortex.in</Text>
                </TouchableOpacity>
            </View>

            <TouchableOpacity style={styles.fullCard} onPress={() => setIsChatOpen(true)}>
                <View style={[styles.iconBox, { backgroundColor: Colors.success + '11' }]}>
                    <MessageSquare size={24} color={Colors.success} />
                </View>
                <View style={styles.fullCardContent}>
                    <Text style={styles.cardTitle}>Live Chat</Text>
                    <Text style={styles.cardValue}>Chat with our technical experts</Text>
                </View>
            </TouchableOpacity>

            <View style={styles.feedbackSection}>
                <Text style={styles.sectionTitle}>Office Address</Text>
                <View style={styles.locationCard}>
                    <Text style={styles.officeName}>Shivortex Headquarters</Text>
                    <Text style={styles.officeText}>
                        Karve Naka,{"\n"}
                        Karad, Maharashtra,{"\n"}
                        India - 410210
                    </Text>
                </View>
            </View>

            <View style={styles.formSection}>
                <Text style={styles.sectionTitle}>Send Message</Text>

                <TextInput
                    style={styles.input}
                    placeholder="Full Name"
                    placeholderTextColor={Colors.textDim}
                    value={formName}
                    onChangeText={setFormName}
                />

                <TextInput
                    style={styles.input}
                    placeholder="Email Address"
                    placeholderTextColor={Colors.textDim}
                    keyboardType="email-address"
                    value={formEmail}
                    onChangeText={setFormEmail}
                />

                <TextInput
                    style={[styles.input, styles.textArea]}
                    placeholder="Message"
                    placeholderTextColor={Colors.textDim}
                    multiline
                    numberOfLines={4}
                    textAlignVertical="top"
                    value={formMessage}
                    onChangeText={setFormMessage}
                />



                {sentStatus === 'error' && (
                    <View style={styles.statusBox}>
                        <Text style={styles.statusError}>Failed to send message. Please try again.</Text>
                    </View>
                )}

                <TouchableOpacity
                    style={[styles.submitBtn, isSending && { opacity: 0.7 }]}
                    onPress={handleSendForm}
                    disabled={isSending}
                >
                    <LinearGradient colors={Colors.gradient} style={styles.btnGradient}>
                        {isSending ? (
                            <ActivityIndicator color="#000" />
                        ) : sentStatus === 'success' ? (
                            <Text style={[styles.submitBtnText, { color: '#000' }]}>Message sent successfully!</Text>
                        ) : (
                            <Text style={styles.submitBtnText}>Send Message</Text>
                        )}
                    </LinearGradient>
                </TouchableOpacity>
            </View>

            {/* Chatbot Modal */}
            <Modal visible={isChatOpen} animationType="slide" transparent={true} onRequestClose={() => setIsChatOpen(false)}>
                <KeyboardAvoidingView
                    style={styles.modalContainer}
                    behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                >
                    <View style={styles.chatBox}>
                        <View style={styles.chatHeader}>
                            <View style={styles.chatHeaderLeft}>
                                <View style={[styles.iconBox, { backgroundColor: Colors.success + '22', marginBottom: 0, width: 40, height: 40 }]}>
                                    <MessageSquare size={20} color={Colors.success} />
                                </View>
                                <View style={{ marginLeft: 12 }}>
                                    <Text style={styles.chatHeaderTitle}>Shivortex AI</Text>
                                    <Text style={styles.chatHeaderSubtitle}>Always Online</Text>
                                </View>
                            </View>
                            <TouchableOpacity onPress={() => setIsChatOpen(false)} style={styles.closeBtn}>
                                <X size={24} color={Colors.textDim} />
                            </TouchableOpacity>
                        </View>

                        <FlatList
                            ref={flatListRef}
                            data={messages}
                            keyExtractor={(_, i) => i.toString()}
                            contentContainerStyle={styles.chatBody}
                            onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
                            renderItem={({ item }) => (
                                <View style={[styles.messageBubble, item.role === 'user' ? styles.messageUser : styles.messageAI]}>
                                    <Text style={styles.messageText}>{item.text}</Text>
                                </View>
                            )}
                            ListEmptyComponent={
                                <View style={styles.emptyChat}>
                                    <Text style={styles.emptyChatText}>Hello! How can I help you today?</Text>
                                </View>
                            }
                            ListFooterComponent={
                                isTyping ? (
                                    <View style={[styles.messageBubble, styles.messageAI, { width: 60, alignItems: 'center' }]}>
                                        <ActivityIndicator size="small" color={Colors.text} />
                                    </View>
                                ) : null
                            }
                        />

                        <View style={styles.chatInputContainer}>
                            <TextInput
                                style={styles.chatInput}
                                placeholder="Type your message..."
                                placeholderTextColor={Colors.textDim}
                                value={inputText}
                                onChangeText={setInputText}
                                onSubmitEditing={handleSendMessage}
                            />
                            <TouchableOpacity style={styles.sendBtn} onPress={handleSendMessage}>
                                <LinearGradient colors={Colors.gradient} style={styles.sendBtnGradient}>
                                    <Send size={18} color="#000" style={{ marginLeft: 2 }} />
                                </LinearGradient>
                            </TouchableOpacity>
                        </View>
                    </View>
                </KeyboardAvoidingView>
            </Modal>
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
        marginTop: 20,
        marginBottom: 40,
    },
    iconCircle: {
        width: 70,
        height: 70,
        borderRadius: 35,
        justifyContent: 'center',
        alignItems: 'center',
        elevation: 10,
        shadowColor: Colors.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.4,
        shadowRadius: 10,
    },
    title: {
        fontSize: 28,
        fontWeight: '900',
        color: Colors.text,
        marginTop: 20,
    },
    subtitle: {
        fontSize: 15,
        color: Colors.textDim,
        marginTop: 5,
        fontWeight: '600',
    },
    grid: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 20,
    },
    card: {
        backgroundColor: Colors.surface,
        width: '48%',
        borderRadius: 24,
        padding: 20,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: Colors.border,
    },
    iconBox: {
        width: 48,
        height: 48,
        borderRadius: 14,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 15,
    },
    cardTitle: {
        fontSize: 14,
        fontWeight: '800',
        color: Colors.textDim,
        marginBottom: 8,
    },
    cardValue: {
        fontSize: 13,
        fontWeight: '700',
        color: Colors.text,
        textAlign: 'center',
    },
    fullCard: {
        backgroundColor: Colors.surface,
        borderRadius: 24,
        padding: 20,
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 30,
        borderWidth: 1,
        borderColor: Colors.border,
    },
    fullCardContent: {
        marginLeft: 15,
    },
    feedbackSection: {
        marginBottom: 30,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: '800',
        color: Colors.text,
        marginBottom: 15,
    },
    locationCard: {
        backgroundColor: Colors.surface,
        borderRadius: 24,
        padding: 24,
        borderWidth: 1,
        borderColor: Colors.border,
    },
    officeName: {
        fontSize: 16,
        fontWeight: '800',
        color: Colors.primary,
        marginBottom: 8,
    },
    officeText: {
        fontSize: 14,
        color: Colors.textDim,
        lineHeight: 22,
    },
    submitBtn: {
        height: 60,
        borderRadius: 16,
        overflow: 'hidden',
        marginTop: 10,
    },
    btnGradient: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    submitBtnText: {
        color: '#000',
        fontWeight: '900',
        fontSize: 16,
        letterSpacing: 1,
    },
    formSection: {
        marginTop: 10,
        marginBottom: 30,
    },
    input: {
        backgroundColor: Colors.surface,
        borderRadius: 16,
        padding: 16,
        color: Colors.text,
        fontSize: 15,
        marginBottom: 15,
        borderWidth: 1,
        borderColor: Colors.border,
    },
    textArea: {
        height: 120,
    },
    statusBox: {
        marginBottom: 15,
        alignItems: 'center',
    },
    statusSuccess: {
        color: Colors.success,
        fontWeight: '700',
    },
    statusError: {
        color: Colors.error,
        fontWeight: '700',
    },
    modalContainer: {
        flex: 1,
        justifyContent: 'flex-end',
        backgroundColor: 'rgba(0,0,0,0.6)',
    },
    chatBox: {
        backgroundColor: Colors.background,
        height: '80%',
        borderTopLeftRadius: 30,
        borderTopRightRadius: 30,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: Colors.border,
        borderBottomWidth: 0,
    },
    chatHeader: {
        flexDirection: 'row',
        padding: 20,
        borderBottomWidth: 1,
        borderBottomColor: Colors.border,
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: Colors.surface,
    },
    chatHeaderLeft: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    chatHeaderTitle: {
        fontSize: 16,
        fontWeight: '900',
        color: Colors.text,
    },
    chatHeaderSubtitle: {
        fontSize: 12,
        color: Colors.success,
        fontWeight: '700',
    },
    closeBtn: {
        padding: 8,
        borderRadius: 20,
        backgroundColor: Colors.background,
    },
    chatBody: {
        padding: 20,
        paddingBottom: 40,
    },
    messageBubble: {
        padding: 14,
        borderRadius: 20,
        marginBottom: 12,
        maxWidth: '80%',
    },
    messageUser: {
        backgroundColor: Colors.primary + '22',
        alignSelf: 'flex-end',
        borderBottomRightRadius: 4,
        borderWidth: 1,
        borderColor: Colors.primary + '55',
    },
    messageAI: {
        backgroundColor: Colors.surface,
        alignSelf: 'flex-start',
        borderBottomLeftRadius: 4,
        borderWidth: 1,
        borderColor: Colors.border,
    },
    messageText: {
        color: Colors.text,
        fontSize: 15,
        lineHeight: 22,
    },
    emptyChat: {
        alignItems: 'center',
        marginTop: 40,
        padding: 20,
    },
    emptyChatText: {
        color: Colors.textDim,
        fontSize: 15,
        textAlign: 'center',
        fontStyle: 'italic',
    },
    chatInputContainer: {
        flexDirection: 'row',
        padding: 16,
        paddingBottom: Platform.OS === 'ios' ? 32 : 16,
        backgroundColor: Colors.surface,
        borderTopWidth: 1,
        borderTopColor: Colors.border,
        alignItems: 'center',
    },
    chatInput: {
        flex: 1,
        height: 50,
        backgroundColor: Colors.background,
        borderRadius: 25,
        paddingHorizontal: 20,
        color: Colors.text,
        fontSize: 15,
        borderWidth: 1,
        borderColor: Colors.border,
    },
    sendBtn: {
        width: 50,
        height: 50,
        borderRadius: 25,
        marginLeft: 12,
        overflow: 'hidden',
    },
    sendBtnGradient: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
});
