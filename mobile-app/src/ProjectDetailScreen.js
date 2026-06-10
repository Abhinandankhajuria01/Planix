import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Modal, Alert, Platform, Linking } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as IntentLauncher from 'expo-intent-launcher';
import { useIsFocused } from '@react-navigation/native';
import { getTasksForProject, getProjectMembers, addProjectMember, addTask, updateProject } from './api';

export default function ProjectDetailScreen({ route, navigation }) {
    const [currentProject, setCurrentProject] = useState(route.params.project);
    const [tasks, setTasks] = useState([]);
    const [members, setMembers] = useState([]);
    const isFocused = useIsFocused();
    
    // UI State for modals
    const [memberModalVisible, setMemberModalVisible] = useState(false);
    const [newMemberData, setNewMemberData] = useState({
        name: '', role: '', contact_info: '', total_shifts: '', shift_rate: ''
    });

    const [taskModalVisible, setTaskModalVisible] = useState(false);
    const [newTaskDesc, setNewTaskDesc] = useState('');

    useEffect(() => {
        if (isFocused) {
            loadData();
        }
        navigation.setOptions({
            headerTitle: '',
            headerBackTitle: 'Back to Projects',
            headerTintColor: '#0D325E',
            headerStyle: { backgroundColor: '#FFFFFF' },
            headerRight: () => (
                <TouchableOpacity onPress={() => navigation.navigate('ProjectForm', { project: currentProject })}>
                    <Ionicons name="pencil-outline" size={24} color="#0D325E" />
                </TouchableOpacity>
            )
        });
    }, [isFocused, currentProject, navigation]);

    const loadData = async () => {
        const t = await getTasksForProject(currentProject.id);
        const m = await getProjectMembers(currentProject.id);
        setTasks(t);
        setMembers(m);
    };

    const handleAddMember = async () => {
        if (!newMemberData.name.trim()) return;
        await addProjectMember(currentProject.id, newMemberData);
        setMemberModalVisible(false);
        setNewMemberData({ name: '', role: '', contact_info: '', total_shifts: '', shift_rate: '' });
        loadData();
    };

    const handleAddTask = async () => {
        if (!newTaskDesc.trim()) return;
        await addTask(currentProject.id, newTaskDesc, '', '', false);
        setTaskModalVisible(false);
        setNewTaskDesc('');
        loadData();
    };

    const pickDocument = async (field) => {
        try {
            const result = await DocumentPicker.getDocumentAsync({
                type: 'application/pdf',
                copyToCacheDirectory: true
            });
            if (!result.canceled && result.assets && result.assets.length > 0) {
                const asset = result.assets[0];
                const docData = JSON.stringify({ name: asset.name, uri: asset.uri });
                const updatedProj = { ...currentProject, [field]: docData };
                await updateProject(currentProject.id, updatedProj);
                setCurrentProject(updatedProj);
                Alert.alert('Success', 'Document uploaded successfully!');
            }
        } catch (err) {
            console.error(err);
        }
    };

    const getDocName = (dataStr) => {
        if (!dataStr) return '';
        try { return JSON.parse(dataStr).name; } 
        catch (e) { return dataStr; }
    };

    const openDocument = async (dataStr) => {
        try {
            const parsed = JSON.parse(dataStr);
            if (parsed.uri) {
                if (Platform.OS === 'android') {
                    try {
                        let contentUri = parsed.uri;
                        if (contentUri.startsWith('file://')) {
                            contentUri = await FileSystem.getContentUriAsync(contentUri);
                        }
                        await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
                            data: contentUri,
                            flags: 1,
                            type: 'application/pdf',
                        });
                    } catch (e) {
                        Alert.alert('Error', 'Could not open PDF viewer. Please ensure a PDF reader app is installed.');
                    }
                } else {
                    // iOS
                    try {
                        await Linking.openURL(parsed.uri);
                    } catch (e) {
                        const isAvailable = await Sharing.isAvailableAsync();
                        if (isAvailable) {
                            await Sharing.shareAsync(parsed.uri);
                        }
                    }
                }
            }
        } catch (e) {
            Alert.alert('Error', 'This document is from an older version and cannot be opened.');
        }
    };

    return (
        <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
            {/* Header */}
            <Text style={styles.projectTitle}>{currentProject.title}</Text>
            
            {/* Professional Grid Metadata */}
            <View style={styles.metaGrid}>
                {/* Column 1 */}
                <View style={styles.metaCol}>
                    <View style={styles.metaItem}>
                        <Ionicons name="location-outline" size={16} color="#7A8B99" style={styles.metaIcon} />
                        <View>
                            <Text style={styles.metaLabel}>Location</Text>
                            <Text style={styles.metaValue}>{currentProject.location || 'N/A'}</Text>
                        </View>
                    </View>
                    <View style={styles.metaItem}>
                        <Ionicons name="time-outline" size={16} color="#7A8B99" style={styles.metaIcon} />
                        <View>
                            <Text style={styles.metaLabel}>Start Date</Text>
                            <Text style={styles.metaValue}>{currentProject.start_date || 'N/A'}</Text>
                        </View>
                    </View>
                    <View style={styles.metaItem}>
                        <Ionicons name="cash-outline" size={16} color="#7A8B99" style={styles.metaIcon} />
                        <View>
                            <Text style={styles.metaLabel}>Budget</Text>
                            <Text style={styles.metaValue}>${currentProject.budget || '0'}</Text>
                        </View>
                    </View>
                </View>

                {/* Column 2 */}
                <View style={styles.metaCol}>
                    <View style={styles.metaItem}>
                        <Ionicons name="checkmark-circle-outline" size={16} color="#7A8B99" style={styles.metaIcon} />
                        <View>
                            <Text style={styles.metaLabel}>Status</Text>
                            <Text style={styles.metaValue}>{currentProject.status}</Text>
                        </View>
                    </View>
                    <View style={styles.metaItem}>
                        <Ionicons name="calendar-outline" size={16} color="#7A8B99" style={styles.metaIcon} />
                        <View>
                            <Text style={styles.metaLabel}>Deadline</Text>
                            <Text style={styles.metaValue}>{currentProject.deadline || 'No Deadline'}</Text>
                        </View>
                    </View>
                    <View style={styles.metaItem}>
                        <Ionicons name="pie-chart-outline" size={16} color="#7A8B99" style={styles.metaIcon} />
                        <View>
                            <Text style={styles.metaLabel}>Spent</Text>
                            <Text style={styles.metaValue}>${currentProject.amount_spent || '0'}</Text>
                        </View>
                    </View>
                </View>
            </View>

            {/* Client info below grid */}
            <View style={[styles.metaItem, { marginBottom: 24 }]}>
                <Ionicons name="person-outline" size={16} color="#7A8B99" style={styles.metaIcon} />
                <View>
                    <Text style={styles.metaLabel}>Client</Text>
                    <Text style={styles.metaValue}>{currentProject.client_name || 'Internal (N/A)'}</Text>
                </View>
            </View>

            {/* Team Members Section */}
            <View style={styles.sectionHeader}>
                <Ionicons name="people-outline" size={20} color="#1E272E" style={styles.sectionIcon} />
                <Text style={styles.sectionTitle}>Team Members</Text>
                <TouchableOpacity style={styles.addBtn} onPress={() => setMemberModalVisible(true)}>
                    <Text style={styles.addBtnText}>+ Add</Text>
                </TouchableOpacity>
            </View>
            <View style={styles.listContainer}>
                {members.length === 0 ? <Text style={styles.emptyText}>No team members assigned.</Text> : null}
                {members.map(m => (
                    <TouchableOpacity key={m.id} style={styles.memberCard} onPress={() => navigation.navigate('MemberProfile', { member: m })}>
                        <Text style={styles.linkItem}>• {m.name} - {m.role}</Text>
                        {(m.contact_info || m.total_shifts || m.shift_rate) && (
                            <View style={styles.memberMetaRow}>
                                {m.contact_info ? (
                                    <View style={styles.memberMetaItem}>
                                        <Ionicons name="mail-outline" size={12} color="#7A8B99" />
                                        <Text style={styles.memberMeta}> {m.contact_info}</Text>
                                    </View>
                                ) : null}
                                {m.total_shifts ? (
                                    <View style={styles.memberMetaItem}>
                                        <Ionicons name="time-outline" size={12} color="#7A8B99" />
                                        <Text style={styles.memberMeta}> Shifts: {m.total_shifts}</Text>
                                    </View>
                                ) : null}
                                {m.shift_rate ? (
                                    <View style={styles.memberMetaItem}>
                                        <Ionicons name="cash-outline" size={12} color="#7A8B99" />
                                        <Text style={styles.memberMeta}> Rate: ${m.shift_rate}/shift</Text>
                                    </View>
                                ) : null}
                            </View>
                        )}
                    </TouchableOpacity>
                ))}
            </View>

            {/* Documents Section */}
            <View style={styles.sectionHeader}>
                <Ionicons name="document-text-outline" size={20} color="#1E272E" style={styles.sectionIcon} />
                <Text style={styles.sectionTitle}>Documents</Text>
            </View>
            <View style={styles.listContainer}>
                {currentProject.invoice_uri ? (
                    <TouchableOpacity onPress={() => openDocument(currentProject.invoice_uri)}>
                        <Text style={styles.linkItem}>• Invoice: {getDocName(currentProject.invoice_uri)}</Text>
                    </TouchableOpacity>
                ) : (
                    <TouchableOpacity onPress={() => pickDocument('invoice_uri')}>
                        <Text style={styles.actionLink}>+ Upload Invoice</Text>
                    </TouchableOpacity>
                )}

                {currentProject.plan_uri ? (
                    <TouchableOpacity style={{ marginTop: 10 }} onPress={() => openDocument(currentProject.plan_uri)}>
                        <Text style={styles.linkItem}>• Plan: {getDocName(currentProject.plan_uri)}</Text>
                    </TouchableOpacity>
                ) : (
                    <TouchableOpacity style={{ marginTop: 10 }} onPress={() => pickDocument('plan_uri')}>
                        <Text style={styles.actionLink}>+ Upload Architecture Plan</Text>
                    </TouchableOpacity>
                )}
            </View>

            {/* Description at the bottom */}
            <View style={styles.descBlock}>
                <Text style={styles.descLabel}>Description:</Text>
                <Text style={styles.descText}>{currentProject.description || 'No description provided.'}</Text>
            </View>
            
            <View style={{ height: 60 }} />

            {/* Modals */}
            <Modal visible={memberModalVisible} transparent animationType="fade">
                <View style={styles.modalBg}>
                    <View style={styles.modalCard}>
                        <Text style={styles.modalTitle}>Add Team Member</Text>
                        <TextInput style={styles.input} placeholder="Name *" placeholderTextColor="#666" value={newMemberData.name} onChangeText={t => setNewMemberData({...newMemberData, name: t})} />
                        <TextInput style={styles.input} placeholder="Role" placeholderTextColor="#666" value={newMemberData.role} onChangeText={t => setNewMemberData({...newMemberData, role: t})} />
                        <TextInput style={styles.input} placeholder="Contact Info (e.g. email)" placeholderTextColor="#666" value={newMemberData.contact_info} onChangeText={t => setNewMemberData({...newMemberData, contact_info: t})} />
                        <TextInput style={styles.input} placeholder="Total Shifts target (e.g. 120)" placeholderTextColor="#666" value={newMemberData.total_shifts} onChangeText={t => setNewMemberData({...newMemberData, total_shifts: t})} keyboardType="numeric" />
                        <TextInput style={styles.input} placeholder="Per Shift Rate ($) (e.g. 200)" placeholderTextColor="#666" value={newMemberData.shift_rate} onChangeText={t => setNewMemberData({...newMemberData, shift_rate: t})} keyboardType="numeric" />
                        
                        <View style={styles.modalActions}>
                            <TouchableOpacity onPress={() => setMemberModalVisible(false)}><Text style={styles.cancelText}>Cancel</Text></TouchableOpacity>
                            <TouchableOpacity onPress={handleAddMember}><Text style={styles.saveText}>Save Member</Text></TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#FFFFFF',
        padding: 20,
    },
    projectTitle: {
        fontSize: 28,
        fontWeight: 'bold',
        color: '#1E272E',
        marginBottom: 16,
    },
    metaGrid: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 16,
    },
    metaCol: {
        width: '48%',
    },
    metaItem: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        marginBottom: 16,
    },
    metaIcon: {
        marginRight: 10,
        marginTop: 2,
    },
    metaLabel: {
        fontSize: 11,
        color: '#7A8B99',
        fontWeight: 'bold',
        marginBottom: 2,
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    metaValue: {
        fontSize: 15,
        color: '#1E272E',
        fontWeight: '500',
    },
    descBlock: {
        marginTop: 16,
        marginBottom: 32,
    },
    descLabel: {
        color: '#1E272E',
        fontSize: 16,
        marginBottom: 4,
    },
    descText: {
        color: '#7A8B99',
        fontSize: 15,
    },
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 12,
        marginTop: 20,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#1E272E',
        marginRight: 12,
    },
    sectionIcon: {
        marginRight: 8,
    },
    addBtn: {
        backgroundColor: '#0D325E',
        paddingHorizontal: 12,
        paddingVertical: 4,
        borderRadius: 12,
    },
    addBtnText: {
        color: '#FFFFFF',
        fontSize: 12,
        fontWeight: 'bold',
    },
    listContainer: {
        paddingLeft: 10,
        marginBottom: 10,
    },
    memberCard: {
        marginBottom: 12,
    },
    linkItem: {
        color: '#0D325E',
        fontSize: 15,
        fontWeight: '500',
        marginBottom: 4,
        textDecorationLine: 'underline',
    },
    memberMetaRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        marginLeft: 14,
        gap: 12,
    },
    memberMeta: {
        color: '#7A8B99',
        fontSize: 12,
    },
    memberMetaItem: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    actionLink: {
        color: '#7A8B99',
        fontSize: 15,
        fontWeight: '500',
    },
    emptyText: {
        color: '#7A8B99',
        fontStyle: 'italic',
    },
    modalBg: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    modalCard: {
        backgroundColor: '#F0F4F8',
        width: '100%',
        borderRadius: 24,
        padding: 24,
    },
    modalTitle: {
        color: '#1E272E',
        fontSize: 20,
        fontWeight: 'bold',
        marginBottom: 16,
    },
    input: {
        backgroundColor: '#FFFFFF',
        color: '#1E272E',
        borderRadius: 12,
        padding: 12,
        marginBottom: 16,
        borderWidth: 1,
        borderColor: '#E0E6ED',
    },
    modalActions: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        alignItems: 'center',
        marginTop: 8,
    },
    cancelText: {
        color: '#E74C3C',
        fontSize: 16,
        marginRight: 24,
    },
    saveText: {
        color: '#0D325E',
        fontSize: 16,
        fontWeight: 'bold',
    }
});
