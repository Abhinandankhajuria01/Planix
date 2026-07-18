import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { saveEstimation, deleteEstimation } from './api';
import { useCurrency, formatNumberWithLocale } from './CurrencyContext';
import { useThemeContext } from './ThemeContext';
import { useLanguage } from './LanguageContext';

export default function EstimationResultScreen({ route, navigation }) {
    const { estimation, isSaved: initialIsSaved } = route.params || {};
    const [isSaved, setIsSaved] = useState(initialIsSaved || false);
    const [saving, setSaving] = useState(false);

    const { currency } = useCurrency();
    const { theme } = useThemeContext();
    const { t } = useLanguage();
    const styles = getStyles(theme);

    let estObj = {};
    try {
        estObj = typeof estimation?.estimation_json === 'string'
            ? JSON.parse(estimation.estimation_json)
            : (estimation?.estimation_json || {});
    } catch (e) {
        estObj = {};
    }

    const costRange = estObj.estimated_cost_range || {};
    const breakdown = estObj.cost_breakdown || [];
    const materials = estObj.materials_required || [];
    const workforce = estObj.workforce_estimate || {};
    const duration = estObj.project_duration_estimate || {};
    const recommendations = estObj.budget_recommendations || [];
    const disclaimerText = estObj.disclaimer || "This is an AI-generated estimate for early planning purposes only. Actual costs may vary based on site conditions, market rates, and detailed engineering assessment.";

    const formatCurr = (num) => {
        if (num === undefined || num === null) return '0';
        let sym = currency.symbol;
        let currCode = costRange.currency || currency.code;
        if (costRange.currency === 'INR') sym = '₹';
        else if (costRange.currency === 'USD') sym = '$';
        else if (costRange.currency === 'EUR') sym = '€';
        else if (costRange.currency === 'GBP') sym = '£';
        else if (costRange.currency === 'AUD' || costRange.currency === 'CAD') sym = '$';
        return `${sym}${formatNumberWithLocale(num, currCode)}`;
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            await saveEstimation(estimation);
            setIsSaved(true);
            Alert.alert("Success", "AI Estimate saved to your account!");
        } catch (err) {
            Alert.alert("Error", err.message || "Failed to save estimate");
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async () => {
        Alert.alert(
            "Delete Estimation",
            "Are you sure you want to delete this AI estimate?",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Delete",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            await deleteEstimation(estimation.id);
                            navigation.goBack();
                        } catch (err) {
                            Alert.alert("Error", err.message || "Failed to delete estimate");
                        }
                    }
                }
            ]
        );
    };

    return (
        <ScrollView style={{ flex: 1, backgroundColor: theme.background }} contentContainerStyle={styles.container}>
            {/* Header / Cost Range Card */}
            <View style={styles.headerCard}>
                <View style={styles.badgeRow}>
                    <View style={styles.typeBadge}>
                        <Text style={styles.typeText}>{estimation?.project_type || 'Project'}</Text>
                    </View>
                    <Text style={styles.locationText}>
                        <Ionicons name="location-outline" size={14} /> {estimation?.location || 'Unknown'}
                    </Text>
                </View>
                <Text style={styles.costTitle}>Estimated Cost Range</Text>
                <Text style={styles.costRangeText}>
                    {formatCurr(costRange.min)} - {formatCurr(costRange.max)}
                </Text>
                <Text style={styles.metaSub}>
                    Plot: {estimation?.plot_size} sq.ft • Built-up: {estimation?.built_up_area} sq.ft • Floors: {estimation?.number_of_floors}
                </Text>
            </View>

            {/* Action Buttons */}
            <View style={styles.actionRow}>
                {!isSaved ? (
                    <TouchableOpacity
                        style={[styles.actionBtn, styles.saveBtn, saving && { opacity: 0.7 }]}
                        onPress={handleSave}
                        disabled={saving}
                    >
                        {saving ? (
                            <ActivityIndicator size="small" color="#fff" />
                        ) : (
                            <>
                                <Ionicons name="bookmark-outline" size={18} color="#fff" style={{ marginRight: 6 }} />
                                <Text style={styles.actionBtnText}>Save Estimate</Text>
                            </>
                        )}
                    </TouchableOpacity>
                ) : (
                    <TouchableOpacity
                        style={[styles.actionBtn, styles.deleteBtn]}
                        onPress={handleDelete}
                    >
                        <Ionicons name="trash-outline" size={18} color={theme.danger} style={{ marginRight: 6 }} />
                        <Text style={[styles.actionBtnText, { color: theme.danger }]}>Delete Estimate</Text>
                    </TouchableOpacity>
                )}
                <TouchableOpacity
                    style={[styles.actionBtn, styles.newBtn]}
                    onPress={() => navigation.navigate('NewEstimation')}
                >
                    <Ionicons name="add-circle-outline" size={18} color={theme.primary} style={{ marginRight: 6 }} />
                    <Text style={[styles.actionBtnText, { color: theme.primary }]}>New Estimation</Text>
                </TouchableOpacity>
            </View>

            {/* Cost Breakdown */}
            <View style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>
                    <Ionicons name="pie-chart-outline" size={18} color={theme.primary} /> Cost Breakdown
                </Text>
                {breakdown.map((item, idx) => (
                    <View key={idx} style={styles.rowItem}>
                        <Text style={styles.rowLabel}>{item.category}</Text>
                        <Text style={styles.rowVal}>{formatCurr(item.estimated_amount)}</Text>
                    </View>
                ))}
            </View>

            {/* Materials Required */}
            <View style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>
                    <Ionicons name="cube-outline" size={18} color={theme.primary} /> Materials Required
                </Text>
                {materials.map((mat, idx) => (
                    <View key={idx} style={styles.matItem}>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.matTitle}>{mat.material}</Text>
                            {mat.notes ? <Text style={styles.matNotes}>{mat.notes}</Text> : null}
                        </View>
                        <Text style={styles.matQty}>{mat.estimated_quantity}</Text>
                    </View>
                ))}
            </View>

            {/* Workforce & Duration */}
            <View style={styles.gridRow}>
                <View style={[styles.gridCard, { marginRight: 6 }]}>
                    <Ionicons name="people-outline" size={24} color={theme.primary} style={{ marginBottom: 8 }} />
                    <Text style={styles.gridTitle}>Workforce</Text>
                    <Text style={styles.gridVal}>{workforce.skilled_workers || 0} Skilled</Text>
                    <Text style={styles.gridVal}>{workforce.unskilled_workers || 0} Unskilled</Text>
                </View>
                <View style={[styles.gridCard, { marginLeft: 6 }]}>
                    <Ionicons name="time-outline" size={24} color={theme.primary} style={{ marginBottom: 8 }} />
                    <Text style={styles.gridTitle}>Duration</Text>
                    <Text style={styles.gridVal}>{duration.min_days || workforce.estimated_duration_days || 0} - {duration.max_days || 0} Days</Text>
                    <Text style={styles.gridSub}>Estimated project timeline</Text>
                </View>
            </View>

            {/* Budget Recommendations */}
            {recommendations.length > 0 && (
                <View style={styles.sectionCard}>
                    <Text style={styles.sectionTitle}>
                        <Ionicons name="bulb-outline" size={18} color={theme.primary} /> Budget Recommendations
                    </Text>
                    {recommendations.map((rec, idx) => (
                        <View key={idx} style={styles.bulletRow}>
                            <Text style={styles.bullet}>•</Text>
                            <Text style={styles.bulletText}>{rec}</Text>
                        </View>
                    ))}
                </View>
            )}

            {/* Mandatory Disclaimer */}
            <View style={styles.disclaimerContainer}>
                <Ionicons name="information-circle-outline" size={16} color={theme.textSecondary} style={{ marginRight: 6, marginTop: 2 }} />
                <Text style={styles.disclaimerText}>{disclaimerText}</Text>
            </View>
        </ScrollView>
    );
}

const getStyles = (theme) => StyleSheet.create({
    container: {
        padding: 16,
        paddingBottom: 40,
    },
    headerCard: {
        backgroundColor: theme.primary + '15',
        borderRadius: 16,
        padding: 20,
        borderWidth: 1,
        borderColor: theme.primary + '30',
        marginBottom: 16,
        alignItems: 'center',
    },
    badgeRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        width: '100%',
        marginBottom: 12,
        alignItems: 'center',
    },
    typeBadge: {
        backgroundColor: theme.primary,
        paddingHorizontal: 12,
        paddingVertical: 4,
        borderRadius: 12,
    },
    typeText: {
        color: '#fff',
        fontSize: 12,
        fontWeight: 'bold',
    },
    locationText: {
        color: theme.textSecondary,
        fontSize: 13,
    },
    costTitle: {
        fontSize: 14,
        color: theme.textSecondary,
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    costRangeText: {
        fontSize: 26,
        fontWeight: 'bold',
        color: theme.text,
        marginVertical: 6,
    },
    metaSub: {
        fontSize: 12,
        color: theme.textSecondary,
        textAlign: 'center',
        marginTop: 4,
    },
    actionRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 16,
        gap: 12,
    },
    actionBtn: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 12,
        borderRadius: 10,
        borderWidth: 1,
    },
    saveBtn: {
        backgroundColor: theme.primary,
        borderColor: theme.primary,
    },
    deleteBtn: {
        backgroundColor: theme.danger + '15',
        borderColor: theme.danger,
    },
    newBtn: {
        backgroundColor: theme.primary + '15',
        borderColor: theme.primary,
    },
    actionBtnText: {
        color: '#fff',
        fontWeight: 'bold',
        fontSize: 14,
    },
    sectionCard: {
        backgroundColor: theme.cardBackground,
        borderRadius: 12,
        padding: 16,
        marginBottom: 16,
        borderWidth: 1,
        borderColor: theme.border,
    },
    sectionTitle: {
        fontSize: 16,
        fontWeight: 'bold',
        color: theme.text,
        marginBottom: 12,
        flexDirection: 'row',
        alignItems: 'center',
    },
    rowItem: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingVertical: 8,
        borderBottomWidth: 1,
        borderBottomColor: theme.border + '50',
    },
    rowLabel: {
        fontSize: 14,
        color: theme.text,
        flex: 1,
    },
    rowVal: {
        fontSize: 14,
        fontWeight: 'bold',
        color: theme.text,
    },
    matItem: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 10,
        borderBottomWidth: 1,
        borderBottomColor: theme.border + '50',
    },
    matTitle: {
        fontSize: 14,
        fontWeight: '600',
        color: theme.text,
    },
    matNotes: {
        fontSize: 12,
        color: theme.textSecondary,
        marginTop: 2,
    },
    matQty: {
        fontSize: 14,
        fontWeight: 'bold',
        color: theme.primary,
        marginLeft: 12,
    },
    gridRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 16,
    },
    gridCard: {
        flex: 1,
        backgroundColor: theme.cardBackground,
        borderRadius: 12,
        padding: 16,
        borderWidth: 1,
        borderColor: theme.border,
        alignItems: 'flex-start',
    },
    gridTitle: {
        fontSize: 14,
        color: theme.textSecondary,
        marginBottom: 4,
    },
    gridVal: {
        fontSize: 15,
        fontWeight: 'bold',
        color: theme.text,
        marginBottom: 2,
    },
    gridSub: {
        fontSize: 11,
        color: theme.textSecondary,
        marginTop: 4,
    },
    bulletRow: {
        flexDirection: 'row',
        marginBottom: 8,
    },
    bullet: {
        fontSize: 14,
        color: theme.primary,
        fontWeight: 'bold',
        marginRight: 8,
    },
    bulletText: {
        fontSize: 13,
        color: theme.text,
        flex: 1,
        lineHeight: 18,
    },
    disclaimerContainer: {
        flexDirection: 'row',
        backgroundColor: theme.border + '40',
        borderRadius: 8,
        padding: 12,
        marginTop: 8,
    },
    disclaimerText: {
        flex: 1,
        fontSize: 11,
        color: theme.textSecondary,
        lineHeight: 16,
    }
});
