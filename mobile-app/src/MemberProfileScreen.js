import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, ScrollView, Modal, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useIsFocused } from '@react-navigation/native';
import { 
    getMemberLogs, 
    addMemberLog, 
    deleteMemberLog, 
    deleteProjectMember,
    getProjectMembers
} from './api';
import { generateWorkerReportHtml } from './reportGenerator';
import { exportPdf } from './pdfExporter';
import { useCurrency } from './CurrencyContext';
import { useThemeContext } from './ThemeContext';
import { error } from './logger';

export default function MemberProfileScreen({ route, navigation }) {
    if (!route.params || !route.params.member || !route.params.member.id) {
        setTimeout(() => navigation.goBack(), 0);
        return null;
    }
    const { member } = route.params;

    const [logs, setLogs] = useState([]);
    const [currentMember, setCurrentMember] = useState(member);
    const [paymentModalVisible, setPaymentModalVisible] = useState(false);
    const [newPaymentData, setNewPaymentData] = useState({
        amount: '', date: new Date().toLocaleDateString('en-GB'), description: ''
    });
    const [exportModalVisible, setExportModalVisible] = useState(false);
    const isFocused = useIsFocused();
    const { currency } = useCurrency();
    const { theme } = useThemeContext();
    const styles = getStyles(theme);

    // Stats calculated dynamically from backend
    const shiftsDone = currentMember.shifts_done || 0;
    const holidays = currentMember.holidays || 0;
    const moneyPaid = currentMember.money_paid || 0;

    const totalShiftsTarget = parseInt(currentMember.total_shifts) || 0;
    const pendingShifts = Math.max(0, totalShiftsTarget - shiftsDone);
    const shiftRate = parseFloat(currentMember.shift_rate) || 0;
    const totalMoneyOwed = shiftsDone * shiftRate;
    const moneyPending = totalMoneyOwed - moneyPaid;

    React.useLayoutEffect(() => {
        navigation.setOptions({
            headerTitle: 'Worker Profile',
            headerBackTitle: 'Back',
            headerTintColor: theme.primary,
            headerStyle: { backgroundColor: theme.card },
            headerRight: () => (
                <TouchableOpacity style={styles.deleteHeaderBtn} onPress={handleDeleteMember}>
                    <Ionicons name="trash-outline" size={20} color={theme.danger} />
                </TouchableOpacity>
            ),
        });
    }, [navigation, theme]);

    useEffect(() => {
        if (isFocused) {
            loadData();
        }
    }, [isFocused]);

    const loadData = async () => {
        try {
            const memberLogs = await getMemberLogs(member.id);
            setLogs(memberLogs);
            
            // Refresh member stats dynamically from the project members list
            const allMembers = await getProjectMembers(member.project_id);
            const updatedMember = allMembers.find(m => m.id === member.id);
            if (updatedMember) {
                setCurrentMember(updatedMember);
            }
        } catch (err) {
            error("Error loading member logs:", err);
        }
    };

    const handleAddShift = async () => {
        const today = new Date().toLocaleDateString('en-GB');
        try {
            await addMemberLog(member.id, {
                type: 'shift',
                amount: '0',
                date: today,
                description: 'Completed shift'
            });
            loadData();
        } catch (err) {
            Alert.alert("Error", err.message);
        }
    };

    const handleAddHoliday = async () => {
        const today = new Date().toLocaleDateString('en-GB');
        try {
            await addMemberLog(member.id, {
                type: 'holiday',
                amount: '0',
                date: today,
                description: 'Took holiday'
            });
            loadData();
        } catch (err) {
            Alert.alert("Error", err.message);
        }
    };

    const handleAddPaymentLog = async () => {
        if (!newPaymentData.amount.trim() || isNaN(parseFloat(newPaymentData.amount))) {
            Alert.alert("Error", "Please enter a valid amount.");
            return;
        }
        try {
            await addMemberLog(member.id, {
                type: 'payment',
                amount: newPaymentData.amount,
                date: newPaymentData.date,
                description: newPaymentData.description || 'Logged payment'
            });
            setPaymentModalVisible(false);
            setNewPaymentData({ amount: '', date: new Date().toLocaleDateString('en-GB'), description: '' });
            loadData();
        } catch (err) {
            Alert.alert("Error", err.message);
        }
    };

    const handleDeleteLog = async (logId) => {
        Alert.alert(
            "Delete Log Entry",
            "Are you sure you want to delete this activity log?",
            [
                { text: "Cancel", style: "cancel" },
                { text: "Delete", style: "destructive", onPress: async () => {
                    await deleteMemberLog(logId);
                    loadData();
                }}
            ]
        );
    };

    const handleDeleteMember = () => {
        Alert.alert('Delete Team Member', 'Are you sure you want to remove this member from the project?', [
            { text: 'Cancel', style: 'cancel' },
            { 
                text: 'Delete', 
                style: 'destructive',
                onPress: async () => {
                    await deleteProjectMember(member.id);
                    navigation.goBack();
                } 
            }
        ]);
    };

    const handleExportReport = async (option) => {
        setExportModalVisible(false);
        const html = generateWorkerReportHtml(currentMember, logs, currency.symbol);
        await exportPdf(html, `${currentMember.name}_Worker_Report`, option);
    };

    return (
        <ScrollView style={styles.container} contentContainerStyle={{ alignItems: 'center', paddingTop: 20 }}>
            {/* Header Card */}
            <View style={styles.headerCard}>
                <View style={styles.avatarPlaceholder}>
                    <Text style={styles.avatarIcon}>👤</Text>
                </View>
                <Text style={styles.name}>{currentMember.name}</Text>
                <Text style={styles.role}>{currentMember.role || 'Member'}</Text>
                <Text style={styles.contact}>Contact: {currentMember.contact_info || 'N/A'}</Text>
            </View>

            {/* Stats Grid */}
            <View style={styles.grid}>
                <View style={styles.statBox}>
                    <Text style={styles.statLabel}>Target Shifts</Text>
                    <Text style={styles.statValue}>{totalShiftsTarget}</Text>
                </View>
                <View style={styles.statBox}>
                    <Text style={styles.statLabel}>Shifts Done</Text>
                    <Text style={styles.statValue}>{shiftsDone}</Text>
                </View>
                <View style={styles.statBox}>
                    <Text style={styles.statLabel}>Pending Shifts</Text>
                    <Text style={styles.statValue}>{pendingShifts}</Text>
                </View>
                <View style={styles.statBox}>
                    <Text style={styles.statLabel}>Holidays</Text>
                    <Text style={styles.statValue}>{holidays}</Text>
                </View>

                <View style={styles.statBox}>
                    <Text style={styles.statLabel}>Rate/Shift</Text>
                    <Text style={styles.statValue}>{currency.symbol}{shiftRate}</Text>
                </View>
                <View style={[styles.statBox, { flex: 2 }]}>
                    <Text style={styles.statLabel}>Total Paid</Text>
                    <Text style={styles.statValue}>{currency.symbol}{moneyPaid}</Text>
                </View>
                <View style={[styles.statBox, { flex: 2 }]}>
                    <Text style={styles.statLabel}>Pending Amount</Text>
                    <Text style={[styles.statValue, { color: moneyPending >= 0 ? theme.warning : theme.danger }]}>{currency.symbol}{moneyPending}</Text>
                </View>
            </View>

            {/* Action Buttons */}
            <View style={styles.actionsRow}>
                <TouchableOpacity style={[styles.actionBtn, styles.shiftBtn]} onPress={handleAddShift}>
                    <Text style={styles.shiftBtnText}>+1 Shift Done</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.actionBtn, styles.holidayBtn]} onPress={handleAddHoliday}>
                    <Text style={styles.holidayBtnText}>+1 Holiday</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.actionBtn, styles.payBtn]} onPress={() => setPaymentModalVisible(true)}>
                    <Text style={styles.payBtnText}>Pay Worker</Text>
                </TouchableOpacity>
            </View>

            {/* Logs History Section */}
            <View style={styles.logsSection}>
                <Text style={styles.logsSectionTitle}>Activity Logs</Text>
                {logs.length === 0 ? (
                    <Text style={styles.emptyText}>No shift logs or payments recorded.</Text>
                ) : (
                    logs.map(log => {
                        let icon = "calendar-outline";
                        let iconColor = theme.primary;
                        if (log.type === "holiday") {
                            icon = "airplane-outline";
                            iconColor = "#805AD5"; // Purple for holiday
                        } else if (log.type === "payment") {
                            icon = "cash-outline";
                            iconColor = theme.success;
                        }
                        return (
                            <View key={log.id} style={styles.logCard}>
                                <Ionicons name={icon} size={20} color={iconColor} style={{ marginRight: 12 }} />
                                <View style={{ flex: 1 }}>
                                    <Text style={styles.logDesc}>{log.description || `${log.type.toUpperCase()}`}</Text>
                                    <Text style={styles.logMeta}>{log.date}</Text>
                                </View>
                                <View style={styles.logRight}>
                                    {log.type === 'payment' && (
                                        <Text style={styles.logAmount}>{currency.symbol}{parseFloat(log.amount).toLocaleString()}</Text>
                                    )}
                                    <TouchableOpacity onPress={() => handleDeleteLog(log.id)} style={{ padding: 4 }}>
                                        <Ionicons name="trash-outline" size={16} color={theme.danger} />
                                    </TouchableOpacity>
                                </View>
                            </View>
                        );
                    })
                )}
            </View>

            {/* Export PDF Report Button */}
            <TouchableOpacity style={styles.exportReportBtn} onPress={() => setExportModalVisible(true)}>
                <Ionicons name="document-attach-outline" size={20} color="#FFFFFF" style={{ marginRight: 8 }} />
                <Text style={styles.exportReportBtnText}>Generate Worker Report</Text>
            </TouchableOpacity>

            <View style={{ height: 60 }} />

            {/* Custom Payment Modal */}
            <Modal visible={paymentModalVisible} transparent animationType="fade">
                <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalBg}>
                    <View style={styles.modalCard}>
                        <Text style={styles.modalTitle}>Record Worker Payment</Text>
                        
                        <Text style={styles.modalLabel}>Amount Paid ({currency.symbol})</Text>
                        <TextInput style={styles.input} placeholder="e.g. 500" placeholderTextColor={theme.textSecondary} value={newPaymentData.amount} onChangeText={t => setNewPaymentData({...newPaymentData, amount: t})} keyboardType="numeric" />
                        
                        <Text style={styles.modalLabel}>Date</Text>
                        <TextInput style={styles.input} placeholder="DD/MM/YYYY" placeholderTextColor={theme.textSecondary} value={newPaymentData.date} onChangeText={t => setNewPaymentData({...newPaymentData, date: t})} />
                        
                        <Text style={styles.modalLabel}>Description</Text>
                        <TextInput style={styles.input} placeholder="e.g. Weekly wages" placeholderTextColor={theme.textSecondary} value={newPaymentData.description} onChangeText={t => setNewPaymentData({...newPaymentData, description: t})} />
                        
                        <View style={styles.modalActions}>
                            <TouchableOpacity onPress={() => setPaymentModalVisible(false)}><Text style={styles.cancelText}>Cancel</Text></TouchableOpacity>
                            <TouchableOpacity onPress={handleAddPaymentLog}><Text style={styles.saveText}>Save Payment</Text></TouchableOpacity>
                        </View>
                    </View>
                </KeyboardAvoidingView>
            </Modal>

            {/* Export Modal */}
            <Modal visible={exportModalVisible} transparent animationType="fade">
                <View style={styles.modalBg}>
                    <View style={styles.modalCard}>
                        <Text style={styles.modalTitle}>Export Worker Report</Text>
                        <Text style={{ fontSize: 14, color: theme.textSecondary, marginBottom: 20 }}>Select how you would like to export the PDF report for this worker:</Text>
                        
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
    },
    headerCard: {
        backgroundColor: theme.primary,
        width: '90%',
        borderRadius: 24,
        alignItems: 'center',
        paddingVertical: 24,
        marginBottom: 20,
    },
    deleteHeaderBtn: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        marginRight: 10,
    },
    avatarPlaceholder: {
        marginBottom: 12,
        backgroundColor: theme.background,
        width: 60,
        height: 60,
        borderRadius: 30,
        justifyContent: 'center',
        alignItems: 'center',
    },
    avatarIcon: {
        fontSize: 30,
    },
    name: {
        fontSize: 22,
        fontWeight: 'bold',
        color: '#FFFFFF',
        marginBottom: 4,
    },
    role: {
        fontSize: 14,
        fontWeight: 'normal',
        color: 'rgba(255,255,255,0.8)',
        marginBottom: 8,
    },
    contact: {
        fontSize: 12,
        color: 'rgba(255,255,255,0.8)',
    },
    grid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        width: '90%',
        justifyContent: 'center',
        gap: 8,
        marginBottom: 20,
    },
    statBox: {
        backgroundColor: theme.card,
        borderRadius: 16,
        paddingVertical: 12,
        paddingHorizontal: 8,
        alignItems: 'center',
        minWidth: '22%',
        flexGrow: 1,
    },
    statLabel: {
        color: theme.textSecondary,
        fontSize: 12,
        fontWeight: 'normal',
        marginBottom: 8,
        textAlign: 'center',
    },
    statValue: {
        color: theme.text,
        fontSize: 16,
        fontWeight: 'bold',
    },
    actionsRow: {
        flexDirection: 'row',
        width: '90%',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 24,
    },
    actionBtn: {
        flex: 1,
        borderWidth: 1,
        borderRadius: 12,
        paddingVertical: 12,
        alignItems: 'center',
        marginHorizontal: 4,
    },
    shiftBtn: { borderColor: theme.primary, backgroundColor: theme.isDark ? 'rgba(74, 144, 226, 0.1)' : 'rgba(13, 50, 94, 0.05)' },
    shiftBtnText: { color: theme.primary, fontWeight: 'bold', fontSize: 13 },
    
    holidayBtn: { borderColor: '#805AD5', backgroundColor: theme.isDark ? 'rgba(128, 90, 213, 0.1)' : 'rgba(128, 90, 213, 0.05)' },
    holidayBtnText: { color: '#805AD5', fontWeight: 'bold', fontSize: 13 },
    
    payBtn: { borderColor: theme.success, backgroundColor: theme.isDark ? 'rgba(105, 240, 174, 0.1)' : 'rgba(56, 161, 105, 0.05)' },
    payBtnText: { color: theme.success, fontWeight: 'bold', fontSize: 13 },
    
    logsSection: {
        width: '90%',
        marginBottom: 20,
    },
    logsSectionTitle: {
        fontSize: 16,
        fontWeight: '600',
        color: theme.text,
        marginBottom: 12,
    },
    logCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: theme.cardSecondary,
        borderWidth: 1,
        borderColor: theme.border,
        borderRadius: 12,
        padding: 12,
        marginBottom: 8,
    },
    logDesc: {
        fontSize: 14,
        fontWeight: 'normal',
        color: theme.text,
    },
    logMeta: {
        fontSize: 12,
        color: theme.textSecondary,
        marginTop: 2,
    },
    logRight: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    logAmount: {
        fontSize: 14,
        fontWeight: 'normal',
        color: theme.text,
        marginRight: 12,
    },
    emptyText: {
        color: theme.textSecondary,
        fontStyle: 'italic',
        textAlign: 'center',
        marginVertical: 12,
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
    exportReportBtn: {
        backgroundColor: '#2B6CB0', // keep button color consistent for export
        borderRadius: 12,
        padding: 16,
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        width: '90%',
        marginBottom: 40,
    },
    exportReportBtnText: {
        color: '#FFFFFF',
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
});
