import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Modal, Alert, Platform, Linking, Image, KeyboardAvoidingView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as IntentLauncher from 'expo-intent-launcher';
import { useIsFocused } from '@react-navigation/native';
import { 
    getTasksForProject, 
    getProjectMembers, 
    addProjectMember, 
    addTask, 
    updateProject,
    getProjects,
    getProjectPayments,
    addProjectPayment,
    deleteProjectPayment,
    getProjectPhotos,
    addProjectPhoto,
    deleteProjectPhoto,
    deleteProject,
    getProjectAIInsights
} from './api';
import { generateProjectReportHtml } from './reportGenerator';
import { exportPdf } from './pdfExporter';
import { useCurrency } from './CurrencyContext';
import { useThemeContext } from './ThemeContext';
import { error } from './logger';

export default function ProjectDetailScreen({ route, navigation }) {
    if (!route.params || !route.params.project || !route.params.project.id) {
        setTimeout(() => navigation.navigate('Main'), 0);
        return null;
    }

    const [currentProject, setCurrentProject] = useState(route.params.project);
    const [tasks, setTasks] = useState([]);
    const [members, setMembers] = useState([]);
    const [payments, setPayments] = useState([]);
    const [photos, setPhotos] = useState([]);
    const isFocused = useIsFocused();
    const { currency, formatAmount } = useCurrency();
    const { theme } = useThemeContext();
    const styles = getStyles(theme);
    
    const [aiInsights, setAiInsights] = useState(null);
    const [loadingAi, setLoadingAi] = useState(false);
    const [aiError, setAiError] = useState(null);

    const handleFetchAiInsights = async () => {
        setLoadingAi(true);
        setAiError(null);
        try {
            const data = await getProjectAIInsights(currentProject.id);
            setAiInsights(data);
        } catch (err) {
            setAiError(err.message || 'Failed to load AI Builder Insights');
        } finally {
            setLoadingAi(false);
        }
    };
    
    // UI State for modals
    const [memberModalVisible, setMemberModalVisible] = useState(false);
    const [newMemberData, setNewMemberData] = useState({
        name: '', role: '', contact_info: '', total_shifts: '', shift_rate: ''
    });

    const [taskModalVisible, setTaskModalVisible] = useState(false);
    const [newTaskDesc, setNewTaskDesc] = useState('');

    const [paymentModalVisible, setPaymentModalVisible] = useState(false);
    const [newPaymentData, setNewPaymentData] = useState({
        amount: '', category: 'Material', description: '', date: new Date().toLocaleDateString('en-GB')
    });

    const [exportModalVisible, setExportModalVisible] = useState(false);

    useEffect(() => {
        if (isFocused) {
            loadData();
        }
    }, [isFocused]);

    useEffect(() => {
        navigation.setOptions({
            headerTitle: '',
            headerBackTitle: 'Back to Projects',
            headerTintColor: theme.primary,
            headerStyle: { backgroundColor: theme.card },
            headerRight: () => (
                <TouchableOpacity onPress={() => navigation.navigate('ProjectForm', { project: currentProject })}>
                    <Ionicons name="pencil-outline" size={24} color={theme.primary} />
                </TouchableOpacity>
            )
        });
    }, [currentProject, navigation, theme]);

    const loadData = async () => {
        const t = await getTasksForProject(currentProject.id);
        const m = await getProjectMembers(currentProject.id);
        setTasks(t);
        setMembers(m);

        try {
            const p = await getProjectPayments(currentProject.id);
            setPayments(p);
        } catch (err) {
            error("Error loading payments:", err);
        }

        try {
            const ph = await getProjectPhotos(currentProject.id);
            setPhotos(ph);
        } catch (err) {
            error("Error loading photos:", err);
        }

        try {
            const projects = await getProjects();
            const updatedProj = projects.find(proj => proj.id === currentProject.id);
            if (updatedProj) {
                setCurrentProject(updatedProj);
            }
        } catch (err) {
            error("Error refreshing project details:", err);
        }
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

    const handleAddPayment = async () => {
        if (!newPaymentData.amount.trim() || isNaN(parseFloat(newPaymentData.amount))) {
            Alert.alert("Error", "Please enter a valid amount.");
            return;
        }
        await addProjectPayment(currentProject.id, newPaymentData);
        setPaymentModalVisible(false);
        setNewPaymentData({
            amount: '', category: 'Material', description: '', date: new Date().toLocaleDateString('en-GB')
        });
        loadData();
    };

    const handleDeletePayment = async (id) => {
        Alert.alert(
            "Delete Payment",
            "Are you sure you want to delete this payment?",
            [
                { text: "Cancel", style: "cancel" },
                { text: "Delete", style: "destructive", onPress: async () => {
                    await deleteProjectPayment(id);
                    loadData();
                }}
            ]
        );
    };

    const handleAddPhoto = async () => {
        try {
            const result = await DocumentPicker.getDocumentAsync({
                type: 'image/*',
                copyToCacheDirectory: true
            });
            if (!result.canceled && result.assets && result.assets.length > 0) {
                const asset = result.assets[0];
                await addProjectPhoto(currentProject.id, {
                    photo_uri: asset.uri,
                    description: asset.name || "Site Photo",
                    date_added: new Date().toLocaleDateString('en-GB')
                });
                loadData();
                Alert.alert('Success', 'Photo uploaded successfully!');
            }
        } catch (err) {
            Alert.alert('Error uploading photo', err.message);
        }
    };

    const handleDeletePhoto = async (id) => {
        Alert.alert(
            "Delete Photo",
            "Are you sure you want to delete this photo?",
            [
                { text: "Cancel", style: "cancel" },
                { text: "Delete", style: "destructive", onPress: async () => {
                    await deleteProjectPhoto(id);
                    loadData();
                }}
            ]
        );
    };

    const handleDeleteProject = () => {
        Alert.alert(
            "Delete Project",
            "Are you sure you want to delete this project? This action cannot be undone.",
            [
                { text: "Cancel", style: "cancel" },
                { 
                    text: "Delete", 
                    style: "destructive", 
                    onPress: async () => {
                        await deleteProject(currentProject.id);
                        navigation.goBack();
                    }
                }
            ]
        );
    };

    const handleExportReport = async (option) => {
        setExportModalVisible(false);
        const html = generateProjectReportHtml(currentProject, tasks, members, payments, currency.symbol);
        await exportPdf(html, `${currentProject.title}_Report`, option);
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
            error(err);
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

    const budget = parseFloat(currentProject.budget || 0);
    const spent = parseFloat(currentProject.spent || 0);
    const profit = budget - spent;

    return (
        <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
            {/* Header */}
            <Text style={styles.projectTitle}>{currentProject.title}</Text>
            
            {/* Professional Grid Metadata */}
            <View style={styles.metaGrid}>
                {/* Column 1 */}
                <View style={styles.metaCol}>
                    <View style={styles.metaItem}>
                        <Ionicons name="location-outline" size={16} color={theme.textSecondary} style={styles.metaIcon} />
                        <View>
                            <Text style={styles.metaLabel}>Location</Text>
                            <Text style={styles.metaValue}>{currentProject.location || 'N/A'}</Text>
                        </View>
                    </View>
                    <View style={styles.metaItem}>
                        <Ionicons name="time-outline" size={16} color={theme.textSecondary} style={styles.metaIcon} />
                        <View>
                            <Text style={styles.metaLabel}>Start Date</Text>
                            <Text style={styles.metaValue}>{currentProject.start_date || 'N/A'}</Text>
                        </View>
                    </View>
                </View>

                {/* Column 2 */}
                <View style={styles.metaCol}>
                    <View style={styles.metaItem}>
                        <Ionicons name="checkmark-circle-outline" size={16} color={theme.textSecondary} style={styles.metaIcon} />
                        <View>
                            <Text style={styles.metaLabel}>Status</Text>
                            <Text style={[
                                styles.metaValue,
                                currentProject.status === 'Active' && { color: theme.success },
                                currentProject.status === 'Planned' && { color: theme.warning },
                                currentProject.status === 'Terminated' && { color: theme.danger }
                            ]}>{currentProject.status}</Text>
                        </View>
                    </View>
                    <View style={styles.metaItem}>
                        <Ionicons name="calendar-outline" size={16} color={theme.textSecondary} style={styles.metaIcon} />
                        <View>
                            <Text style={styles.metaLabel}>Deadline</Text>
                            <Text style={styles.metaValue}>{currentProject.deadline || 'No Deadline'}</Text>
                        </View>
                    </View>
                </View>
            </View>

            {/* Client info below grid */}
            <View style={[styles.metaItem, { marginBottom: 20 }]}>
                <Ionicons name="person-outline" size={16} color={theme.textSecondary} style={styles.metaIcon} />
                <View>
                    <Text style={styles.metaLabel}>Client</Text>
                    <Text style={styles.metaValue}>{currentProject.client_name || 'Internal (N/A)'}</Text>
                </View>
            </View>

            {/* AI Builder Insights Card */}
            <View style={[styles.profitCard, { borderColor: theme.primary, borderWidth: 1.5, backgroundColor: theme.primary + '0A', marginBottom: 20 }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <Ionicons name="sparkles" size={20} color={theme.primary} style={{ marginRight: 8 }} />
                        <Text style={[styles.cardHeader, { marginBottom: 0, color: theme.primary }]}>AI Builder Insights</Text>
                    </View>
                    <TouchableOpacity 
                        style={{ backgroundColor: theme.primary, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16 }}
                        onPress={handleFetchAiInsights}
                        disabled={loadingAi}
                    >
                        <Text style={{ color: '#fff', fontSize: 12, fontWeight: 'bold' }}>
                            {loadingAi ? 'Analyzing...' : aiInsights ? 'Refresh AI' : '✨ Analyze Health'}
                        </Text>
                    </TouchableOpacity>
                </View>

                {!aiInsights && !loadingAi && !aiError && (
                    <Text style={{ color: theme.textSecondary, fontSize: 13, lineHeight: 18 }}>
                        Get instant AI recommendations, cost audit, schedule health check, and insider tips tailored for builders in {currentProject.location || 'this region'}.
                    </Text>
                )}

                {loadingAi && (
                    <View style={{ paddingVertical: 20, alignItems: 'center' }}>
                        <Text style={{ color: theme.primary, fontWeight: '600', marginBottom: 4 }}>Consulting Google Gemini AI...</Text>
                        <Text style={{ color: theme.textSecondary, fontSize: 12 }}>Evaluating live budget, tasks, and regional rates</Text>
                    </View>
                )}

                {aiError && (
                    <Text style={{ color: theme.danger, fontSize: 13, marginTop: 8 }}>⚠️ {aiError}</Text>
                )}

                {aiInsights && !loadingAi && (
                    <View style={{ marginTop: 8 }}>
                        {/* Health Score Row */}
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: theme.card, padding: 12, borderRadius: 10, marginBottom: 12 }}>
                            <View>
                                <Text style={{ fontSize: 12, color: theme.textSecondary }}>Overall Project Health</Text>
                                <Text style={{ fontSize: 16, fontWeight: 'bold', color: theme.text, marginTop: 2 }}>{aiInsights.status_summary}</Text>
                            </View>
                            <View style={{ alignItems: 'flex-end' }}>
                                <Text style={{ fontSize: 22, fontWeight: '800', color: aiInsights.health_score >= 75 ? theme.success : aiInsights.health_score >= 50 ? theme.warning : theme.danger }}>
                                    {aiInsights.health_score}/100
                                </Text>
                            </View>
                        </View>

                        {/* Financial Analysis */}
                        {aiInsights.financial_analysis && (
                            <View style={{ marginBottom: 12 }}>
                                <Text style={{ fontSize: 13, fontWeight: 'bold', color: theme.text, marginBottom: 4 }}>💰 Cost & Budget Audit ({aiInsights.financial_analysis.status})</Text>
                                <Text style={{ fontSize: 12, color: theme.textSecondary, lineHeight: 17 }}>{aiInsights.financial_analysis.commentary}</Text>
                                {aiInsights.financial_analysis.projected_final_cost && (
                                    <Text style={{ fontSize: 12, color: theme.primary, fontWeight: '600', marginTop: 4 }}>Projected Final Cost: {aiInsights.financial_analysis.projected_final_cost}</Text>
                                )}
                            </View>
                        )}

                        {/* Schedule Analysis */}
                        {aiInsights.schedule_analysis && (
                            <View style={{ marginBottom: 12 }}>
                                <Text style={{ fontSize: 13, fontWeight: 'bold', color: theme.text, marginBottom: 4 }}>⏱ Schedule Audit ({aiInsights.schedule_analysis.status} - {aiInsights.schedule_analysis.completion_percentage}% done)</Text>
                                <Text style={{ fontSize: 12, color: theme.textSecondary, lineHeight: 17 }}>{aiInsights.schedule_analysis.commentary}</Text>
                            </View>
                        )}

                        {/* Insider Tips */}
                        {aiInsights.insider_tips && aiInsights.insider_tips.length > 0 && (
                            <View style={{ marginTop: 4 }}>
                                <Text style={{ fontSize: 13, fontWeight: 'bold', color: theme.primary, marginBottom: 8 }}>💡 Builder Insider Recommendations</Text>
                                {aiInsights.insider_tips.map((tip, idx) => (
                                    <View key={idx} style={{ backgroundColor: theme.card, padding: 10, borderRadius: 8, marginBottom: 8, borderLeftWidth: 3, borderLeftColor: theme.primary }}>
                                        <Text style={{ fontSize: 12, fontWeight: 'bold', color: theme.text }}>[{tip.category}] {tip.title}</Text>
                                        <Text style={{ fontSize: 11, color: theme.textSecondary, marginTop: 2, lineHeight: 16 }}>{tip.tip}</Text>
                                    </View>
                                ))}
                            </View>
                        )}

                        {/* Action Items */}
                        {aiInsights.action_items && aiInsights.action_items.length > 0 && (
                            <View style={{ marginTop: 6, backgroundColor: theme.danger + '10', padding: 10, borderRadius: 8 }}>
                                <Text style={{ fontSize: 12, fontWeight: 'bold', color: theme.danger, marginBottom: 4 }}>⚠️ Immediate Action Required:</Text>
                                {aiInsights.action_items.map((item, idx) => (
                                    <Text key={idx} style={{ fontSize: 11, color: theme.text, marginBottom: 2 }}>• {item}</Text>
                                ))}
                            </View>
                        )}
                    </View>
                )}
            </View>

            {/* Finance Tracker card */}
            <View style={styles.profitCard}>
                <Text style={styles.cardHeader}>Finance Tracker</Text>
                
                <View style={styles.mainMetrics}>
                    <View style={styles.metricItemBox}>
                        <Text style={styles.metricLabelText}>Budget</Text>
                        <Text style={[styles.metricValText, { color: theme.primary }]}>{formatAmount(budget)}</Text>
                    </View>
                    <View style={styles.metricItemBox}>
                        <Text style={styles.metricLabelText}>Spent</Text>
                        <Text style={[styles.metricValText, { color: theme.warning }]}>{formatAmount(spent)}</Text>
                    </View>
                    <View style={styles.metricItemBox}>
                        <Text style={styles.metricLabelText}>Profit Left</Text>
                        <Text style={[styles.metricValText, { color: profit >= 0 ? theme.success : theme.danger }]}>
                            {formatAmount(profit)}
                        </Text>
                    </View>
                </View>

                <View style={styles.divider} />

                <Text style={styles.breakdownTitle}>Cost Breakdown</Text>
                <View style={styles.breakdownGrid}>
                    <View style={styles.breakdownItem}>
                        <Text style={styles.breakdownLabel}>Material Cost</Text>
                        <Text style={styles.breakdownVal}>{formatAmount(currentProject.material_cost || 0)}</Text>
                    </View>
                    <View style={styles.breakdownItem}>
                        <Text style={styles.breakdownLabel}>Labour Cost</Text>
                        <Text style={styles.breakdownVal}>{formatAmount(currentProject.labour_cost || 0)}</Text>
                    </View>
                    <View style={styles.breakdownItem}>
                        <Text style={styles.breakdownLabel}>Other Expenses</Text>
                        <Text style={styles.breakdownVal}>{formatAmount(currentProject.other_expenses || 0)}</Text>
                    </View>
                </View>
            </View>

            {/* Payments & Invoices Section */}
            <View style={styles.sectionHeader}>
                <Ionicons name="receipt-outline" size={20} color={theme.text} style={styles.sectionIcon} />
                <Text style={styles.sectionTitle}>Payments & Expenses</Text>
                <TouchableOpacity style={styles.addBtn} onPress={() => setPaymentModalVisible(true)}>
                    <Text style={styles.addBtnText}>+ Add</Text>
                </TouchableOpacity>
            </View>
            <View style={styles.listContainer}>
                {payments.length === 0 ? <Text style={styles.emptyText}>No payments logged yet.</Text> : null}
                {payments.map(p => (
                    <View key={p.id} style={styles.paymentCard}>
                        <View style={styles.paymentInfo}>
                            <Text style={styles.paymentDesc}>{p.description || 'No description'}</Text>
                            <Text style={styles.paymentMeta}>{p.date} • <Text style={styles.categoryPill}>{p.category}</Text></Text>
                        </View>
                        <View style={styles.paymentRight}>
                            <Text style={styles.paymentAmount}>{formatAmount(p.amount)}</Text>
                            <TouchableOpacity onPress={() => handleDeletePayment(p.id)} style={styles.deleteBtn}>
                                <Ionicons name="trash-outline" size={16} color={theme.danger} />
                            </TouchableOpacity>
                        </View>
                    </View>
                ))}
            </View>

            {/* Team Members Section */}
            <View style={styles.sectionHeader}>
                <Ionicons name="people-outline" size={20} color={theme.text} style={styles.sectionIcon} />
                <Text style={styles.sectionTitle}>Team Members</Text>
                <TouchableOpacity style={styles.addBtn} onPress={() => setMemberModalVisible(true)}>
                    <Text style={styles.addBtnText}>+ Add</Text>
                </TouchableOpacity>
            </View>
            <View style={styles.listContainer}>
                {members.length === 0 ? <Text style={styles.emptyText}>No team members assigned.</Text> : null}
                {members.map(m => (
                    <View key={m.id} style={[styles.memberCard, { flexDirection: 'row', alignItems: 'center' }]}>
                        <TouchableOpacity style={{ flex: 1 }} onPress={() => navigation.navigate('MemberProfile', { member: m })}>
                            <Text style={styles.linkItem}>• {m.name} - {m.role}</Text>
                            {(m.contact_info || m.total_shifts || m.shift_rate) && (
                                <View style={styles.memberMetaRow}>
                                    {m.contact_info ? (
                                        <View style={styles.memberMetaItem}>
                                            <Ionicons name="call-outline" size={12} color={theme.textSecondary} />
                                            <Text style={styles.memberMeta}> {m.contact_info}</Text>
                                        </View>
                                    ) : null}
                                    {m.total_shifts ? (
                                        <View style={styles.memberMetaItem}>
                                            <Ionicons name="time-outline" size={12} color={theme.textSecondary} />
                                            <Text style={styles.memberMeta}> Shifts: {m.total_shifts}</Text>
                                        </View>
                                    ) : null}
                                    {m.shift_rate ? (
                                        <View style={styles.memberMetaItem}>
                                            <Ionicons name="cash-outline" size={12} color={theme.textSecondary} />
                                            <Text style={styles.memberMeta}> Rate: {formatAmount(m.shift_rate)}/shift</Text>
                                        </View>
                                    ) : null}
                                </View>
                            )}
                        </TouchableOpacity>
                        {m.contact_info ? (
                            <TouchableOpacity 
                                onPress={() => Linking.openURL(`tel:${m.contact_info}`)}
                                style={{ padding: 8, backgroundColor: theme.primary + '20', borderRadius: 20, marginLeft: 10 }}
                            >
                                <Ionicons name="call" size={20} color={theme.primary} />
                            </TouchableOpacity>
                        ) : null}
                    </View>
                ))}
            </View>

            {/* Site Photos Section */}
            <View style={styles.sectionHeader}>
                <Ionicons name="images-outline" size={20} color={theme.text} style={styles.sectionIcon} />
                <Text style={styles.sectionTitle}>Site Photos</Text>
                <TouchableOpacity style={styles.addBtn} onPress={handleAddPhoto}>
                    <Text style={styles.addBtnText}>+ Upload</Text>
                </TouchableOpacity>
            </View>
            <View style={styles.listContainer}>
                {photos.length === 0 ? <Text style={styles.emptyText}>No site photos uploaded yet.</Text> : null}
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.photoGallery}>
                    {photos.map(ph => (
                        <View key={ph.id} style={styles.photoContainer}>
                            <Image source={{ uri: ph.photo_uri }} style={styles.photoImage} />
                            <Text style={styles.photoDesc} numberOfLines={1}>{ph.description}</Text>
                            <TouchableOpacity onPress={() => handleDeletePhoto(ph.id)} style={styles.deletePhotoIcon}>
                                <Ionicons name="close-circle" size={20} color={theme.danger} />
                            </TouchableOpacity>
                        </View>
                    ))}
                </ScrollView>
            </View>

            {/* Documents Section */}
            <View style={styles.sectionHeader}>
                <Ionicons name="document-text-outline" size={20} color={theme.text} style={styles.sectionIcon} />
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

            {/* Description */}
            <View style={styles.descBlock}>
                <Text style={styles.descLabel}>Description:</Text>
                <Text style={styles.descText}>{currentProject.description || 'No description provided.'}</Text>
            </View>

            {/* Export PDF Report Button */}
            <TouchableOpacity style={styles.exportReportBtn} onPress={() => setExportModalVisible(true)}>
                <Ionicons name="document-attach-outline" size={20} color="#FFFFFF" style={{ marginRight: 8 }} />
                <Text style={styles.exportReportBtnText}>Generate & Export PDF Report</Text>
            </TouchableOpacity>

            {/* Delete Project Button */}
            <TouchableOpacity style={styles.deleteProjectBtn} onPress={handleDeleteProject}>
                <Ionicons name="trash-outline" size={20} color={theme.danger} style={{ marginRight: 8 }} />
                <Text style={styles.deleteProjectBtnText}>Delete Project</Text>
            </TouchableOpacity>
            
            <View style={{ height: 60 }} />

            {/* Member Modal */}
            <Modal visible={memberModalVisible} transparent animationType="fade">
                <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalBg}>
                    <View style={styles.modalCard}>
                        <Text style={styles.modalTitle}>Add Team Member</Text>
                        <TextInput style={styles.input} placeholder="Name *" placeholderTextColor={theme.textSecondary} value={newMemberData.name} onChangeText={t => setNewMemberData({...newMemberData, name: t})} />
                        <TextInput style={styles.input} placeholder="Role" placeholderTextColor={theme.textSecondary} value={newMemberData.role} onChangeText={t => setNewMemberData({...newMemberData, role: t})} />
                        <TextInput style={styles.input} placeholder="Contact Info (e.g. email)" placeholderTextColor={theme.textSecondary} value={newMemberData.contact_info} onChangeText={t => setNewMemberData({...newMemberData, contact_info: t})} />
                        <TextInput style={styles.input} placeholder="Total Shifts target (e.g. 120)" placeholderTextColor={theme.textSecondary} value={newMemberData.total_shifts} onChangeText={t => setNewMemberData({...newMemberData, total_shifts: t})} keyboardType="numeric" />
                        <TextInput style={styles.input} placeholder={`Per Shift Rate (${currency.symbol}) (e.g. 200)`} placeholderTextColor={theme.textSecondary} value={newMemberData.shift_rate} onChangeText={t => setNewMemberData({...newMemberData, shift_rate: t})} keyboardType="numeric" />
                        
                        <View style={styles.modalActions}>
                            <TouchableOpacity onPress={() => setMemberModalVisible(false)}><Text style={styles.cancelText}>Cancel</Text></TouchableOpacity>
                            <TouchableOpacity onPress={handleAddMember}><Text style={styles.saveText}>Save Member</Text></TouchableOpacity>
                        </View>
                    </View>
                </KeyboardAvoidingView>
            </Modal>

            {/* Payment Modal */}
            <Modal visible={paymentModalVisible} transparent animationType="fade">
                <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalBg}>
                    <View style={styles.modalCard}>
                        <Text style={styles.modalTitle}>Add Payment / Expense</Text>
                        
                        <Text style={styles.modalLabel}>Category</Text>
                        <View style={styles.categorySelectRow}>
                            {['Material', 'Labour', 'Other'].map(cat => {
                                const isSelected = newPaymentData.category === cat;
                                return (
                                    <TouchableOpacity 
                                        key={cat} 
                                        style={[styles.categoryPillBtn, isSelected && styles.categoryPillBtnSelected]}
                                        onPress={() => setNewPaymentData({ ...newPaymentData, category: cat })}
                                    >
                                        <Text style={[styles.categoryPillBtnText, isSelected && styles.categoryPillBtnTextSelected]}>{cat}</Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>

                        <Text style={styles.modalLabel}>Amount ({currency.symbol})</Text>
                        <TextInput style={styles.input} placeholder="e.g. 1500" placeholderTextColor={theme.textSecondary} value={newPaymentData.amount} onChangeText={t => setNewPaymentData({...newPaymentData, amount: t})} keyboardType="numeric" />
                        
                        <Text style={styles.modalLabel}>Date</Text>
                        <TextInput style={styles.input} placeholder="DD/MM/YYYY" placeholderTextColor={theme.textSecondary} value={newPaymentData.date} onChangeText={t => setNewPaymentData({...newPaymentData, date: t})} />
                        
                        <Text style={styles.modalLabel}>Description</Text>
                        <TextInput style={styles.input} placeholder="e.g. Concrete mix delivery" placeholderTextColor={theme.textSecondary} value={newPaymentData.description} onChangeText={t => setNewPaymentData({...newPaymentData, description: t})} />
                        
                        <View style={styles.modalActions}>
                            <TouchableOpacity onPress={() => setPaymentModalVisible(false)}><Text style={styles.cancelText}>Cancel</Text></TouchableOpacity>
                            <TouchableOpacity onPress={handleAddPayment}><Text style={styles.saveText}>Save Payment</Text></TouchableOpacity>
                        </View>
                    </View>
                </KeyboardAvoidingView>
            </Modal>

            {/* Export Modal */}
            <Modal visible={exportModalVisible} transparent animationType="fade">
                <View style={styles.modalBg}>
                    <View style={styles.modalCard}>
                        <Text style={styles.modalTitle}>Export Project Report</Text>
                        <Text style={{ fontSize: 14, color: theme.textSecondary, marginBottom: 20 }}>Select how you would like to export the PDF report for this project:</Text>
                        
                        <TouchableOpacity style={[styles.button, { backgroundColor: '#3182CE', marginBottom: 12 }]} onPress={() => handleExportReport('download')}>
                            <Text style={styles.buttonText}>Download PDF</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={[styles.button, { backgroundColor: '#38A169', marginBottom: 12 }]} onPress={() => handleExportReport('share')}>
                            <Text style={styles.buttonText}>Share PDF</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={[styles.button, { backgroundColor: '#805AD5', marginBottom: 24 }]} onPress={() => handleExportReport('email')}>
                            <Text style={styles.buttonText}>Email PDF</Text>
                        </TouchableOpacity>
                        
                        <TouchableOpacity style={{ alignItems: 'center' }} onPress={() => setExportModalVisible(false)}>
                            <Text style={{ color: theme.danger, fontWeight: 'bold' }}>Cancel</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>

        </ScrollView>
    );
}

const getStyles = (theme) => StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: theme.background,
        padding: 20,
    },
    projectTitle: {
        fontSize: 22,
        fontWeight: 'bold',
        color: theme.text,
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
        fontSize: 12,
        color: theme.textSecondary,
        fontWeight: 'normal',
        marginBottom: 2,
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    metaValue: {
        fontSize: 14,
        color: theme.text,
        fontWeight: 'normal',
    },
    descBlock: {
        marginTop: 16,
        marginBottom: 24,
    },
    descLabel: {
        color: theme.text,
        fontSize: 16,
        fontWeight: '600',
        marginBottom: 4,
    },
    descText: {
        color: theme.textSecondary,
        fontSize: 14,
    },
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 12,
        marginTop: 20,
    },
    sectionTitle: {
        fontSize: 16,
        fontWeight: '600',
        color: theme.text,
        marginRight: 12,
    },
    sectionIcon: {
        marginRight: 8,
    },
    addBtn: {
        backgroundColor: theme.primary,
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
        color: theme.primary,
        fontSize: 14,
        fontWeight: 'normal',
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
        color: theme.textSecondary,
        fontSize: 12,
    },
    memberMetaItem: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    actionLink: {
        color: theme.textSecondary,
        fontSize: 14,
        fontWeight: 'normal',
    },
    emptyText: {
        color: theme.textSecondary,
        fontStyle: 'italic',
        fontSize: 14,
    },
    modalBg: {
        flex: 1,
        backgroundColor: theme.overlay,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    modalCard: {
        backgroundColor: theme.card,
        width: '100%',
        borderRadius: 24,
        padding: 24,
    },
    modalTitle: {
        color: theme.text,
        fontSize: 20,
        fontWeight: 'bold',
        marginBottom: 16,
    },
    modalLabel: {
        fontSize: 12,
        fontWeight: '600',
        color: theme.textSecondary,
        marginBottom: 6,
    },
    input: {
        backgroundColor: theme.inputBackground,
        color: theme.text,
        borderRadius: 12,
        padding: 12,
        marginBottom: 16,
        borderWidth: 1,
        borderColor: theme.border,
    },
    modalActions: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        alignItems: 'center',
        marginTop: 8,
    },
    cancelText: {
        color: theme.danger,
        fontSize: 16,
        marginRight: 24,
    },
    saveText: {
        color: theme.primary,
        fontSize: 16,
        fontWeight: 'bold',
    },
    button: {
        backgroundColor: theme.primary,
        borderRadius: 12,
        padding: 16,
        alignItems: 'center',
    },
    buttonText: {
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: 'bold',
    },
    profitCard: {
        backgroundColor: theme.cardSecondary,
        borderWidth: 1,
        borderColor: theme.border,
        borderRadius: 16,
        padding: 16,
        marginBottom: 20,
    },
    cardHeader: {
        fontSize: 16,
        fontWeight: '600',
        color: theme.text,
        marginBottom: 12,
    },
    mainMetrics: {
        flexDirection: 'row',
        justifyContent: 'space-between',
    },
    metricItemBox: {
        alignItems: 'center',
        flex: 1,
    },
    metricLabelText: {
        fontSize: 12,
        color: theme.textSecondary,
        fontWeight: 'normal',
        textTransform: 'uppercase',
    },
    metricValText: {
        fontSize: 16,
        fontWeight: 'bold',
        marginTop: 4,
    },
    divider: {
        height: 1,
        backgroundColor: theme.border,
        marginVertical: 12,
    },
    breakdownTitle: {
        fontSize: 13,
        fontWeight: 'bold',
        color: theme.text,
        marginBottom: 8,
    },
    breakdownGrid: {
        flexDirection: 'row',
        justifyContent: 'space-between',
    },
    breakdownItem: {
        flex: 1,
    },
    breakdownLabel: {
        fontSize: 12,
        color: theme.textSecondary,
    },
    breakdownVal: {
        fontSize: 14,
        fontWeight: 'normal',
        color: theme.text,
        marginTop: 2,
    },
    paymentCard: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        backgroundColor: theme.cardSecondary,
        borderWidth: 1,
        borderColor: theme.border,
        borderRadius: 12,
        padding: 12,
        marginBottom: 8,
    },
    paymentInfo: {
        flex: 1,
    },
    paymentDesc: {
        fontSize: 14,
        fontWeight: 'normal',
        color: theme.text,
    },
    paymentMeta: {
        fontSize: 12,
        color: theme.textSecondary,
        marginTop: 4,
    },
    categoryPill: {
        fontWeight: 'bold',
        color: theme.textSecondary,
        textTransform: 'uppercase',
    },
    paymentRight: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    paymentAmount: {
        fontSize: 14,
        fontWeight: 'normal',
        color: theme.text,
        marginRight: 12,
    },
    deleteBtn: {
        padding: 4,
    },
    photoGallery: {
        flexDirection: 'row',
        marginTop: 8,
        marginBottom: 8,
    },
    photoContainer: {
        marginRight: 12,
        position: 'relative',
        width: 100,
    },
    photoImage: {
        width: 100,
        height: 100,
        borderRadius: 8,
        backgroundColor: theme.border,
    },
    photoDesc: {
        fontSize: 12,
        color: theme.textSecondary,
        marginTop: 4,
        textAlign: 'center',
    },
    deletePhotoIcon: {
        position: 'absolute',
        top: -6,
        right: -6,
        backgroundColor: theme.background,
        borderRadius: 10,
    },
    exportReportBtn: {
        backgroundColor: theme.primary, // #2B6CB0
        borderRadius: 12,
        padding: 16,
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: 24,
        marginBottom: 40,
    },
    exportReportBtnText: {
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: 'bold',
    },
    categorySelectRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 16,
    },
    categoryPillBtn: {
        flex: 1,
        borderWidth: 1,
        borderColor: theme.border,
        borderRadius: 8,
        paddingVertical: 10,
        alignItems: 'center',
        marginHorizontal: 4,
        backgroundColor: theme.inputBackground,
    },
    categoryPillBtnSelected: {
        borderColor: theme.primary,
        backgroundColor: theme.primary,
    },
    categoryPillBtnText: {
        fontSize: 13,
        fontWeight: '600',
        color: theme.textSecondary,
    },
    categoryPillBtnTextSelected: {
        color: '#FFFFFF',
    },
    deleteProjectBtn: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 16,
        borderRadius: 16,
        marginTop: 12,
        backgroundColor: theme.isDark ? 'rgba(255, 107, 107, 0.1)' : 'rgba(231, 76, 60, 0.1)',
        borderWidth: 1,
        borderColor: theme.danger,
    },
    deleteProjectBtnText: {
        color: theme.danger,
        fontSize: 16,
        fontWeight: 'bold',
    }
});
