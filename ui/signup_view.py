from PySide6.QtWidgets import (QWidget, QVBoxLayout, QHBoxLayout, QLabel, 
                               QLineEdit, QPushButton, QFrame, QGraphicsDropShadowEffect, QGraphicsOpacityEffect)
from PySide6.QtCore import Qt, Signal, QPropertyAnimation, QEasingCurve
from styles.theme import Theme
from ui.components.toast import ToastNotification
import db.database as db

class SignupView(QWidget):
    login_requested = Signal()
    signup_successful = Signal()

    def __init__(self, parent=None):
        super().__init__(parent)
        self.init_ui()
        
    def init_ui(self):
        self.setStyleSheet(f"background-color: {Theme.BG_COLOR_MAIN};")
        main_layout = QVBoxLayout(self)
        
        # Center horizontally and vertically
        h_layout = QHBoxLayout()
        v_layout = QVBoxLayout()
        
        # Create Card
        self.form_container = QFrame()
        self.form_container.setObjectName("SignupFormContainer")
        self.form_container.setFixedSize(400, 500)
        self.form_container.setStyleSheet(f"""
            QWidget#SignupFormContainer {{
                background-color: {Theme.BG_COLOR_CARD};
                border-radius: 12px;
                border: 1px solid {Theme.BORDER_COLOR};
            }}
        """)
        
        # Add shadow to card
        shadow = QGraphicsDropShadowEffect()
        shadow.setBlurRadius(20)
        shadow.setColor(Qt.black)
        shadow.setOffset(0, 4)
        self.form_container.setGraphicsEffect(shadow)
        
        form_layout = QVBoxLayout(self.form_container)
        form_layout.setContentsMargins(40, 40, 40, 40)
        form_layout.setSpacing(20)
        
        # Title
        title_label = QLabel("Create an Account")
        title_label.setStyleSheet(f"""
            font-size: 24px; 
            font-weight: bold; 
            color: {Theme.TEXT_COLOR_PRIMARY};
            border: none;
        """)
        title_label.setAlignment(Qt.AlignCenter)
        form_layout.addWidget(title_label)
        
        subtitle_label = QLabel("Join next-gen planning with Planix")
        subtitle_label.setStyleSheet(f"""
            font-size: 14px; 
            color: {Theme.TEXT_COLOR_SECONDARY};
            border: none;
        """)
        subtitle_label.setAlignment(Qt.AlignCenter)
        form_layout.addWidget(subtitle_label)
        
        form_layout.addSpacing(10)
        
        # Input Styling
        input_style = f"""
            QLineEdit {{
                background-color: {Theme.BG_COLOR_MAIN};
                color: {Theme.TEXT_COLOR_PRIMARY};
                border: 1px solid {Theme.BORDER_COLOR};
                border-radius: 6px;
                padding: 10px;
                font-size: 14px;
            }}
            QLineEdit:focus {{
                border: 1px solid {Theme.ACCENT_COLOR};
            }}
        """
        
        # Name Input
        self.name_input = QLineEdit()
        self.name_input.setPlaceholderText("Full Name")
        self.name_input.setStyleSheet(input_style)
        form_layout.addWidget(self.name_input)
        
        # Email Input
        self.email_input = QLineEdit()
        self.email_input.setPlaceholderText("Email Address")
        self.email_input.setStyleSheet(input_style)
        form_layout.addWidget(self.email_input)
        
        # Password Input
        self.password_input = QLineEdit()
        self.password_input.setPlaceholderText("Password")
        self.password_input.setEchoMode(QLineEdit.Password)
        self.password_input.setStyleSheet(input_style)
        form_layout.addWidget(self.password_input)
        
        form_layout.addSpacing(10)
        
        # Signup Button
        self.signup_btn = QPushButton("Create Account")
        self.signup_btn.setFixedHeight(40)
        self.signup_btn.setStyleSheet(f"""
            QPushButton {{
                background-color: {Theme.ACCENT_COLOR};
                color: white;
                font-weight: bold;
                border-radius: 6px;
                font-size: 14px;
            }}
            QPushButton:hover {{
                background-color: #4A5568;
            }}
        """)
        self.signup_btn.setCursor(Qt.PointingHandCursor)
        self.signup_btn.clicked.connect(self.handle_signup)
        form_layout.addWidget(self.signup_btn)
        
        # Login Link
        self.login_link = QPushButton("Already have an account? Log In")
        self.login_link.setStyleSheet(f"""
            QPushButton {{
                color: {Theme.TEXT_COLOR_SECONDARY};
                background: transparent;
                border: none;
                font-size: 13px;
                text-decoration: underline;
            }}
            QPushButton:hover {{
                color: {Theme.TEXT_COLOR_PRIMARY};
            }}
        """)
        self.login_link.setCursor(Qt.PointingHandCursor)
        self.login_link.clicked.connect(self.login_requested.emit)
        form_layout.addWidget(self.login_link)
        
        # Toast Notification
        self.toast = ToastNotification(self)
        
        h_layout.addStretch()
        h_layout.addWidget(self.form_container)
        h_layout.addStretch()
        
        v_layout.addStretch()
        v_layout.addLayout(h_layout)
        v_layout.addStretch()
        
        main_layout.addLayout(v_layout)
        
    def handle_signup(self):
        name = self.name_input.text().strip()
        email = self.email_input.text().strip().lower()
        password = self.password_input.text().strip()
        
        if not name or not email or not password:
            self.toast.show_toast("Please fill in all fields.", target_widget=self.form_container)
        else:
            success, msg = db.create_user(email, name, password)
            if success:
                # Log them in automatically
                db.CURRENT_USER_EMAIL = email
                self.signup_successful.emit()
            else:
                self.toast.show_toast(msg, target_widget=self.form_container)
