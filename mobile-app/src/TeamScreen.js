import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export default function TeamScreen() {
    return (
        <View style={styles.container}>
            <Text style={styles.header}>Team & Attendance</Text>
            <View style={styles.card}>
                <Text style={styles.name}>Abhinandan</Text>
                <Text style={styles.role}>Admin • Online</Text>
                <Text style={styles.attendance}>Present today</Text>
            </View>
            <View style={styles.card}>
                <Text style={styles.name}>Sarah Jenkins</Text>
                <Text style={styles.role}>Site Manager • Offline</Text>
                <Text style={styles.attendance}>Absent today</Text>
            </View>
            <View style={styles.card}>
                <Text style={styles.name}>Mike Ross</Text>
                <Text style={styles.role}>Contractor • Online</Text>
                <Text style={styles.attendance}>Present today</Text>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#1E1E1E',
        padding: 16,
    },
    header: {
        fontSize: 24,
        fontWeight: 'bold',
        color: '#FFFFFF',
        marginBottom: 20,
        marginTop: 10,
    },
    card: {
        backgroundColor: '#2A2A2A',
        borderRadius: 12,
        padding: 16,
        marginBottom: 16,
        borderWidth: 1,
        borderColor: '#333',
        flexDirection: 'column',
    },
    name: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#FFFFFF',
        marginBottom: 4,
    },
    role: {
        color: '#B0B0B0',
        fontSize: 14,
        marginBottom: 8,
    },
    attendance: {
        color: '#00B894',
        fontSize: 14,
        fontWeight: '600',
    }
});
