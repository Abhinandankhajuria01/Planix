import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Modal, TextInput, KeyboardAvoidingView, Platform, Alert, ScrollView } from 'react-native';
import { useThemeContext } from './ThemeContext';
import { Ionicons } from '@expo/vector-icons';
import { getAllMembers } from './api';
import * as SMS from 'expo-sms';
import { useIsFocused } from '@react-navigation/native';
import { error } from './logger';

export default function TeamScreen() {
    const { theme } = useThemeContext();
    const styles = getStyles(theme);
    const isFocused = useIsFocused();
    
    const [members, setMembers] = useState([]);
    const [loading, setLoading] = useState(false);
    
    // Modal State
    const [modalVisible, setModalVisible] = useState(false);
    const [message, setMessage] = useState('');
    const [selectedMemberIds, setSelectedMemberIds] = useState(new Set());

    useEffect(() => {
        if (isFocused) {
            loadMembers();
        }
    }, [isFocused]);

    const loadMembers = async () => {
        setLoading(true);
        try {
            const data = await getAllMembers();
            setMembers(data || []);
        } catch (err) {
            error("Failed to load members:", err);
            Alert.alert("Error", "Failed to load team members");
        } finally {
            setLoading(false);
        }
    };

    const handleAnnouncePress = () => {
        setSelectedMemberIds(new Set());
        setMessage('');
        setModalVisible(true);
    };

    const toggleMemberSelection = (id) => {
        const newSet = new Set(selectedMemberIds);
        if (newSet.has(id)) {
            newSet.delete(id);
        } else {
            newSet.add(id);
        }
        setSelectedMemberIds(newSet);
    };

    const selectAll = () => {
        const newSet = new Set();
        members.forEach(m => {
            if (m.contact_info && m.contact_info.trim() !== '') {
                newSet.add(m.id);
            }
        });
        setSelectedMemberIds(newSet);
    };

    const deselectAll = () => {
        setSelectedMemberIds(new Set());
    };

    const handleSendSMS = async () => {
        if (selectedMemberIds.size === 0) {
            Alert.alert("Error", "Please select at least one member.");
            return;
        }

        if (!message.trim()) {
            Alert.alert("Error", "Please enter a message.");
            return;
        }

        const isAvailable = await SMS.isAvailableAsync();
        if (!isAvailable) {
            Alert.alert("Error", "SMS is not available on this device.");
            return;
        }

        const phoneNumbers = members
            .filter(m => selectedMemberIds.has(m.id))
            .map(m => m.contact_info)
            .filter(info => info && info.trim() !== '');

        if (phoneNumbers.length === 0) {
            Alert.alert("Error", "Selected members do not have valid phone numbers.");
            return;
        }

        try {
            const { result } = await SMS.sendSMSAsync(phoneNumbers, message);
            if (result === 'sent' || result === 'unknown') {
                setModalVisible(false);
            }
        } catch (err) {
            Alert.alert("Error", "Failed to open SMS app.");
        }
    };

    const renderMember = ({ item }) => (
        <View style={styles.card}>
            <View style={{ flex: 1 }}>
                <Text style={styles.name}>{item.name}</Text>
                <Text style={styles.role}>{item.role || 'No Role'} • {item.project_title || 'Global'}</Text>
                {item.contact_info ? (
                    <Text style={styles.contact}><Ionicons name="call-outline" size={12} /> {item.contact_info}</Text>
                ) : (
                    <Text style={styles.contact}>No contact info</Text>
                )}
            </View>
        </View>
    );

    return (
        <View style={styles.container}>
            <View style={styles.headerRow}>
                <Text style={styles.header}>Team & Workers</Text>
                <TouchableOpacity style={styles.announceBtn} onPress={handleAnnouncePress}>
                    <Ionicons name="megaphone-outline" size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
                    <Text style={styles.announceBtnText}>Announce</Text>
                </TouchableOpacity>
            </View>

            {loading && members.length === 0 ? (
                <Text style={{ color: theme.textSecondary, marginTop: 20, textAlign: 'center' }}>Loading members...</Text>
            ) : members.length === 0 ? (
                <Text style={{ color: theme.textSecondary, marginTop: 20, textAlign: 'center' }}>No team members found across your projects.</Text>
            ) : (
                <FlatList
                    data={members}
                    keyExtractor={(item) => item.id}
                    renderItem={renderMember}
                    contentContainerStyle={{ paddingBottom: 20 }}
                />
            )}

            <Modal visible={modalVisible} transparent animationType="slide">
                <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalBg}>
                    <View style={styles.modalCard}>
                        <Text style={styles.modalTitle}>Send Announcement (SMS)</Text>
                        
                        <TextInput 
                            style={styles.messageInput}
                            placeholder="Type your announcement here..."
                            placeholderTextColor={theme.textSecondary}
                            multiline
                            value={message}
                            onChangeText={setMessage}
                        />

                        <View style={styles.selectionHeader}>
                            <Text style={styles.selectionTitle}>Select Recipients</Text>
                            <View style={{ flexDirection: 'row' }}>
                                <TouchableOpacity onPress={selectAll} style={{ marginRight: 15 }}>
                                    <Text style={{ color: theme.primary, fontSize: 12 }}>Select All</Text>
                                </TouchableOpacity>
                                <TouchableOpacity onPress={deselectAll}>
                                    <Text style={{ color: theme.danger, fontSize: 12 }}>Deselect All</Text>
                                </TouchableOpacity>
                            </View>
                        </View>

                        <ScrollView style={styles.memberSelectList}>
                            {members.map(m => {
                                const hasPhone = m.contact_info && m.contact_info.trim() !== '';
                                const isSelected = selectedMemberIds.has(m.id);
                                return (
                                    <TouchableOpacity 
                                        key={m.id} 
                                        style={[styles.memberSelectRow, !hasPhone && { opacity: 0.5 }]} 
                                        onPress={() => hasPhone && toggleMemberSelection(m.id)}
                                        disabled={!hasPhone}
                                    >
                                        <Ionicons 
                                            name={isSelected ? "checkbox" : "square-outline"} 
                                            size={20} 
                                            color={isSelected ? theme.primary : theme.textSecondary} 
                                            style={{ marginRight: 10 }} 
                                        />
                                        <View>
                                            <Text style={styles.selectName}>{m.name} {hasPhone ? '' : '(No Phone)'}</Text>
                                            <Text style={styles.selectRole}>{m.project_title || 'Global'} • {m.role}</Text>
                                        </View>
                                    </TouchableOpacity>
                                )
                            })}
                        </ScrollView>
                        
                        <View style={styles.modalActions}>
                            <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalVisible(false)}>
                                <Text style={styles.cancelText}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.sendBtn} onPress={handleSendSMS}>
                                <Text style={styles.sendText}>Send SMS</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </KeyboardAvoidingView>
            </Modal>
        </View>
    );
}

const getStyles = (theme) => StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: theme.background,
        padding: 16,
    },
    headerRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 20,
        marginTop: 10,
    },
    header: {
        fontSize: 24,
        fontWeight: 'bold',
        color: theme.text,
    },
    announceBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: theme.primary,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 20,
    },
    announceBtnText: {
        color: '#FFFFFF',
        fontSize: 14,
        fontWeight: 'bold',
    },
    card: {
        backgroundColor: theme.card,
        borderRadius: 12,
        padding: 16,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: theme.border,
        flexDirection: 'row',
        alignItems: 'center',
    },
    name: {
        fontSize: 16,
        fontWeight: 'bold',
        color: theme.text,
        marginBottom: 4,
    },
    role: {
        color: theme.textSecondary,
        fontSize: 13,
        marginBottom: 4,
    },
    contact: {
        color: theme.textSecondary,
        fontSize: 12,
    },
    modalBg: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    modalCard: {
        backgroundColor: theme.card,
        width: '100%',
        maxHeight: '90%',
        borderRadius: 16,
        padding: 20,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 5,
        elevation: 8,
    },
    modalTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: theme.text,
        marginBottom: 16,
    },
    messageInput: {
        backgroundColor: theme.background,
        color: theme.text,
        padding: 12,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: theme.border,
        height: 100,
        textAlignVertical: 'top',
        marginBottom: 20,
    },
    selectionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 10,
    },
    selectionTitle: {
        fontSize: 14,
        fontWeight: 'bold',
        color: theme.text,
    },
    memberSelectList: {
        maxHeight: 250,
        marginBottom: 20,
    },
    memberSelectRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 10,
        borderBottomWidth: 1,
        borderBottomColor: theme.border,
    },
    selectName: {
        fontSize: 14,
        fontWeight: 'bold',
        color: theme.text,
    },
    selectRole: {
        fontSize: 12,
        color: theme.textSecondary,
    },
    modalActions: {
        flexDirection: 'row',
        justifyContent: 'space-between',
    },
    cancelBtn: {
        flex: 1,
        padding: 12,
        alignItems: 'center',
        backgroundColor: theme.background,
        borderRadius: 8,
        marginRight: 8,
    },
    cancelText: {
        color: theme.textSecondary,
        fontWeight: 'bold',
    },
    sendBtn: {
        flex: 1,
        padding: 12,
        alignItems: 'center',
        backgroundColor: theme.primary,
        borderRadius: 8,
        marginLeft: 8,
    },
    sendText: {
        color: '#FFFFFF',
        fontWeight: 'bold',
    },
});
