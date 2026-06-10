from PySide6.QtWidgets import QDialog, QVBoxLayout, QHBoxLayout, QLabel, QLineEdit, QPushButton
from PySide6.QtCore import Qt
from styles.theme import Theme

class TeamMemberFormDialog(QDialog):
    def __init__(self, parent=None):
        super().__init__(parent)
        self.setWindowTitle("Add Team Member")
        self.setFixedSize(400, 500)
        
        self.setStyleSheet(f"""
            QDialog {{
                background-color: {Theme.BG_COLOR_SIDEBAR};
                color: {Theme.TEXT_COLOR_PRIMARY};
            }}
            QLabel {{
                font-size: 14px;
                font-weight: bold;
                color: {Theme.TEXT_COLOR_PRIMARY};
            }}
            QLineEdit {{
                background-color: {Theme.BG_COLOR_MAIN};
                color: {Theme.TEXT_COLOR_PRIMARY};
                border: 1px solid {Theme.BORDER_COLOR};
                border-radius: 4px;
                padding: 8px;
                font-size: 14px;
            }}
            QLineEdit:focus {{
                border: 1px solid {Theme.ACCENT_COLOR};
            }}
        """)
        
        self.init_ui()
        
    def init_ui(self):
        layout = QVBoxLayout(self)
        layout.setContentsMargins(24, 24, 24, 24)
        layout.setSpacing(16)
        
        # Name
        layout.addWidget(QLabel("Name *"))
        self.name_input = QLineEdit()
        self.name_input.setPlaceholderText("e.g. Alice Smith")
        layout.addWidget(self.name_input)
        
        # Role
        layout.addWidget(QLabel("Role"))
        self.role_input = QLineEdit()
        self.role_input.setPlaceholderText("e.g. Lead Developer")
        layout.addWidget(self.role_input)
        
        # Contact
        layout.addWidget(QLabel("Contact Info"))
        self.contact_input = QLineEdit()
        self.contact_input.setPlaceholderText("e.g. email@example.com")
        layout.addWidget(self.contact_input)
        
        # Total Shifts
        layout.addWidget(QLabel("Total Shifts target"))
        self.shifts_input = QLineEdit()
        self.shifts_input.setPlaceholderText("e.g. 120")
        layout.addWidget(self.shifts_input)
        
        # Per Shift Rate
        layout.addWidget(QLabel("Per Shift Rate ($)"))
        self.rate_input = QLineEdit()
        self.rate_input.setPlaceholderText("e.g. 200")
        layout.addWidget(self.rate_input)
        
        layout.addStretch()
        
        # Buttons
        btn_layout = QHBoxLayout()
        btn_layout.addStretch()
        
        self.cancel_btn = QPushButton("Cancel")
        self.cancel_btn.setStyleSheet(f"""
            QPushButton {{
                background-color: transparent;
                color: {Theme.TEXT_COLOR_SECONDARY};
                border: 1px solid {Theme.BORDER_COLOR};
                padding: 8px 16px;
                border-radius: 4px;
            }}
            QPushButton:hover {{
                background-color: {Theme.BG_COLOR_MAIN};
                color: {Theme.TEXT_COLOR_PRIMARY};
            }}
        """)
        self.cancel_btn.clicked.connect(self.reject)
        self.cancel_btn.setCursor(Qt.PointingHandCursor)
        
        self.save_btn = QPushButton("Save Member")
        self.save_btn.setStyleSheet(f"""
            QPushButton {{
                background-color: {Theme.ACCENT_COLOR};
                color: #FFFFFF;
                border: none;
                padding: 8px 16px;
                border-radius: 4px;
                font-weight: bold;
            }}
            QPushButton:hover {{
                background-color: #528BFF;
            }}
        """)
        self.save_btn.clicked.connect(self.accept)
        self.save_btn.setCursor(Qt.PointingHandCursor)
        
        btn_layout.addWidget(self.cancel_btn)
        btn_layout.addWidget(self.save_btn)
        
        layout.addLayout(btn_layout)
        
    def get_data(self):
        return {
            "name": self.name_input.text().strip(),
            "role": self.role_input.text().strip(),
            "contact": self.contact_input.text().strip(),
            "total_shifts": self.shifts_input.text().strip(),
            "per_shift": self.rate_input.text().strip()
        }
