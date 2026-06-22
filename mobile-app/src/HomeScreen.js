import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, ActivityIndicator, TouchableOpacity, TextInput } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { getProjects } from './api';
import { useCurrency } from './CurrencyContext';
import { useThemeContext } from './ThemeContext';
import { useLanguage } from './LanguageContext';
import { error } from './logger';

export default function HomeScreen({ navigation }) {
    const [projects, setProjects] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [currentTime, setCurrentTime] = useState(new Date());
    
    const isFocused = useIsFocused();
    const { currency } = useCurrency();
    const { theme } = useThemeContext();
    const { language, t } = useLanguage();
    const styles = getStyles(theme);

    useEffect(() => {
        if (isFocused) {
            loadProjects();
        }
    }, [isFocused]);

    useEffect(() => {
        const timer = setInterval(() => {
            setCurrentTime(new Date());
        }, 10000); // Update every 10 seconds to catch minute changes quickly
        return () => clearInterval(timer);
    }, []);

    const loadProjects = async () => {
        try {
            const data = await getProjects();
            setProjects(data);
        } catch (err) {
            error(err);
        } finally {
            setLoading(false);
        }
    };

    const getUrgencyColor = (deadlineStr) => {
        if (!deadlineStr) return theme.textSecondary;
        
        let dateParts = deadlineStr.split('/');
        let deadlineDate;
        if (dateParts.length === 3) {
            deadlineDate = new Date(dateParts[2], dateParts[1] - 1, dateParts[0]);
        } else {
            deadlineDate = new Date(deadlineStr);
        }

        if (isNaN(deadlineDate.getTime())) return theme.textSecondary;

        const now = new Date();
        const diffTime = deadlineDate - now;
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

        if (diffDays < 0) return theme.danger; // Overdue
        if (diffDays <= 3) return theme.danger;
        if (diffDays <= 7) return theme.warning;
        return theme.success;
    };

    const filteredProjects = projects.filter(p => 
        p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (p.client_name && p.client_name.toLowerCase().includes(searchQuery.toLowerCase()))
    );

    const renderProject = ({ item }) => {
        const budget = parseFloat(item.budget || 0);
        const spent = parseFloat(item.amount_spent || item.spent || 0);
        const progressPercentage = budget > 0 ? Math.min(100, Math.round((spent / budget) * 100)) : 0;
        
        return (
            <TouchableOpacity 
                style={styles.card} 
                onPress={() => navigation.navigate('ProjectDetail', { project: item })}
            >
                <View style={styles.cardHeader}>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.cardTitle}>{item.title}</Text>
                        <Text style={[
                            styles.cardStatus,
                            item.status === 'Active' && { color: theme.success },
                            item.status === 'Planned' && { color: theme.warning },
                            item.status === 'Completed' && { color: theme.text },
                            item.status === 'Terminated' && { color: theme.danger }
                        ]}>{item.status}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end', justifyContent: 'center' }}>
                        <TouchableOpacity onPress={() => navigation.navigate('ProjectForm', { project: item })} style={styles.actionBtn}>
                            <Text style={styles.actionText}>Edit</Text>
                        </TouchableOpacity>
                    </View>
                </View>

                {/* Deadline */}
                <View style={styles.metaRow}>
                    <Ionicons name="calendar-outline" size={14} color={theme.textSecondary} />
                    <Text style={styles.metaLabel}> Deadline: </Text>
                    <Text style={[styles.metaValue, { color: getUrgencyColor(item.deadline), fontWeight: 'bold' }]}>
                        {item.deadline || 'None'}
                    </Text>
                </View>

                {/* Progress / Budget */}
                <View style={styles.progressSection}>
                    <View style={styles.progressHeader}>
                        <Text style={styles.metaLabel}>Budget: {currency.symbol}{budget.toLocaleString()}</Text>
                        <Text style={styles.metaLabel}>Spent: {currency.symbol}{spent.toLocaleString()}</Text>
                    </View>
                    <View style={styles.progressContainer}>
                        <View style={[styles.progressBar, { width: `${progressPercentage}%`, backgroundColor: progressPercentage > 90 ? theme.danger : progressPercentage > 75 ? theme.warning : theme.primary }]} />
                    </View>
                </View>
            </TouchableOpacity>
        );
    };

    // Safe locale string logic
    let formattedDate = "";
    let formattedTime = "";
    try {
        formattedDate = currentTime.toLocaleDateString(language.code, { weekday: 'long', month: 'long', day: 'numeric' });
        formattedTime = currentTime.toLocaleTimeString(language.code, { hour: '2-digit', minute: '2-digit' });
    } catch (e) {
        // Fallback if the JS engine doesn't support the locale
        formattedDate = currentTime.toLocaleDateString();
        formattedTime = currentTime.toLocaleTimeString();
    }

    return (
        <View style={styles.container}>
            <View style={styles.topRow}>
                <View>
                    <Text style={styles.header}>{t("All Projects")}</Text>
                    <Text style={styles.timeText}>{formattedDate} • {formattedTime}</Text>
                </View>
            </View>

            <View style={styles.searchContainer}>
                <Ionicons name="search-outline" size={20} color={theme.textSecondary} style={styles.searchIcon} />
                <TextInput 
                    style={styles.searchInput}
                    placeholder={t("Search projects...")}
                    placeholderTextColor={theme.textSecondary}
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                />
                {searchQuery.length > 0 && (
                    <TouchableOpacity onPress={() => setSearchQuery('')}>
                        <Ionicons name="close-circle" size={20} color={theme.textSecondary} />
                    </TouchableOpacity>
                )}
            </View>

            {loading ? (
                <ActivityIndicator size="large" color={theme.primary} />
            ) : filteredProjects.length === 0 ? (
                <Text style={styles.emptyText}>
                    {searchQuery ? t("No projects match your search.") : t("No projects yet.")}
                </Text>
            ) : (
                <FlatList
                    data={filteredProjects}
                    keyExtractor={item => item.id}
                    renderItem={renderProject}
                    contentContainerStyle={{ paddingBottom: 20 }}
                    showsVerticalScrollIndicator={false}
                />
            )}
            
            <TouchableOpacity 
                style={styles.fab} 
                onPress={() => navigation.navigate('ProjectForm')}
            >
                <Text style={styles.fabText}>+</Text>
            </TouchableOpacity>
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
        fontSize: 28,
        fontWeight: 'bold',
        color: theme.text,
        marginBottom: 4,
    },
    timeText: {
        fontSize: 14,
        color: theme.primary,
        fontWeight: '600',
        textTransform: 'capitalize',
    },
    topRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 20,
        marginTop: 10,
    },
    searchContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: theme.card,
        borderRadius: 16,
        paddingHorizontal: 16,
        paddingVertical: 12,
        marginBottom: 20,
        borderWidth: 1,
        borderColor: theme.border,
    },
    searchIcon: {
        marginRight: 10,
    },
    searchInput: {
        flex: 1,
        color: theme.text,
        fontSize: 16,
    },
    emptyText: {
        color: theme.textSecondary,
        textAlign: 'center',
        marginTop: 40,
        fontSize: 16,
    },
    card: {
        backgroundColor: theme.card,
        borderRadius: 20,
        padding: 20,
        marginBottom: 16,
        borderWidth: 1,
        borderColor: theme.border,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.05,
        shadowRadius: 10,
        elevation: 2,
    },
    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 12,
    },
    cardTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: theme.text,
        marginBottom: 4,
    },
    cardStatus: {
        color: theme.primary,
        fontSize: 13,
        fontWeight: '600',
    },
    actionBtn: {
        padding: 6,
        backgroundColor: theme.isDark ? 'rgba(74, 144, 226, 0.1)' : 'rgba(13, 50, 94, 0.05)',
        borderRadius: 8,
    },
    actionText: {
        color: theme.primary,
        fontSize: 13,
        fontWeight: 'bold',
    },
    metaRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 16,
    },
    metaLabel: {
        color: theme.textSecondary,
        fontSize: 13,
    },
    metaValue: {
        fontSize: 13,
    },
    progressSection: {
        marginTop: 4,
    },
    progressHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 8,
    },
    progressContainer: {
        height: 6,
        backgroundColor: theme.isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.05)',
        borderRadius: 3,
        overflow: 'hidden',
    },
    progressBar: {
        height: '100%',
        borderRadius: 3,
    },
    fab: {
        position: 'absolute',
        bottom: 100,
        right: 24,
        width: 60,
        height: 60,
        borderRadius: 30,
        backgroundColor: theme.primary,
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 5,
        elevation: 5,
    },
    fabText: {
        fontSize: 32,
        color: '#FFFFFF',
        lineHeight: 34,
    }
});
