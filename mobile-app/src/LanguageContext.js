import React, { createContext, useState, useContext, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { error } from './logger';

const LanguageContext = createContext();

export const LANGUAGES = [
    { code: 'en', name: 'English', nativeName: 'English' },
    { code: 'es', name: 'Spanish', nativeName: 'Español' },
    { code: 'fr', name: 'French', nativeName: 'Français' },
    { code: 'de', name: 'German', nativeName: 'Deutsch' },
    { code: 'zh', name: 'Chinese', nativeName: '中文' },
    { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी' },
    { code: 'ar', name: 'Arabic', nativeName: 'العربية' },
    { code: 'pt', name: 'Portuguese', nativeName: 'Português' },
    { code: 'ru', name: 'Russian', nativeName: 'Русский' },
    { code: 'ja', name: 'Japanese', nativeName: '日本語' },
    { code: 'it', name: 'Italian', nativeName: 'Italiano' },
    { code: 'ko', name: 'Korean', nativeName: '한국어' },
    { code: 'tr', name: 'Turkish', nativeName: 'Türkçe' },
    { code: 'nl', name: 'Dutch', nativeName: 'Nederlands' },
    { code: 'pl', name: 'Polish', nativeName: 'Polski' },
    { code: 'vi', name: 'Vietnamese', nativeName: 'Tiếng Việt' },
    { code: 'th', name: 'Thai', nativeName: 'ไทย' },
    { code: 'sv', name: 'Swedish', nativeName: 'Svenska' },
    { code: 'fi', name: 'Finnish', nativeName: 'Suomi' },
    { code: 'da', name: 'Danish', nativeName: 'Dansk' },
    { code: 'no', name: 'Norwegian', nativeName: 'Norsk' },
    { code: 'el', name: 'Greek', nativeName: 'Ελληνικά' },
    { code: 'cs', name: 'Czech', nativeName: 'Čeština' },
    { code: 'hu', name: 'Hungarian', nativeName: 'Magyar' },
    { code: 'ro', name: 'Romanian', nativeName: 'Română' },
    { code: 'uk', name: 'Ukrainian', nativeName: 'Українська' },
    { code: 'bg', name: 'Bulgarian', nativeName: 'Български' },
    { code: 'hr', name: 'Croatian', nativeName: 'Hrvatski' },
    { code: 'sk', name: 'Slovak', nativeName: 'Slovenčina' },
    { code: 'sl', name: 'Slovenian', nativeName: 'Slovenščina' },
    { code: 'sr', name: 'Serbian', nativeName: 'Српски' },
    { code: 'lt', name: 'Lithuanian', nativeName: 'Lietuvių' },
    { code: 'lv', name: 'Latvian', nativeName: 'Latviešu' },
    { code: 'et', name: 'Estonian', nativeName: 'Eesti' },
    { code: 'ms', name: 'Malay', nativeName: 'Bahasa Melayu' },
    { code: 'id', name: 'Indonesian', nativeName: 'Bahasa Indonesia' },
    { code: 'fil', name: 'Filipino', nativeName: 'Filipino' },
    { code: 'sw', name: 'Swahili', nativeName: 'Kiswahili' },
    { code: 'af', name: 'Afrikaans', nativeName: 'Afrikaans' },
    { code: 'he', name: 'Hebrew', nativeName: 'עברית' },
    { code: 'fa', name: 'Persian', nativeName: 'فارسی' },
    { code: 'ur', name: 'Urdu', nativeName: 'اردو' },
    { code: 'bn', name: 'Bengali', nativeName: 'বাংলা' },
    { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்' },
    { code: 'te', name: 'Telugu', nativeName: 'తెలుగు' },
    { code: 'ml', name: 'Malayalam', nativeName: 'മലയാളം' },
    { code: 'mr', name: 'Marathi', nativeName: 'मराठी' },
    { code: 'gu', name: 'Gujarati', nativeName: 'ગુજરાતી' },
    { code: 'kn', name: 'Kannada', nativeName: 'ಕನ್ನಡ' },
    { code: 'pa', name: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ' },
];

const translations = {
    es: {
        "Log In": "Iniciar sesión",
        "Forgot Password?": "¿Olvidaste tu contraseña?",
        "Create Account": "Crear Cuenta",
        "Select Language": "Seleccionar Idioma",
        "Sign in with Google": "Iniciar sesión con Google",
        "Sign in with Apple": "Iniciar sesión con Apple",
        "All Projects": "Todos los Proyectos",
        "Search projects...": "Buscar proyectos...",
        "No projects yet.": "Aún no hay proyectos.",
        "No projects match your search.": "No hay proyectos que coincidan con su búsqueda.",
        "Projects": "Proyectos",
        "Tasks": "Tareas",
        "Settings": "Ajustes",
        "Language": "Idioma",
        "Currency": "Moneda",
        "Dark Mode": "Modo oscuro",
        "Light Mode": "Modo claro",
        "Logout": "Cerrar sesión",
        "Tasks to do": "Tareas por hacer",
        "Select Currency": "Seleccionar Moneda"
    },
    fr: {
        "Log In": "Connexion",
        "Forgot Password?": "Mot de passe oublié?",
        "Create Account": "Créer un compte",
        "Select Language": "Choisir la langue",
        "Sign in with Google": "Se connecter avec Google",
        "Sign in with Apple": "Se connecter avec Apple",
        "All Projects": "Tous les projets",
        "Search projects...": "Rechercher des projets...",
        "No projects yet.": "Pas encore de projets.",
        "No projects match your search.": "Aucun projet ne correspond à votre recherche.",
        "Projects": "Projets",
        "Tasks": "Tâches",
        "Settings": "Paramètres",
        "Language": "Langue",
        "Currency": "Devise",
        "Dark Mode": "Mode sombre",
        "Light Mode": "Mode clair",
        "Logout": "Déconnexion",
        "Tasks to do": "Tâches à faire",
        "Select Currency": "Choisir la devise"
    },
    de: {
        "Log In": "Anmelden",
        "Forgot Password?": "Passwort vergessen?",
        "Create Account": "Konto erstellen",
        "Select Language": "Sprache auswählen",
        "Sign in with Google": "Mit Google anmelden",
        "Sign in with Apple": "Mit Apple anmelden",
        "All Projects": "Alle Projekte",
        "Search projects...": "Projekte suchen...",
        "No projects yet.": "Noch keine Projekte.",
        "No projects match your search.": "Keine Projekte entsprechen Ihrer Suche.",
        "Projects": "Projekte",
        "Tasks": "Aufgaben",
        "Settings": "Einstellungen",
        "Language": "Sprache",
        "Currency": "Währung",
        "Dark Mode": "Dunkler Modus",
        "Light Mode": "Heller Modus",
        "Logout": "Abmelden",
        "Tasks to do": "Aufgaben",
        "Select Currency": "Währung auswählen"
    },
    zh: {
        "Log In": "登录",
        "Forgot Password?": "忘记密码？",
        "Create Account": "创建账号",
        "Select Language": "选择语言",
        "Sign in with Google": "使用 Google 登录",
        "Sign in with Apple": "使用 Apple 登录",
        "All Projects": "所有项目",
        "Search projects...": "搜索项目...",
        "No projects yet.": "暂无项目。",
        "No projects match your search.": "没有符合您搜索条件的项目。",
        "Projects": "项目",
        "Tasks": "任务",
        "Settings": "设置",
        "Language": "语言",
        "Currency": "货币",
        "Dark Mode": "暗模式",
        "Light Mode": "亮模式",
        "Logout": "登出",
        "Tasks to do": "待办任务",
        "Select Currency": "选择货币"
    },
    hi: {
        "Log In": "लॉग इन करें",
        "Forgot Password?": "पासवर्ड भूल गए?",
        "Create Account": "खाता बनाएं",
        "Select Language": "भाषा चुनें",
        "Sign in with Google": "Google से साइन इन करें",
        "Sign in with Apple": "Apple से साइन इन करें",
        "All Projects": "सभी प्रोजेक्ट्स",
        "Search projects...": "प्रोजेक्ट्स खोजें...",
        "No projects yet.": "अभी तक कोई प्रोजेक्ट नहीं।",
        "No projects match your search.": "आपकी खोज से कोई प्रोजेक्ट मेल नहीं खाता।",
        "Projects": "प्रोजेक्ट्स",
        "Tasks": "कार्य",
        "Settings": "सेटिंग्स",
        "Language": "भाषा",
        "Currency": "मुद्रा",
        "Dark Mode": "डार्क मोड",
        "Light Mode": "लाइट मोड",
        "Logout": "लॉग आउट",
        "Tasks to do": "करने के लिए कार्य",
        "Select Currency": "मुद्रा चुनें"
    },
    ar: {
        "Log In": "تسجيل الدخول",
        "Forgot Password?": "هل نسيت كلمة المرور؟",
        "Create Account": "إنشاء حساب",
        "Select Language": "اختر اللغة",
        "Sign in with Google": "تسجيل الدخول باستخدام Google",
        "Sign in with Apple": "تسجيل الدخول باستخدام Apple",
        "All Projects": "جميع المشاريع",
        "Search projects...": "البحث في المشاريع...",
        "No projects yet.": "لا توجد مشاريع بعد.",
        "No projects match your search.": "لا توجد مشاريع تطابق بحثك.",
        "Projects": "المشاريع",
        "Tasks": "المهام",
        "Settings": "الإعدادات",
        "Language": "اللغة",
        "Currency": "العملة",
        "Dark Mode": "الوضع الداكن",
        "Light Mode": "الوضع الفاتح",
        "Logout": "تسجيل الخروج",
        "Tasks to do": "المهام المطلوب إنجازها",
        "Select Currency": "اختر العملة"
    },
    pt: {
        "Log In": "Entrar",
        "Forgot Password?": "Esqueceu a senha?",
        "Create Account": "Criar Conta",
        "Select Language": "Selecionar Idioma",
        "Sign in with Google": "Entrar com Google",
        "Sign in with Apple": "Entrar com Apple",
        "All Projects": "Todos os Projetos",
        "Search projects...": "Pesquisar projetos...",
        "No projects yet.": "Nenhum projeto ainda.",
        "No projects match your search.": "Nenhum projeto corresponde à sua pesquisa.",
        "Projects": "Projetos",
        "Tasks": "Tarefas",
        "Settings": "Configurações",
        "Language": "Idioma",
        "Currency": "Moeda",
        "Dark Mode": "Modo Escuro",
        "Light Mode": "Modo Claro",
        "Logout": "Sair",
        "Tasks to do": "Tarefas a fazer",
        "Select Currency": "Selecionar Moeda"
    },
    ru: {
        "Log In": "Войти",
        "Forgot Password?": "Забыли пароль?",
        "Create Account": "Создать аккауunt",
        "Select Language": "Выберите язык",
        "Sign in with Google": "Войти через Google",
        "Sign in with Apple": "Войти через Apple",
        "All Projects": "Все проекты",
        "Search projects...": "Поиск проектов...",
        "No projects yet.": "Проектов пока нет.",
        "No projects match your search.": "Нет проектов, соответствующих вашему запросу.",
        "Projects": "Проекты",
        "Tasks": "Задачи",
        "Settings": "Настройки",
        "Language": "Язык",
        "Currency": "Валюта",
        "Dark Mode": "Темный режим",
        "Light Mode": "Светлый режим",
        "Logout": "Выйти",
        "Tasks to do": "Задачи для выполнения",
        "Select Currency": "Выберите валюту"
    },
    ja: {
        "Log In": "ログイン",
        "Forgot Password?": "パスワードをお忘れですか？",
        "Create Account": "アカウント作成",
        "Select Language": "言語を選択",
        "Sign in with Google": "Googleでログイン",
        "Sign in with Apple": "Appleでログイン",
        "All Projects": "すべてのプロジェクト",
        "Search projects...": "プロジェクトを検索...",
        "No projects yet.": "プロジェクトはまだありません。",
        "No projects match your search.": "検索に一致するプロジェクトはありません。",
        "Projects": "プロジェクト",
        "Tasks": "タスク",
        "Settings": "設定",
        "Language": "言語",
        "Currency": "通貨",
        "Dark Mode": "ダークモード",
        "Light Mode": "ライトモード",
        "Logout": "ログアウト",
        "Tasks to do": "やるべきタスク",
        "Select Currency": "通貨を選択"
    }
};

export const LanguageProvider = ({ children }) => {
    const [language, setLanguage] = useState(LANGUAGES[0]); // Default to English

    useEffect(() => {
        const loadLanguage = async () => {
            try {
                const savedCode = await AsyncStorage.getItem('@planix_language');
                if (savedCode) {
                    const found = LANGUAGES.find(l => l.code === savedCode);
                    if (found) setLanguage(found);
                }
            } catch (e) {
                error('Failed to load language', e);
            }
        };
        loadLanguage();
    }, []);

    const changeLanguage = async (langCode) => {
        const found = LANGUAGES.find(l => l.code === langCode);
        if (found) {
            setLanguage(found);
            try {
                await AsyncStorage.setItem('@planix_language', found.code);
            } catch (e) {
                error('Failed to save language', e);
            }
        }
    };

    const t = (key) => {
        if (language.code === 'en') return key;
        if (translations[language.code] && translations[language.code][key]) {
            return translations[language.code][key];
        }
        return key; // Fallback to English/Key
    };

    return (
        <LanguageContext.Provider value={{ language, changeLanguage, t }}>
            {children}
        </LanguageContext.Provider>
    );
};

export const useLanguage = () => useContext(LanguageContext);
