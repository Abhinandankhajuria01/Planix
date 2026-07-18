import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeContext } from './ThemeContext';

export default function TermsOfServiceScreen({ navigation }) {
    const { theme } = useThemeContext();
    const styles = getStyles(theme);

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
                    <Ionicons name="arrow-back" size={24} color={theme.text} />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Terms of Service</Text>
                <View style={{ width: 24 }} />
            </View>
            <ScrollView style={styles.content} contentContainerStyle={{ paddingBottom: 40 }}>
                <Text style={styles.dateText}>Last Updated: June 23, 2026</Text>
                
                <Text style={styles.sectionTitle}>1. Acceptance of Terms</Text>
                <Text style={styles.paragraph}>
                    By accessing or using the Planix application, you agree to be bound by these Terms of Service. If you disagree with any part of the terms, you may not access the service.
                </Text>

                <Text style={styles.sectionTitle}>2. User Accounts</Text>
                <Text style={styles.paragraph}>
                    When you create an account with us, you must provide information that is accurate, complete, and current at all times. Failure to do so constitutes a breach of the Terms, which may result in immediate termination of your account.
                </Text>

                <Text style={styles.sectionTitle}>3. Acceptable Use</Text>
                <Text style={styles.paragraph}>
                    You agree not to use the application for any unlawful purpose or in any way that interrupts, damages, or impairs the service. You are solely responsible for the content and projects you manage within the app.
                </Text>

                <Text style={styles.sectionTitle}>4. Intellectual Property</Text>
                <Text style={styles.paragraph}>
                    The service and its original content, features, and functionality are and will remain the exclusive property of Planix and its licensors.
                </Text>

                <Text style={styles.sectionTitle}>5. Termination</Text>
                <Text style={styles.paragraph}>
                    We may terminate or suspend your account immediately, without prior notice or liability, for any reason, including without limitation if you breach the Terms.
                </Text>
            </ScrollView>
        </View>
    );
}

const getStyles = (theme) => StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: theme.background,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingTop: 60,
        paddingBottom: 20,
        backgroundColor: theme.cardBg,
        borderBottomWidth: 1,
        borderBottomColor: theme.border,
    },
    backButton: {
        padding: 5,
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: theme.text,
    },
    content: {
        flex: 1,
        padding: 20,
    },
    dateText: {
        fontSize: 14,
        color: theme.textSecondary,
        marginBottom: 20,
        fontStyle: 'italic',
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: theme.text,
        marginTop: 20,
        marginBottom: 10,
    },
    paragraph: {
        fontSize: 15,
        color: theme.textSecondary,
        lineHeight: 24,
        marginBottom: 10,
    },
});
