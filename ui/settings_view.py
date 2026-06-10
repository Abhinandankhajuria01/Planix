from PySide6.QtWidgets import QWidget, QVBoxLayout, QLabel, QFormLayout, QComboBox, QCheckBox, QPushButton, QMessageBox
from PySide6.QtCore import Qt
from styles.theme import Theme
import json
import os
from PySide6.QtCore import Qt
from styles.theme import Theme

class SettingsView(QWidget):
    def __init__(self, parent=None):
        super().__init__(parent)
        self.init_ui()
        
    def init_ui(self):
        self.setStyleSheet(f"background-color: {Theme.BG_COLOR_MAIN};")
        self.layout = QVBoxLayout(self)
        self.layout.setContentsMargins(40, 40, 40, 40)
        
        self.header_label = QLabel("Settings")
        self.header_label.setStyleSheet(f"font-size: 28px; font-weight: bold; color: {Theme.TEXT_COLOR_PRIMARY};")
        self.layout.addWidget(self.header_label)
        
        self.layout.addSpacing(30)
        
        form_layout = QFormLayout()
        form_layout.setSpacing(20)
        
        # Theme Setting
        self.theme_combo = QComboBox()
        self.theme_combo.addItems(["Dark (Default)", "Light", "System"])
        self.theme_combo.setStyleSheet(f"""
            QComboBox {{
                background-color: {Theme.BG_COLOR_CARD};
                color: {Theme.TEXT_COLOR_PRIMARY};
                border: 1px solid {Theme.BORDER_COLOR};
                border-radius: 4px;
                padding: 8px;
            }}
        """)
        theme_label = QLabel("Theme:")
        theme_label.setStyleSheet(f"color: {Theme.TEXT_COLOR_SECONDARY}; font-size: 16px;")
        form_layout.addRow(theme_label, self.theme_combo)
        
        # Notifications Setting
        self.notif_check = QCheckBox("Enable Desktop Notifications")
        self.notif_check.setChecked(True)
        self.notif_check.setStyleSheet(f"color: {Theme.TEXT_COLOR_PRIMARY}; font-size: 16px;")
        form_layout.addRow("", self.notif_check)

        # Email Reminders
        self.email_check = QCheckBox("Email Reminders for Tasks")
        self.email_check.setChecked(False)
        self.email_check.setStyleSheet(f"color: {Theme.TEXT_COLOR_PRIMARY}; font-size: 16px;")
        form_layout.addRow("", self.email_check)
        
        self.layout.addLayout(form_layout)
        
        self.layout.addSpacing(40)
        
        # Save Button
        self.save_btn = QPushButton("Save Settings")
        self.save_btn.setStyleSheet(f"""
            QPushButton {{
                background-color: {Theme.ACCENT_COLOR};
                color: white;
                border-radius: 6px;
                padding: 10px 20px;
                font-weight: bold;
                font-size: 14px;
            }}
            QPushButton:hover {{
                background-color: {Theme.ACCENT_COLOR_HOVER};
            }}
        """)
        self.save_btn.clicked.connect(self.save_settings)
        self.layout.addWidget(self.save_btn, alignment=Qt.AlignLeft)
        
        self.layout.addStretch()

        # Load existing settings
        current_theme = "Dark (Default)"
        try:
            if os.path.exists('settings.json'):
                with open('settings.json', 'r') as f:
                    settings = json.load(f)
                    current_theme = settings.get('theme', current_theme)
                    if current_theme == "Light":
                        self.theme_combo.setCurrentText("Light")
        except Exception:
            pass

    def save_settings(self):
        settings = {
            "theme": self.theme_combo.currentText()
        }
        with open('settings.json', 'w') as f:
            json.dump(settings, f)
            
        QMessageBox.information(self, "Settings Saved", "Your settings have been saved!\\n\\nPlease restart the application to apply the theme changes.")
