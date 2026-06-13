import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useThemeContext } from './ThemeContext';

export default function TeamScreen() {
    const { theme } = useThemeContext();
    const styles = getStyles(theme);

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
                <Text style={[styles.attendance, { color: theme.danger }]}>Absent today</Text>
            </View>
            <View style={styles.card}>
                <Text style={styles.name}>Mike Ross</Text>
                <Text style={styles.role}>Contractor • Online</Text>
                <Text style={styles.attendance}>Present today</Text>
            </View>
        </View>
    );
}

const getStyles = (theme) => StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: theme.background,
        padding: 16,
    },
    header: {
        fontSize: 24,
        fontWeight: 'bold',
        color: theme.text,
        marginBottom: 20,
        marginTop: 10,
    },
    card: {
        backgroundColor: theme.card,
        borderRadius: 12,
        padding: 16,
        marginBottom: 16,
        borderWidth: 1,
        borderColor: theme.border,
        flexDirection: 'column',
    },
    name: {
        fontSize: 18,
        fontWeight: 'bold',
        color: theme.text,
        marginBottom: 4,
    },
    role: {
        color: theme.textSecondary,
        fontSize: 14,
        marginBottom: 8,
    },
    attendance: {
        color: theme.success,
        fontSize: 14,
        fontWeight: '600',
    }
});
