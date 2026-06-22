import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, FlatList, Alert, Platform, LayoutAnimation, Animated, Modal, KeyboardAvoidingView } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { getTasks, addTask, deleteTask, updateTaskCompleted } from './api';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useThemeContext } from './ThemeContext';
import { useLanguage } from './LanguageContext';

export default function TasksScreen() {
    const [tasks, setTasks] = useState([]);
    const [desc, setDesc] = useState('');
    const [date, setDate] = useState('');
    const [time, setTime] = useState('');
    const [timeDateObj, setTimeDateObj] = useState(new Date());
    const [showTimePicker, setShowTimePicker] = useState(false);
    const [highPriority, setHighPriority] = useState(false);
    
    const isFocused = useIsFocused();
    const { theme, isDarkMode } = useThemeContext();
    const { t } = useLanguage();
    const styles = getStyles(theme);

    useEffect(() => {
        if (isFocused) loadTasks();
    }, [isFocused]);

    const loadTasks = async () => {
        const data = await getTasks();
        setTasks(data);
    };

    const handleDateChange = (text) => {
        let cleaned = text.replace(/\D/g, '');
        if (cleaned.length > 6) cleaned = cleaned.slice(0, 6);
        let chars = cleaned.split('');
        if (chars.length > 2) chars.splice(2, 0, '/');
        if (chars.length > 5) chars.splice(5, 0, '/');
        setDate(chars.join(''));
    };

    const handleTimeChange = (event, selectedDate) => {
        if (Platform.OS === 'android') {
            setShowTimePicker(false);
        }
        if (selectedDate) {
            setTimeDateObj(selectedDate);
            let hours = selectedDate.getHours();
            let minutes = selectedDate.getMinutes();
            const ampm = hours >= 12 ? 'PM' : 'AM';
            hours = hours % 12;
            hours = hours ? hours : 12; // the hour '0' should be '12'
            minutes = minutes < 10 ? '0' + minutes : minutes;
            setTime(`${hours}:${minutes} ${ampm}`);
        }
    };

    const handleToggleComplete = async (task) => {
        try {
            LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
            const newCompletedState = task.completed === 1 ? 0 : 1;
            await updateTaskCompleted(task.id, newCompletedState);
            loadTasks();
        } catch (err) {
            Alert.alert('Error', err.message);
        }
    };

    const handleDeleteTask = async (id) => {
        try {
            LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
            await deleteTask(id);
            loadTasks();
        } catch (err) {
            Alert.alert('Error', err.message);
        }
    };

    const handleAddTask = async () => {
        if (!desc.trim()) {
            Alert.alert('Error', 'Task description is required');
            return;
        }
        try {
            LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
            await addTask('global', desc, date, time, highPriority);
            setDesc(''); setDate(''); setTime(''); setHighPriority(false);
            loadTasks();
        } catch (err) {
            Alert.alert('Error', err.message);
        }
    };

    const renderTask = ({ item, index }) => {
        const isCompleted = item.completed === 1;

        return (
            <View style={[styles.taskCard, isCompleted && styles.completedCard]}>
                <TouchableOpacity onPress={() => handleToggleComplete(item)} style={styles.checkBtn}>
                    {isCompleted ? (
                        <Ionicons name="checkmark-circle" size={26} color={theme.success} />
                    ) : (
                        <Ionicons name="ellipse-outline" size={26} color={theme.textSecondary} />
                    )}
                </TouchableOpacity>
                <View style={styles.taskContent}>
                    <Text style={[styles.taskDesc, isCompleted && styles.completedText]}>{item.desc}</Text>
                <View style={styles.taskMetaRow}>
                    {item.date ? (
                        <View style={styles.metaItem}>
                            <Ionicons name="calendar-outline" size={14} color={theme.textSecondary} />
                            <Text style={styles.taskMeta}> {item.date}</Text>
                        </View>
                    ) : null}
                    {item.time ? (
                        <View style={styles.metaItem}>
                            <Ionicons name="time-outline" size={14} color={theme.textSecondary} />
                            <Text style={styles.taskMeta}> {item.time}</Text>
                        </View>
                    ) : null}
                    {item.high_priority === 1 ? (
                        <View style={styles.metaItem}>
                            <Ionicons name="alert-circle" size={14} color={theme.danger} />
                            <Text style={styles.priorityBadge}> High Priority</Text>
                        </View>
                    ) : null}
                </View>
            </View>
            <TouchableOpacity onPress={() => handleDeleteTask(item.id)} style={styles.deleteBtn}>
                <Ionicons name="trash-outline" size={20} color={theme.danger} />
            </TouchableOpacity>
        </View>
        );
    };

    return (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.container}>
            <Text style={styles.header}>{t("Tasks to do")}</Text>
            
            {/* Inline Task Creation Form */}
            <View style={styles.formContainer}>
                <TextInput 
                    style={styles.mainInput} 
                    value={desc} 
                    onChangeText={setDesc} 
                    placeholder={t("What needs to be done?")} 
                    placeholderTextColor={theme.textSecondary}
                />
                <View style={styles.formRow}>
                    <TextInput 
                        style={styles.smallInput} 
                        value={date} 
                        onChangeText={handleDateChange} 
                        placeholder="MM/DD/YY" 
                        placeholderTextColor={theme.textSecondary}
                        keyboardType="numeric"
                        maxLength={8}
                    />
                    
                    <TouchableOpacity style={styles.smallInput} onPress={() => setShowTimePicker(true)}>
                        <Text style={[styles.timeText, !time && styles.timePlaceholder]}>
                            {time ? time : 'Time (Select)'}
                        </Text>
                    </TouchableOpacity>

                    <TouchableOpacity 
                        style={[styles.checkbox, highPriority && styles.checkboxActive]} 
                        onPress={() => setHighPriority(!highPriority)}
                    >
                        <Text style={styles.checkboxText}>{highPriority ? '✓ High Priority' : 'High Priority'}</Text>
                    </TouchableOpacity>
                </View>
                
                <TouchableOpacity style={styles.addBtnFull} onPress={handleAddTask}>
                    <Text style={styles.addBtnText}>{t("Add Task")}</Text>
                </TouchableOpacity>

                {Platform.OS === 'ios' ? (
                    <Modal visible={showTimePicker} transparent animationType="slide">
                        <View style={styles.pickerModalOverlay}>
                            <View style={styles.pickerModalContainer}>
                                <View style={styles.pickerHeader}>
                                    <TouchableOpacity onPress={() => setShowTimePicker(false)}>
                                        <Text style={styles.pickerCancel}>Cancel</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity onPress={() => setShowTimePicker(false)}>
                                        <Text style={styles.pickerDone}>Done</Text>
                                    </TouchableOpacity>
                                </View>
                                <DateTimePicker
                                    value={timeDateObj}
                                    mode="time"
                                    is24Hour={false}
                                    display="spinner"
                                    onChange={handleTimeChange}
                                    textColor={isDarkMode ? '#FFFFFF' : '#000000'}
                                    themeVariant={isDarkMode ? "dark" : "light"}
                                    style={{ height: 200 }}
                                />
                            </View>
                        </View>
                    </Modal>
                ) : (
                    showTimePicker && (
                        <DateTimePicker
                            value={timeDateObj}
                            mode="time"
                            is24Hour={false}
                            display="default"
                            onChange={handleTimeChange}
                        />
                    )
                )}
            </View>

            {/* Tasks Feed */}
            <FlatList
                data={tasks}
                keyExtractor={item => item.id}
                renderItem={renderTask}
                contentContainerStyle={{ paddingBottom: 100 }}
                showsVerticalScrollIndicator={false}
                ListEmptyComponent={<Text style={styles.emptyText}>{t("No tasks to do yet. Add one above!")}</Text>}
            />
        </KeyboardAvoidingView>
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
        marginBottom: 16,
        marginTop: 10,
    },
    formContainer: {
        backgroundColor: theme.card,
        borderRadius: 24,
        padding: 16,
        marginBottom: 20,
    },
    mainInput: {
        backgroundColor: theme.inputBackground,
        color: theme.text,
        borderRadius: 12,
        padding: 12,
        fontSize: 15,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: theme.border,
    },
    formRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 8,
        marginBottom: 12,
    },
    smallInput: {
        backgroundColor: theme.inputBackground,
        borderRadius: 12,
        padding: 10,
        height: 40,
        justifyContent: 'center',
        alignItems: 'center',
        flex: 1,
        minWidth: '28%',
        borderWidth: 1,
        borderColor: theme.border,
        color: theme.text,
        fontSize: 13,
        textAlign: 'center',
    },
    timeText: {
        color: theme.text,
        fontSize: 13,
        textAlign: 'center',
    },
    timePlaceholder: {
        color: theme.textSecondary,
        textAlign: 'center',
    },
    checkbox: {
        backgroundColor: theme.inputBackground,
        paddingVertical: 10,
        paddingHorizontal: 12,
        height: 40,
        justifyContent: 'center',
        borderRadius: 12,
        borderWidth: 1,
        borderColor: theme.border,
    },
    checkboxActive: {
        borderColor: theme.danger,
        backgroundColor: theme.isDark ? 'rgba(255, 107, 107, 0.1)' : 'rgba(231, 76, 60, 0.1)',
    },
    checkboxText: {
        color: theme.danger,
        fontSize: 12,
        fontWeight: 'bold',
    },
    addBtnFull: {
        backgroundColor: theme.primary,
        paddingVertical: 14,
        borderRadius: 12,
        alignItems: 'center',
    },
    addBtnText: {
        color: '#FFFFFF', // keep white text for button
        fontWeight: 'bold',
        fontSize: 15,
    },
    taskCard: {
        backgroundColor: theme.card,
        borderRadius: 20,
        padding: 16,
        marginBottom: 12,
        borderLeftWidth: 6,
        borderLeftColor: theme.primary,
        flexDirection: 'row',
        alignItems: 'center',
    },
    checkBtn: {
        marginRight: 12,
        justifyContent: 'center',
        alignItems: 'center',
    },
    deleteBtn: {
        padding: 8,
        marginLeft: 8,
    },
    taskContent: {
        flex: 1,
    },
    taskDesc: {
        fontSize: 16,
        color: theme.text,
        marginBottom: 8,
        fontWeight: '500',
    },
    completedCard: {
        opacity: 0.7,
        borderLeftColor: theme.success,
    },
    completedText: {
        textDecorationLine: 'line-through',
        color: theme.textSecondary,
    },
    taskMetaRow: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 12,
    },
    metaItem: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    taskMeta: {
        color: theme.textSecondary,
        fontSize: 13,
    },
    priorityBadge: {
        color: theme.danger,
        fontSize: 13,
        fontWeight: 'bold',
    },
    emptyText: {
        color: theme.textSecondary,
        textAlign: 'center',
        marginTop: 20,
    },
    pickerModalOverlay: {
        flex: 1,
        justifyContent: 'flex-end',
        backgroundColor: theme.overlay,
    },
    pickerModalContainer: {
        backgroundColor: theme.background,
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        paddingBottom: Platform.OS === 'ios' ? 40 : 20,
    },
    pickerHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 16,
        borderBottomWidth: 1,
        borderBottomColor: theme.border,
    },
    pickerCancel: {
        color: theme.danger,
        fontSize: 16,
    },
    pickerDone: {
        color: theme.primary,
        fontSize: 16,
        fontWeight: 'bold',
    }
});
