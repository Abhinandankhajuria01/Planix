import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, ScrollView } from 'react-native';
import { updateMemberStats, deleteProjectMember } from './api';

export default function MemberProfileScreen({ route, navigation }) {
    const { member } = route.params;

    // Use local state for immediate UI feedback
    const [shiftsDone, setShiftsDone] = useState(member.shifts_done || 0);
    const [holidays, setHolidays] = useState(member.holidays || 0);
    const [moneyPaid, setMoneyPaid] = useState(member.money_paid || 0);

    // Derived stats
    const totalShiftsTarget = parseInt(member.total_shifts) || 0;
    const pendingShifts = Math.max(0, totalShiftsTarget - shiftsDone);
    const shiftRate = parseFloat(member.shift_rate) || 0;
    const totalMoneyOwed = shiftsDone * shiftRate;
    const moneyPending = Math.max(0, totalMoneyOwed - moneyPaid);

    React.useLayoutEffect(() => {
        navigation.setOptions({
            headerTitle: 'Workspace',
            headerBackTitle: 'Back',
            headerTintColor: '#0D325E',
            headerStyle: { backgroundColor: '#FFFFFF' },
            headerRight: () => (
                <TouchableOpacity style={styles.deleteBtn} onPress={handleDelete}>
                    <Text style={styles.deleteText}>Delete Member</Text>
                </TouchableOpacity>
            ),
        });
    }, [navigation]);

    const saveStats = async (newShifts, newHolidays, newPaid) => {
        await updateMemberStats(member.id, newShifts, newHolidays, newPaid);
    };

    const handleAddShift = () => {
        const next = shiftsDone + 1;
        setShiftsDone(next);
        saveStats(next, holidays, moneyPaid);
    };

    const handleAddHoliday = () => {
        const next = holidays + 1;
        setHolidays(next);
        saveStats(shiftsDone, next, moneyPaid);
    };

    const handlePayShift = () => {
        const next = moneyPaid + shiftRate;
        setMoneyPaid(next);
        saveStats(shiftsDone, holidays, next);
    };

    const handleReset = () => {
        Alert.alert('Reset Stats', 'Are you sure you want to reset shifts and payments to 0?', [
            { text: 'Cancel', style: 'cancel' },
            { 
                text: 'Reset', 
                style: 'destructive',
                onPress: () => {
                    setShiftsDone(0);
                    setHolidays(0);
                    setMoneyPaid(0);
                    saveStats(0, 0, 0);
                } 
            }
        ]);
    };

    const handleDelete = () => {
        Alert.alert('Delete Member', 'Are you sure?', [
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

    return (
        <ScrollView style={styles.container} contentContainerStyle={{ alignItems: 'center', paddingTop: 20 }}>
            {/* Header Card */}
            <View style={styles.headerCard}>
                <View style={styles.avatarPlaceholder}>
                    <Text style={styles.avatarIcon}>👤</Text>
                </View>
                <Text style={styles.name}>{member.name}</Text>
                <Text style={styles.role}>{member.role || 'Member'}</Text>
                <Text style={styles.contact}>Contact: {member.contact_info || 'N/A'}</Text>
            </View>

            {/* Stats Grid */}
            <View style={styles.grid}>
                <View style={styles.statBox}>
                    <Text style={styles.statLabel}>Total Shifts</Text>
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
                    <Text style={styles.statLabel}>Per Shift Rate</Text>
                    <Text style={styles.statValue}>${shiftRate}</Text>
                </View>
                <View style={[styles.statBox, { flex: 2 }]}>
                    <Text style={styles.statLabel}>Money Paid</Text>
                    <Text style={styles.statValue}>${moneyPaid}</Text>
                </View>
                <View style={[styles.statBox, { flex: 2 }]}>
                    <Text style={styles.statLabel}>Money Pending</Text>
                    <Text style={styles.statValue}>${moneyPending}</Text>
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
                <TouchableOpacity style={[styles.actionBtn, styles.payBtn]} onPress={handlePayShift}>
                    <Text style={styles.payBtnText}>Pay 1 Shift</Text>
                </TouchableOpacity>
                <View style={{ flex: 1 }} />
                <TouchableOpacity style={[styles.actionBtn, styles.resetBtn]} onPress={handleReset}>
                    <Text style={styles.resetBtnText}>Reset</Text>
                </TouchableOpacity>
            </View>
            
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#FFFFFF',
    },
    headerCard: {
        backgroundColor: '#0D325E',
        width: '90%',
        borderRadius: 24,
        alignItems: 'center',
        paddingVertical: 32,
        marginBottom: 24,
    },
    deleteBtn: {
        borderColor: '#E74C3C',
        borderWidth: 1,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 8,
        marginRight: 10,
    },
    deleteText: {
        color: '#E74C3C',
        fontSize: 12,
        fontWeight: 'bold',
    },
    avatarPlaceholder: {
        marginBottom: 16,
        backgroundColor: '#FFFFFF',
        width: 80,
        height: 80,
        borderRadius: 40,
        justifyContent: 'center',
        alignItems: 'center',
    },
    avatarIcon: {
        fontSize: 40,
    },
    name: {
        fontSize: 24,
        fontWeight: 'bold',
        color: '#FFFFFF',
        marginBottom: 4,
    },
    role: {
        fontSize: 14,
        fontWeight: '600',
        color: '#E0E6ED',
        marginBottom: 8,
    },
    contact: {
        fontSize: 12,
        color: '#E0E6ED',
    },
    grid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        width: '90%',
        justifyContent: 'center',
        gap: 8,
        marginBottom: 24,
    },
    statBox: {
        backgroundColor: '#F0F4F8',
        borderRadius: 16,
        paddingVertical: 12,
        paddingHorizontal: 8,
        alignItems: 'center',
        minWidth: '22%',
        flexGrow: 1,
    },
    statLabel: {
        color: '#7A8B99',
        fontSize: 11,
        fontWeight: 'bold',
        marginBottom: 8,
        textAlign: 'center',
    },
    statValue: {
        color: '#1E272E',
        fontSize: 20,
        fontWeight: 'bold',
    },
    actionsRow: {
        flexDirection: 'row',
        width: '90%',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 10,
    },
    actionBtn: {
        borderWidth: 1,
        borderRadius: 12,
        paddingVertical: 8,
        paddingHorizontal: 12,
        alignItems: 'center',
    },
    shiftBtn: { borderColor: '#0D325E', backgroundColor: 'rgba(13, 50, 94, 0.1)' },
    shiftBtnText: { color: '#0D325E', fontWeight: 'bold' },
    
    holidayBtn: { borderColor: '#4A90E2', backgroundColor: 'rgba(74, 144, 226, 0.1)' },
    holidayBtnText: { color: '#4A90E2', fontWeight: 'bold' },
    
    payBtn: { borderColor: '#1E272E', backgroundColor: 'rgba(30, 39, 46, 0.05)' },
    payBtnText: { color: '#1E272E', fontWeight: 'bold' },
    
    resetBtn: { borderColor: '#E74C3C', backgroundColor: 'transparent' },
    resetBtnText: { color: '#E74C3C', fontWeight: 'bold', fontSize: 12 },
});
