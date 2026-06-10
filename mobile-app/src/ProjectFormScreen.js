import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ScrollView } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import { Ionicons } from '@expo/vector-icons';
import { addProject, updateProject } from './api';

export default function ProjectFormScreen({ route, navigation }) {
    const existingProject = route.params?.project;
    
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
            
            navigation.goBack();
        } catch (err) {
            Alert.alert('Error', err.message);
        }
    };

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <Text style={styles.title}>{existingProject ? 'Edit Project' : 'New Project'}</Text>
                <TouchableOpacity onPress={() => navigation.goBack()}>
                    <Text style={styles.cancelBtn}>Cancel</Text>
                </TouchableOpacity>
            </View>
            
            <ScrollView style={styles.card} showsVerticalScrollIndicator={false}>
                <Text style={styles.label}>Project Title</Text>
                <TextInput style={styles.input} value={formData.title} onChangeText={t => updateField('title', t)} placeholder="e.g. Website Redesign" placeholderTextColor="#666" />
                
                <Text style={styles.label}>Status</Text>
                <View style={styles.statusRow}>
                    {['Active', 'Planned', 'Completed', 'Terminated'].map(status => {
                        const isActive = formData.status === status;
                        let activeColor = '#0D325E';
                        if (status === 'Active') activeColor = '#2ECC71';
                        if (status === 'Planned') activeColor = '#F1C40F';
                        if (status === 'Completed') activeColor = '#1E272E';
                        if (status === 'Terminated') activeColor = '#E74C3C';

                        return (
                            <TouchableOpacity 
                                key={status} 
                                style={[styles.statusPill, isActive && { backgroundColor: activeColor, borderColor: activeColor }]} 
                                onPress={() => updateField('status', status)}
                            >
                                <Text style={[styles.statusPillText, isActive && { color: '#FFF' }]}>{status}</Text>
                            </TouchableOpacity>
                        );
                    })}
                </View>
                
                <Text style={styles.label}>Site Location</Text>
                <TextInput style={styles.input} value={formData.location} onChangeText={t => updateField('location', t)} placeholder="e.g. New York, NY or Remote" placeholderTextColor="#666" />
                
                <View style={styles.row}>
                    <View style={styles.halfCol}>
                        <Text style={styles.label}>Start Date</Text>
                        <TextInput style={styles.input} value={formData.start_date} onChangeText={t => updateField('start_date', t)} placeholder="DD/MM/YYYY" placeholderTextColor="#666" />
                    </View>
                    <View style={styles.halfCol}>
                        <Text style={styles.label}>Deadline</Text>
                        <TextInput style={styles.input} value={formData.deadline} onChangeText={t => updateField('deadline', t)} placeholder="DD/MM/YYYY" placeholderTextColor="#666" />
                    </View>
                </View>

                <View style={styles.row}>
                    <View style={styles.halfCol}>
                        <Text style={styles.label}>Client Name</Text>
                        <TextInput style={styles.input} value={formData.client_name} onChangeText={t => updateField('client_name', t)} placeholder="e.g. Acme Corp" placeholderTextColor="#666" />
                    </View>
                    <View style={styles.halfCol}>
                        <Text style={styles.label}>Client Contact</Text>
                        <TextInput style={styles.input} value={formData.client_contact} onChangeText={t => updateField('client_contact', t)} placeholder="Email or Phone" placeholderTextColor="#666" />
                    </View>
                </View>

                <View style={styles.row}>
                    <View style={styles.halfCol}>
                        <Text style={styles.label}>Budget ($)</Text>
                        <TextInput style={styles.input} value={formData.budget} onChangeText={t => updateField('budget', t)} placeholder="e.g. 50000" keyboardType="numeric" placeholderTextColor="#666" />
                    </View>
                    <View style={styles.halfCol}>
                        <Text style={styles.label}>Amount Spent ($)</Text>
                        <TextInput style={styles.input} value={formData.amount_spent} onChangeText={t => updateField('amount_spent', t)} placeholder="e.g. 25000" keyboardType="numeric" placeholderTextColor="#666" />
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
                            <Ionicons name="close-circle" size={24} color="#E74C3C" />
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
                            <Ionicons name="close-circle" size={24} color="#E74C3C" />
                        </TouchableOpacity>
                    )}
                </View>

                <Text style={styles.label}>Description</Text>
                <TextInput 
                    style={[styles.input, styles.textArea]} 
                    value={formData.description} 
                    onChangeText={t => updateField('description', t)} 
                    placeholder="Briefly describe the project goals..." 
                    placeholderTextColor="#666"
                    multiline
                    numberOfLines={4}
                />
                
                <TouchableOpacity style={styles.button} onPress={handleSave}>
                    <Text style={styles.buttonText}>{existingProject ? 'Save Changes' : 'Save Project'}</Text>
                </TouchableOpacity>
                <View style={{ height: 40 }} />
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#FFFFFF',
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
        color: '#1E272E',
    },
    cancelBtn: {
        color: '#E74C3C',
        fontSize: 16,
        fontWeight: '600',
    },
    card: {
        backgroundColor: '#F0F4F8',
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
        borderColor: '#E0E6ED',
        borderRadius: 12,
        paddingVertical: 8,
        paddingHorizontal: 12,
        backgroundColor: '#FFFFFF',
    },
    statusPillText: {
        color: '#7A8B99',
        fontSize: 13,
        fontWeight: 'bold',
    },
    halfCol: {
        width: '48%',
    },
    label: {
        color: '#7A8B99',
        fontSize: 13,
        marginBottom: 6,
        fontWeight: '600',
    },
    input: {
        backgroundColor: '#FFFFFF',
        color: '#1E272E',
        borderRadius: 12,
        padding: 12,
        fontSize: 15,
        marginBottom: 16,
        borderWidth: 1,
        borderColor: '#E0E6ED',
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
        backgroundColor: '#0D325E',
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
        color: '#7A8B99',
        fontSize: 13,
        flex: 1,
    },
    removeDocBtn: {
        marginLeft: 8,
    },
    button: {
        backgroundColor: '#0D325E',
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
