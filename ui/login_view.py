from PySide6.QtWidgets import QWidget, QVBoxLayout, QHBoxLayout, QLabel, QLineEdit, QPushButton, QSpacerItem, QSizePolicy
from PySide6.QtCore import Qt, Signal
from styles.theme import Theme
from ui.components.toast import ToastNotification
import db.database as db

class LoginView(QWidget):
    # Emitted when login is successful
    login_successful = Signal()
    signup_requested = Signal()

    def __init__(self, parent=None):
        super().__init__(parent)
        self.init_ui()
        
    def init_ui(self):
        # Main layout is vertical to center the form
        main_layout = QVBoxLayout(self)
        
        # Center horizontally
        h_layout = QHBoxLayout()
        
        # Form Container
        self.form_container = QWidget()
        self.form_container.setObjectName("LoginFormContainer")
        self.form_container.setStyleSheet(f"""
            QWidget#LoginFormContainer {{
                background-color: {Theme.BG_COLOR_SIDEBAR};
                border-radius: 12px;
                border: 1px solid {Theme.BORDER_COLOR};
            }}
        """)
        
        form_layout = QVBoxLayout(self.form_container)
        form_layout.setContentsMargins(40, 40, 40, 40)
        form_layout.setSpacing(20)
        
        # Logo / Title
        title_label = QLabel("Welcome Back")
        title_label.setStyleSheet(f"font-size: 24px; font-weight: bold; color: {Theme.TEXT_COLOR_PRIMARY}; border: none;")
        title_label.setAlignment(Qt.AlignCenter)
        form_layout.addWidget(title_label)
        
        subtitle_label = QLabel("Log in to Planix")
        subtitle_label.setStyleSheet(f"font-size: 14px; color: {Theme.TEXT_COLOR_SECONDARY}; border: none;")
        subtitle_label.setAlignment(Qt.AlignCenter)
        form_layout.addWidget(subtitle_label)
        
        form_layout.addSpacing(10)
        
        # Email Input
        self.email_input = QLineEdit()
        self.email_input.setPlaceholderText("Email address")
        form_layout.addWidget(self.email_input)
        
        # Password Input
        self.password_input = QLineEdit()
        self.password_input.setPlaceholderText("Password")
        self.password_input.setEchoMode(QLineEdit.Password)
        form_layout.addWidget(self.password_input)
        
        # Forgot Password Link
        forgot_pw_layout = QHBoxLayout()
        forgot_pw_layout.setContentsMargins(0, 0, 0, 0)
        forgot_pw_layout.addStretch()
        self.forgot_pw_link = QPushButton("Forgot password?")
        self.forgot_pw_link.setStyleSheet(f"""
            QPushButton {{
                color: {Theme.TEXT_COLOR_SECONDARY};
                background: transparent;
                border: none;
                font-size: 12px;
            }}
            QPushButton:hover {{
                color: {Theme.ACCENT_COLOR};
                text-decoration: underline;
            }}
        """)
        self.forgot_pw_link.setCursor(Qt.PointingHandCursor)
        self.forgot_pw_link.clicked.connect(self.handle_forgot_password)
        forgot_pw_layout.addWidget(self.forgot_pw_link)
        form_layout.addLayout(forgot_pw_layout)
        
        # Login Button
        self.login_btn = QPushButton("Log In")
        self.login_btn.clicked.connect(self.handle_login)
        self.login_btn.setCursor(Qt.PointingHandCursor)
        form_layout.addWidget(self.login_btn)

        # Signup Link
        self.signup_link = QPushButton("New to Planix? Sign Up")
        self.signup_link.setStyleSheet(f"""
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
        self.signup_link.setCursor(Qt.PointingHandCursor)
        self.signup_link.clicked.connect(self.signup_requested.emit)
        form_layout.addWidget(self.signup_link)
        
        # Toast Notification
        self.toast = ToastNotification(self)
        
        h_layout.addStretch()
        h_layout.addWidget(self.form_container)
        h_layout.addStretch()
        
        main_layout.addStretch()
        main_layout.addLayout(h_layout)
        main_layout.addStretch()

    def handle_login(self):
        email = self.email_input.text().strip().lower()
        password = self.password_input.text().strip()
        
        if not email or not password:
            self.toast.show_toast("Please enter email and password.", target_widget=self.form_container)
            return
            
        if db.verify_user(email, password):
            self.toast.hide()
            self.login_successful.emit()
        else:
            self.toast.show_toast("Invalid email or password.", target_widget=self.form_container)

    def handle_forgot_password(self):
        email = self.email_input.text()
        if not email:
            self.toast.show_toast("Please enter your email to reset your password.", target_widget=self.form_container)
        else:
            self.toast.show_toast(f"Password reset link sent to {email}", target_widget=self.form_container)
