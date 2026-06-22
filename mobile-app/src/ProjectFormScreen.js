import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { Ionicons } from '@expo/vector-icons';
import { addProject, updateProject } from './api';
import { useCurrency } from './CurrencyContext';
import { useThemeContext } from './ThemeContext';

export default function ProjectFormScreen({ route, navigation }) {
    const existingProject = route.params?.project;
    const { currency } = useCurrency();
    const { theme } = useThemeContext();
    const styles = getStyles(theme);

    const safeGoBack = () => {
        if (navigation.canGoBack()) {
            navigation.goBack();
        } else {
            navigation.replace('Main');
        }
    };
    
    const [formData, setFormData] = useState({
        title: existingProject?.title || '',
        status: existingProject?.status || 'Active',
        location: existingProject?.location || '',
        start_date: existingProject?.start_date || '',
        deadline: existingProject?.deadline || '',
        client_name: existingProject?.client_name || '',
        client_contact: existingProject?.client_contact || '',
        budget: existingProject?.budget || '',
        amount_spent: existingProject?.amount_spent || '',
        description: existingProject?.description || '',
        invoice_uri: existingProject?.invoice_uri || '',
        plan_uri: existingProject?.plan_uri || ''
    });

    const updateField = (field, value) => {
        setFormData(prev => ({ ...prev, [field]: value }));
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
                updateField(field, docData);
            }
        } catch (err) {
            Alert.alert('Error picking document', err.message);
        }
    };

    const removeDocument = (field) => {
        updateField(field, '');
    };

    const getDocName = (dataStr) => {
        if (!dataStr) return 'No file selected';
        try {
            const parsed = JSON.parse(dataStr);
            return parsed.name;
        } catch (e) {
            return dataStr; // Fallback for old strings
        }
    };

    const handleSave = async () => {
        try {
            if (!formData.title.trim()) {
                Alert.alert('Error', 'Project title is required');
                return;
            }

            if (existingProject) {
                await updateProject(existingProject.id, formData);
            } else {
                await addProject(formData);
            }
            
            safeGoBack();
        } catch (err) {
            Alert.alert('Error', err.message);
        }
    };

    return (
        <KeyboardAvoidingView 
            style={styles.container}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
            <View style={styles.header}>
                <Text style={styles.title}>{existingProject ? 'Edit Project' : 'New Project'}</Text>
                <TouchableOpacity onPress={safeGoBack}>
                    <Text style={styles.cancelBtn}>Cancel</Text>
                </TouchableOpacity>
            </View>
            
            <ScrollView style={styles.card} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                <Text style={styles.label}>Project Title</Text>
                <TextInput style={styles.input} value={formData.title} onChangeText={t => updateField('title', t)} placeholder="e.g. Website Redesign" placeholderTextColor={theme.textSecondary} />
                
                <Text style={styles.label}>Status</Text>
                <View style={styles.statusRow}>
                    {['Active', 'Planned', 'Completed', 'Terminated'].map(status => {
                        const isActive = formData.status === status;
                        let activeColor = theme.primary;
                        if (status === 'Active') activeColor = theme.success;
                        if (status === 'Planned') activeColor = theme.warning;
                        if (status === 'Completed') activeColor = theme.text;
                        if (status === 'Terminated') activeColor = theme.danger;

                        return (
                            <TouchableOpacity 
                                key={status} 
                                style={[styles.statusPill, isActive && { backgroundColor: activeColor, borderColor: activeColor }]} 
                                onPress={() => updateField('status', status)}
                            >
                                <Text style={[styles.statusPillText, isActive && { color: theme.isDark ? '#000' : '#FFF' }]}>{status}</Text>
                            </TouchableOpacity>
                        );
                    })}
                </View>
                
                <Text style={styles.label}>Site Location</Text>
                <TextInput style={styles.input} value={formData.location} onChangeText={t => updateField('location', t)} placeholder="e.g. New York, NY or Remote" placeholderTextColor={theme.textSecondary} />
                
                <View style={styles.row}>
                    <View style={styles.halfCol}>
                        <Text style={styles.label}>Start Date</Text>
                        <TextInput style={styles.input} value={formData.start_date} onChangeText={t => updateField('start_date', t)} placeholder="DD/MM/YYYY" placeholderTextColor={theme.textSecondary} />
                    </View>
                    <View style={styles.halfCol}>
                        <Text style={styles.label}>Deadline</Text>
                        <TextInput style={styles.input} value={formData.deadline} onChangeText={t => updateField('deadline', t)} placeholder="DD/MM/YYYY" placeholderTextColor={theme.textSecondary} />
                    </View>
                </View>

                <View style={styles.row}>
                    <View style={styles.halfCol}>
                        <Text style={styles.label}>Client Name</Text>
                        <TextInput style={styles.input} value={formData.client_name} onChangeText={t => updateField('client_name', t)} placeholder="e.g. Acme Corp" placeholderTextColor={theme.textSecondary} />
                    </View>
                    <View style={styles.halfCol}>
                        <Text style={styles.label}>Client Contact</Text>
                        <TextInput style={styles.input} value={formData.client_contact} onChangeText={t => updateField('client_contact', t)} placeholder="Email or Phone" placeholderTextColor={theme.textSecondary} />
                    </View>
                </View>

                <View style={styles.row}>
                    <View style={styles.halfCol}>
                        <Text style={styles.label}>Budget ({currency.symbol})</Text>
                        <TextInput style={styles.input} value={formData.budget} onChangeText={t => updateField('budget', t)} placeholder="e.g. 50000" keyboardType="numeric" placeholderTextColor={theme.textSecondary} />
                    </View>
                    <View style={styles.halfCol}>
                        <Text style={styles.label}>Amount Spent ({currency.symbol})</Text>
                        <TextInput style={[styles.input, { backgroundColor: theme.cardSecondary, color: theme.textSecondary }]} value={formData.amount_spent} editable={false} placeholder="Auto-calculated" placeholderTextColor={theme.textSecondary} />
                    </View>
                </View>

                <Text style={styles.label}>Documents (PDFs)</Text>
                <View style={styles.docRow}>
                    <TouchableOpacity style={styles.docBtn} onPress={() => pickDocument('invoice_uri')}>
                        <Text style={styles.docBtnText}>Upload Invoice</Text>
                    </TouchableOpacity>
                    <Text style={styles.docStatusText} numberOfLines={1} ellipsizeMode="tail">
                        {getDocName(formData.invoice_uri)}
                    </Text>
                    {!!formData.invoice_uri && (
                        <TouchableOpacity onPress={() => removeDocument('invoice_uri')} style={styles.removeDocBtn}>
                            <Ionicons name="close-circle" size={24} color={theme.danger} />
                        </TouchableOpacity>
                    )}
                </View>
                <View style={[styles.docRow, { marginBottom: 20 }]}>
                    <TouchableOpacity style={styles.docBtn} onPress={() => pickDocument('plan_uri')}>
                        <Text style={styles.docBtnText}>Upload Plan</Text>
                    </TouchableOpacity>
                    <Text style={styles.docStatusText} numberOfLines={1} ellipsizeMode="tail">
                        {getDocName(formData.plan_uri)}
                    </Text>
                    {!!formData.plan_uri && (
                        <TouchableOpacity onPress={() => removeDocument('plan_uri')} style={styles.removeDocBtn}>
                            <Ionicons name="close-circle" size={24} color={theme.danger} />
                        </TouchableOpacity>
                    )}
                </View>

                <Text style={styles.label}>Description</Text>
                <TextInput 
                    style={[styles.input, styles.textArea]} 
                    value={formData.description} 
                    onChangeText={t => updateField('description', t)} 
                    placeholder="Briefly describe the project goals..." 
                    placeholderTextColor={theme.textSecondary}
                    multiline
                    numberOfLines={4}
                />
                
                <TouchableOpacity style={styles.button} onPress={handleSave}>
                    <Text style={styles.buttonText}>{existingProject ? 'Save Changes' : 'Save Project'}</Text>
                </TouchableOpacity>
                <View style={{ height: 40 }} />
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const getStyles = (theme) => StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: theme.background,
        padding: 20,
        paddingTop: 50,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 20,
    },
    title: {
        fontSize: 28,
        fontWeight: 'bold',
        color: theme.text,
    },
    cancelBtn: {
        color: theme.danger,
        fontSize: 16,
        fontWeight: '600',
    },
    card: {
        backgroundColor: theme.card,
        borderRadius: 24,
        padding: 20,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 5 },
        shadowOpacity: 0.05,
        shadowRadius: 10,
        elevation: 2,
        borderWidth: 0,
    },
    row: {
        flexDirection: 'row',
        justifyContent: 'space-between',
    },
    statusRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        marginBottom: 16,
        gap: 8,
    },
    statusPill: {
        borderWidth: 1,
        borderColor: theme.border,
        borderRadius: 12,
        paddingVertical: 8,
        paddingHorizontal: 12,
        backgroundColor: theme.inputBackground,
    },
    statusPillText: {
        color: theme.textSecondary,
        fontSize: 13,
        fontWeight: 'bold',
    },
    halfCol: {
        width: '48%',
    },
    label: {
        color: theme.textSecondary,
        fontSize: 13,
        marginBottom: 6,
        fontWeight: '600',
    },
    input: {
        backgroundColor: theme.inputBackground,
        color: theme.text,
        borderRadius: 12,
        padding: 12,
        fontSize: 15,
        marginBottom: 16,
        borderWidth: 1,
        borderColor: theme.border,
    },
    textArea: {
        height: 100,
        textAlignVertical: 'top',
    },
    docRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 12,
    },
    docBtn: {
        backgroundColor: theme.primary,
        paddingVertical: 8,
        paddingHorizontal: 16,
        borderRadius: 12,
        marginRight: 12,
    },
    docBtnText: {
        color: '#FFFFFF',
        fontWeight: 'bold',
        fontSize: 13,
    },
    docStatusText: {
        color: theme.textSecondary,
        fontSize: 13,
        flex: 1,
    },
    removeDocBtn: {
        marginLeft: 8,
    },
    button: {
        backgroundColor: theme.primary,
        borderRadius: 12,
        padding: 16,
        alignItems: 'center',
        marginTop: 10,
    },
    buttonText: {
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: 'bold',
    }
});
