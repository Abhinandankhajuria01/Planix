from PySide6.QtWidgets import QWidget, QVBoxLayout, QLabel, QFormLayout, QLineEdit, QPushButton, QHBoxLayout, QFrame
from PySide6.QtCore import Qt
from styles.theme import Theme
import db.database as db

class UserProfileView(QWidget):
    def __init__(self, parent=None):
        super().__init__(parent)
        self.init_ui()
        
    def init_ui(self):
        self.setStyleSheet(f"background-color: {Theme.BG_COLOR_MAIN};")
        self.layout = QVBoxLayout(self)
        self.layout.setContentsMargins(40, 40, 40, 40)
        
        self.header_label = QLabel("My Profile")
        self.header_label.setStyleSheet(f"font-size: 28px; font-weight: bold; color: {Theme.TEXT_COLOR_PRIMARY};")
        self.layout.addWidget(self.header_label)
        
        self.layout.addSpacing(30)
        
        card = QFrame()
        card.setStyleSheet(f"""
            QFrame {{
                background-color: {Theme.BG_COLOR_CARD};
                border-radius: 12px;
                padding: 30px;
            }}
        """)
        card_layout = QVBoxLayout(card)
        
        # Avatar placeholder
        avatar = QLabel("👤")
        avatar.setStyleSheet("font-size: 60px; background: transparent;")
        avatar.setAlignment(Qt.AlignCenter)
        card_layout.addWidget(avatar)
        card_layout.addSpacing(20)
        
        form_layout = QFormLayout()
        form_layout.setSpacing(20)
        
        self.email_input = QLineEdit(db.CURRENT_USER_EMAIL or "Not logged in")
        self.email_input.setReadOnly(True)
        self.email_input.setStyleSheet(f"""
            QLineEdit {{
                background-color: {Theme.BG_COLOR_MAIN};
                color: {Theme.TEXT_COLOR_SECONDARY};
                border: 1px solid {Theme.BORDER_COLOR};
                border-radius: 4px;
                padding: 10px;
                font-size: 14px;
            }}
        """)
        
        self.name_input = QLineEdit(db.CURRENT_USER_EMAIL.split('@')[0].capitalize() if db.CURRENT_USER_EMAIL else "User")
        self.name_input.setStyleSheet(f"""
            QLineEdit {{
                background-color: {Theme.BG_COLOR_SIDEBAR};
                color: {Theme.TEXT_COLOR_PRIMARY};
                border: 1px solid {Theme.BORDER_COLOR};
                border-radius: 4px;
                padding: 10px;
                font-size: 14px;
            }}
            QLineEdit:focus {{
                border: 1px solid {Theme.ACCENT_COLOR};
            }}
        """)
        
        email_lbl = QLabel("Email:")
        email_lbl.setStyleSheet(f"color: {Theme.TEXT_COLOR_SECONDARY}; font-size: 14px; background: transparent;")
        
        name_lbl = QLabel("Display Name:")
        name_lbl.setStyleSheet(f"color: {Theme.TEXT_COLOR_SECONDARY}; font-size: 14px; background: transparent;")
        
        form_layout.addRow(email_lbl, self.email_input)
        form_layout.addRow(name_lbl, self.name_input)
        
        card_layout.addLayout(form_layout)
        
        self.layout.addWidget(card)
        self.layout.addSpacing(20)
        
        self.save_btn = QPushButton("Update Profile")
        self.save_btn.setStyleSheet(f"""
            QPushButton {{
                background-color: {Theme.ACCENT_COLOR};
                color: white;
                border-radius: 6px;
                padding: 12px 24px;
                font-weight: bold;
                font-size: 14px;
            }}
            QPushButton:hover {{
                background-color: {Theme.ACCENT_COLOR_HOVER};
            }}
        """)
        self.save_btn.clicked.connect(self.save_profile)
        self.layout.addWidget(self.save_btn, alignment=Qt.AlignCenter)
        
        self.layout.addStretch()
        
    def save_profile(self):
        # We can implement a toast notification here
        pass
