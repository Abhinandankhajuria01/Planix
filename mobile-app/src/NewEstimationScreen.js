import React, { useState } from 'react';
import {
    View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView,
    ActivityIndicator, Alert, KeyboardAvoidingView, Platform
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { generateEstimation } from './api';
import { useThemeContext } from './ThemeContext';
import { useLanguage } from './LanguageContext';
import { error } from './logger';

const PROJECT_TYPES = ['Residential', 'Commercial', 'Renovation', 'Industrial'];
const MATERIAL_PREFS = ['Standard', 'Premium', 'Budget/Economy'];

export default function NewEstimationScreen({ navigation }) {
    const [projectType, setProjectType] = useState('Residential');
    const [plotSize, setPlotSize] = useState('');
    const [builtUpArea, setBuiltUpArea] = useState('');
    const [floors, setFloors] = useState('1');
    const [location, setLocation] = useState('');
    const [materialPref, setMaterialPref] = useState('Standard');
    const [notes, setNotes] = useState('');
    const [loading, setLoading] = useState(false);

    const { theme } = useThemeContext();
    const { t } = useLanguage();
    const styles = getStyles(theme);

    // Calculate warning condition
    const plotNum = parseFloat(plotSize) || 0;
    const builtNum = parseFloat(builtUpArea) || 0;
    const floorsNum = parseInt(floors, 10) || 1;
    const isHighRatio = plotNum > 0 && builtNum > plotNum * floorsNum * 1.2;

    const handleGenerate = async () => {
        // Validation
        if (!plotSize || !builtUpArea || !floors || !location.trim()) {
            Alert.alert("Required Fields", "Please fill in all required project fields.");
            return;
        }
        if (plotNum <= 0 || builtNum <= 0 || floorsNum < 1) {
            Alert.alert("Invalid Values", "Plot size, built-up area, and floors must be valid positive numbers.");
            return;
        }

        const submitData = {
            project_type: projectType,
            plot_size: plotNum,
            built_up_area: builtNum,
            number_of_floors: floorsNum,
            location: location.trim(),
            material_preference: materialPref,
            additional_notes: notes.trim()
        };

        const executeCall = async () => {
            setLoading(true);
            try {
                const resultJson = await generateEstimation(submitData);
                const completeEst = {
                    ...submitData,
                    estimation_json: resultJson,
                    id: 'est-' + Math.random().toString(36).substr(2, 9),
                    created_at: new Date().toISOString()
                };
                navigation.replace('EstimationResult', { estimation: completeEst, isSaved: false });
            } catch (err) {
                error(err);
                Alert.alert("Generation Failed", err.message || "Estimate generation failed, please try again.");
            } finally {
                setLoading(false);
            }
        };

        if (isHighRatio) {
            Alert.alert(
                "High Build-Up Ratio Warning",
                "The built-up area significantly exceeds plot size × floors. Do you want to proceed anyway?",
                [
                    { text: "Check Inputs", style: "cancel" },
                    { text: "Proceed", onPress: executeCall }
                ]
            );
        } else {
            executeCall();
        }
    };

    return (
        <KeyboardAvoidingView
            style={{ flex: 1, backgroundColor: theme.background }}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
            <ScrollView contentContainerStyle={styles.container}>
                <Text style={styles.title}>New AI Estimation</Text>
                <Text style={styles.subTitle}>Enter details to generate an instant AI cost & resource estimate.</Text>

                {/* Project Type */}
                <Text style={styles.label}>Project Type *</Text>
                <View style={styles.pillContainer}>
                    {PROJECT_TYPES.map((type) => (
                        <TouchableOpacity
                            key={type}
                            style={[styles.pill, projectType === type && styles.pillSelected]}
                            onPress={() => setProjectType(type)}
                        >
                            <Text style={[styles.pillText, projectType === type && styles.pillTextSelected]}>
                                {type}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </View>

                {/* Plot Size & Built-up Area */}
                <View style={styles.row}>
                    <View style={{ flex: 1, marginRight: 8 }}>
                        <Text style={styles.label}>Plot Size (sq. ft.) *</Text>
                        <TextInput
                            style={styles.input}
                            keyboardType="numeric"
                            placeholder="e.g. 1200"
                            placeholderTextColor={theme.textSecondary}
                            value={plotSize}
                            onChangeText={setPlotSize}
                        />
                    </View>
                    <View style={{ flex: 1, marginLeft: 8 }}>
                        <Text style={styles.label}>Built-up Area (sq. ft.) *</Text>
                        <TextInput
                            style={styles.input}
                            keyboardType="numeric"
                            placeholder="e.g. 2400"
                            placeholderTextColor={theme.textSecondary}
                            value={builtUpArea}
                            onChangeText={setBuiltUpArea}
                        />
                    </View>
                </View>

                {/* High Build-up Ratio Warning Banner */}
                {isHighRatio && (
                    <View style={styles.warningBanner}>
                        <Ionicons name="warning" size={20} color={theme.warning || '#f59e0b'} />
                        <Text style={styles.warningText}>
                            ⚠️ Built-up area exceeds plot size × floors. Please verify your inputs.
                        </Text>
                    </View>
                )}

                {/* Floors & Location */}
                <View style={styles.row}>
                    <View style={{ flex: 1, marginRight: 8 }}>
                        <Text style={styles.label}>No. of Floors *</Text>
                        <TextInput
                            style={styles.input}
                            keyboardType="number-pad"
                            placeholder="e.g. 2"
                            placeholderTextColor={theme.textSecondary}
                            value={floors}
                            onChangeText={setFloors}
                        />
                    </View>
                    <View style={{ flex: 2, marginLeft: 8 }}>
                        <Text style={styles.label}>Location (City / State) *</Text>
                        <TextInput
                            style={styles.input}
                            placeholder="e.g. Mumbai, Maharashtra"
                            placeholderTextColor={theme.textSecondary}
                            value={location}
                            onChangeText={setLocation}
                        />
                    </View>
                </View>

                {/* Material Preference */}
                <Text style={styles.label}>Material Preference *</Text>
                <View style={styles.pillContainer}>
                    {MATERIAL_PREFS.map((pref) => (
                        <TouchableOpacity
                            key={pref}
                            style={[styles.pill, materialPref === pref && styles.pillSelected]}
                            onPress={() => setMaterialPref(pref)}
                        >
                            <Text style={[styles.pillText, materialPref === pref && styles.pillTextSelected]}>
                                {pref}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </View>

                {/* Additional Notes */}
                <Text style={styles.label}>Additional Notes (Optional)</Text>
                <TextInput
                    style={[styles.input, styles.textArea]}
                    placeholder="e.g. Corner plot, basements needed, soil condition..."
                    placeholderTextColor={theme.textSecondary}
                    value={notes}
                    onChangeText={setNotes}
                    multiline
                    numberOfLines={3}
                />

                {/* Generate Button */}
                <TouchableOpacity
                    style={[styles.generateButton, loading && { opacity: 0.7 }]}
                    onPress={handleGenerate}
                    disabled={loading}
                >
                    {loading ? (
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                            <ActivityIndicator size="small" color="#fff" style={{ marginRight: 8 }} />
                            <Text style={styles.generateButtonText}>AI is Generating Estimate...</Text>
                        </View>
                    ) : (
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                            <Ionicons name="sparkles" size={18} color="#fff" style={{ marginRight: 8 }} />
                            <Text style={styles.generateButtonText}>Generate AI Estimate</Text>
                        </View>
                    )}
                </TouchableOpacity>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const getStyles = (theme) => StyleSheet.create({
    container: {
        padding: 16,
        paddingBottom: 40,
    },
    title: {
        fontSize: 22,
        fontWeight: 'bold',
        color: theme.text,
        marginBottom: 4,
    },
    subTitle: {
        fontSize: 14,
        color: theme.textSecondary,
        marginBottom: 20,
    },
    label: {
        fontSize: 14,
        fontWeight: '600',
        color: theme.text,
        marginBottom: 8,
        marginTop: 12,
    },
    input: {
        backgroundColor: theme.cardBackground,
        borderWidth: 1,
        borderColor: theme.border,
        borderRadius: 8,
        paddingHorizontal: 12,
        paddingVertical: 10,
        color: theme.text,
        fontSize: 14,
    },
    textArea: {
        height: 80,
        textAlignVertical: 'top',
    },
    row: {
        flexDirection: 'row',
        justifyContent: 'space-between',
    },
    pillContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    pill: {
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: theme.border,
        backgroundColor: theme.cardBackground,
    },
    pillSelected: {
        backgroundColor: theme.primary,
        borderColor: theme.primary,
    },
    pillText: {
        fontSize: 13,
        color: theme.text,
    },
    pillTextSelected: {
        color: '#fff',
        fontWeight: 'bold',
    },
    warningBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: (theme.warning || '#f59e0b') + '20',
        borderColor: theme.warning || '#f59e0b',
        borderWidth: 1,
        borderRadius: 8,
        padding: 12,
        marginTop: 12,
    },
    warningText: {
        flex: 1,
        color: theme.text,
        fontSize: 13,
        marginLeft: 8,
    },
    generateButton: {
        backgroundColor: theme.primary,
        borderRadius: 10,
        paddingVertical: 14,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 28,
        elevation: 3,
        shadowColor: theme.primary,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 4,
    },
    generateButtonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: 'bold',
    }
});
