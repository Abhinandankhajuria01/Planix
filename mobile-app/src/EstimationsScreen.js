import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, ActivityIndicator, TouchableOpacity, Alert } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { getEstimations, deleteEstimation } from './api';
import { useCurrency, formatNumberWithLocale } from './CurrencyContext';
import { useThemeContext } from './ThemeContext';
import { useLanguage } from './LanguageContext';
import { error } from './logger';

export default function EstimationsScreen({ navigation }) {
    const [estimations, setEstimations] = useState([]);
    const [loading, setLoading] = useState(true);
    const isFocused = useIsFocused();
    const { currency } = useCurrency();
    const { theme } = useThemeContext();
    const { t } = useLanguage();
    const styles = getStyles(theme);

    useEffect(() => {
        if (isFocused) {
            loadEstimations();
        }
    }, [isFocused]);

    const loadEstimations = async () => {
        setLoading(true);
        try {
            const data = await getEstimations();
            setEstimations(data);
        } catch (err) {
            error("Failed to load estimations:", err);
            Alert.alert("Error", "Could not load saved estimates.");
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = (id) => {
        Alert.alert(
            "Delete Estimate",
            "Are you sure you want to remove this estimate?",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Delete",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            await deleteEstimation(id);
                            loadEstimations();
                        } catch (err) {
                            Alert.alert("Error", "Could not delete estimate.");
                        }
                    }
                }
            ]
        );
    };

    const renderItem = ({ item }) => {
        let estObj = {};
        try {
            estObj = typeof item.estimation_json === 'string'
                ? JSON.parse(item.estimation_json)
                : item.estimation_json;
        } catch (e) {
            estObj = {};
        }

        const minCost = estObj?.estimated_cost_range?.min || 0;
        const maxCost = estObj?.estimated_cost_range?.max || 0;
        const estCurr = estObj?.estimated_cost_range?.currency;
        let sym = currency.symbol;
        if (estCurr === 'INR') sym = '₹';
        else if (estCurr === 'USD') sym = '$';
        else if (estCurr === 'EUR') sym = '€';
        else if (estCurr === 'GBP') sym = '£';
        else if (estCurr === 'AUD' || estCurr === 'CAD') sym = '$';

        const currCode = estCurr || currency.code;
        const formattedMin = minCost ? `${sym}${formatNumberWithLocale(minCost, currCode)}` : 'N/A';
        const formattedMax = maxCost ? `${sym}${formatNumberWithLocale(maxCost, currCode)}` : '';
        const costRangeStr = formattedMax ? `${formattedMin} - ${formattedMax}` : formattedMin;

        let dateStr = item.created_at || '';
        if (dateStr && dateStr.includes('T')) {
            try {
                dateStr = new Date(dateStr).toLocaleDateString();
            } catch (e) {
                dateStr = dateStr.split('T')[0];
            }
        }

        return (
            <TouchableOpacity
                style={styles.card}
                onPress={() => navigation.navigate('EstimationResult', { estimation: item, isSaved: true })}
            >
                <View style={styles.cardHeader}>
                    <View style={styles.typeBadge}>
                        <Text style={styles.typeText}>{item.project_type || 'Project'}</Text>
                    </View>
                    <TouchableOpacity onPress={(e) => handleDelete(item.id, e)} style={styles.deleteButton}>
                        <Ionicons name="trash-outline" size={18} color={theme.danger} />
                    </TouchableOpacity>
                </View>

                <Text style={styles.costRangeText}>{costRangeStr}</Text>

                <View style={styles.metaRow}>
                    <Ionicons name="location-outline" size={14} color={theme.textSecondary} />
                    <Text style={styles.metaText}>{item.location || 'Unknown location'}</Text>
                </View>

                <View style={styles.metaRow}>
                    <Ionicons name="expand-outline" size={14} color={theme.textSecondary} />
                    <Text style={styles.metaText}>
                        Plot: {item.plot_size || 0} sq.ft • Built-up: {item.built_up_area || 0} sq.ft • Floors: {item.number_of_floors || 1}
                    </Text>
                </View>

                {dateStr ? (
                    <Text style={styles.dateText}>Generated on {dateStr}</Text>
                ) : null}
            </TouchableOpacity>
        );
    };

    return (
        <View style={styles.container}>
            <View style={styles.topRow}>
                <View>
                    <Text style={styles.header}>AI Estimations</Text>
                    <Text style={styles.subHeader}>Instant AI budgeting & planning</Text>
                </View>
                <TouchableOpacity
                    style={styles.newButton}
                    onPress={() => navigation.navigate('NewEstimation')}
                >
                    <Ionicons name="add" size={20} color="#fff" />
                    <Text style={styles.newButtonText}>New</Text>
                </TouchableOpacity>
            </View>

            {loading ? (
                <ActivityIndicator size="large" color={theme.primary} style={{ marginTop: 40 }} />
            ) : estimations.length === 0 ? (
                <View style={styles.emptyContainer}>
                    <Ionicons name="calculator-outline" size={64} color={theme.textSecondary} />
                    <Text style={styles.emptyTitle}>No AI Estimates Yet</Text>
                    <Text style={styles.emptySub}>
                        Generate instant construction cost estimates before you begin any work.
                    </Text>
                    <TouchableOpacity
                        style={[styles.newButton, { marginTop: 20, paddingHorizontal: 20 }]}
                        onPress={() => navigation.navigate('NewEstimation')}
                    >
                        <Text style={styles.newButtonText}>+ Generate First Estimate</Text>
                    </TouchableOpacity>
                </View>
            ) : (
                <FlatList
                    data={estimations}
                    renderItem={renderItem}
                    keyExtractor={(item) => item.id}
                    contentContainerStyle={{ paddingBottom: 20 }}
                />
            )}
        </View>
    );
}

const getStyles = (theme) => StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: theme.background,
        padding: 16,
    },
    topRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 16,
        marginTop: 8,
    },
    header: {
        fontSize: 24,
        fontWeight: 'bold',
        color: theme.text,
    },
    subHeader: {
        fontSize: 14,
        color: theme.textSecondary,
        marginTop: 2,
    },
    newButton: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: theme.primary,
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: 8,
    },
    newButtonText: {
        color: '#fff',
        fontWeight: 'bold',
        fontSize: 14,
        marginLeft: 4,
    },
    card: {
        backgroundColor: theme.cardBackground,
        borderRadius: 12,
        padding: 16,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: theme.border,
        elevation: 2,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 3,
    },
    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 8,
    },
    typeBadge: {
        backgroundColor: theme.primary + '20',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 6,
    },
    typeText: {
        color: theme.primary,
        fontSize: 12,
        fontWeight: 'bold',
    },
    deleteButton: {
        padding: 4,
    },
    costRangeText: {
        fontSize: 20,
        fontWeight: 'bold',
        color: theme.text,
        marginBottom: 10,
    },
    metaRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 6,
    },
    metaText: {
        fontSize: 13,
        color: theme.textSecondary,
        marginLeft: 6,
    },
    dateText: {
        fontSize: 11,
        color: theme.textSecondary,
        marginTop: 8,
        fontStyle: 'italic',
    },
    emptyContainer: {
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 60,
        paddingHorizontal: 30,
    },
    emptyTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: theme.text,
        marginTop: 16,
    },
    emptySub: {
        fontSize: 14,
        color: theme.textSecondary,
        textAlign: 'center',
        marginTop: 8,
        lineHeight: 20,
    }
});
