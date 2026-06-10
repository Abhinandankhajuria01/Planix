from PySide6.QtWidgets import QDialog, QVBoxLayout, QHBoxLayout, QLabel, QLineEdit, QTextEdit, QComboBox, QPushButton, QFileDialog, QScrollArea, QWidget
from PySide6.QtCore import Qt
from styles.theme import Theme

class ProjectFormDialog(QDialog):
    def __init__(self, parent=None, project_data=None):
        super().__init__(parent)
        self.project_data = project_data
        
        if self.project_data:
            self.setWindowTitle("Edit Project")
        else:
            self.setWindowTitle("New Project")
            
        self.invoice_path = self.project_data.get("invoice_path", "") if self.project_data else ""
        self.plan_path = self.project_data.get("plan_path", "") if self.project_data else ""
            
        self.setFixedSize(450, 800)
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
            QLineEdit, QTextEdit, QComboBox {{
                background-color: {Theme.BG_COLOR_MAIN};
                color: {Theme.TEXT_COLOR_PRIMARY};
                border: 1px solid {Theme.BORDER_COLOR};
                border-radius: 4px;
                padding: 8px;
                font-size: 14px;
            }}
            QLineEdit:focus, QTextEdit:focus, QComboBox:focus {{
                border: 1px solid {Theme.ACCENT_COLOR};
            }}
        """)
        
        main_layout = QVBoxLayout(self)
        main_layout.setContentsMargins(0, 0, 0, 0)
        
        scroll = QScrollArea()
        scroll.setWidgetResizable(True)
        scroll.setStyleSheet("QScrollArea { border: none; background-color: transparent; }")
        
        content_widget = QWidget()
        self.layout = QVBoxLayout(content_widget)
        self.layout.setSpacing(15)
        self.layout.setContentsMargins(20, 20, 20, 20)
        
        scroll.setWidget(content_widget)
        main_layout.addWidget(scroll)
        
        self.init_ui()
        
    def init_ui(self):
        layout = self.layout
        
        # Title
        layout.addWidget(QLabel("Project Title"))
        self.title_input = QLineEdit()
        self.title_input.setPlaceholderText("e.g. Website Redesign")
        layout.addWidget(self.title_input)
        
        # Status
        layout.addWidget(QLabel("Status"))
        self.status_input = QComboBox()
        self.status_input.addItems(["Active", "In Progress", "Planned", "Completed"])
        layout.addWidget(self.status_input)
        
        # Location
        layout.addWidget(QLabel("Site Location"))
        self.location_input = QLineEdit()
        self.location_input.setPlaceholderText("e.g. New York, NY or Remote")
        layout.addWidget(self.location_input)
        
        # Timeline
        timeline_layout = QHBoxLayout()
        timeline_layout.setContentsMargins(0, 0, 0, 0)
        
        start_layout = QVBoxLayout()
        start_layout.addWidget(QLabel("Start Date"))
        self.start_date_input = QLineEdit()
        self.start_date_input.setPlaceholderText("DD/MM/YYYY")
        start_layout.addWidget(self.start_date_input)
        
        deadline_layout = QVBoxLayout()
        deadline_layout.addWidget(QLabel("Deadline"))
        self.deadline_input = QLineEdit()
        self.deadline_input.setPlaceholderText("DD/MM/YYYY")
        deadline_layout.addWidget(self.deadline_input)
        
        timeline_layout.addLayout(start_layout)
        timeline_layout.addLayout(deadline_layout)
        layout.addLayout(timeline_layout)
        
        # Client Information
        client_layout = QHBoxLayout()
        client_layout.setContentsMargins(0, 0, 0, 0)
        
        name_layout = QVBoxLayout()
        name_layout.addWidget(QLabel("Client Name"))
        self.client_name_input = QLineEdit()
        self.client_name_input.setPlaceholderText("e.g. Acme Corp")
        name_layout.addWidget(self.client_name_input)
        
        contact_layout = QVBoxLayout()
        contact_layout.addWidget(QLabel("Client Contact"))
        self.client_contact_input = QLineEdit()
        self.client_contact_input.setPlaceholderText("Email or Phone")
        contact_layout.addWidget(self.client_contact_input)
        
        client_layout.addLayout(name_layout)
        client_layout.addLayout(contact_layout)
        layout.addLayout(client_layout)
        
        # Financials
        financials_layout = QHBoxLayout()
        financials_layout.setContentsMargins(0, 0, 0, 0)
        
        budget_layout = QVBoxLayout()
        budget_layout.addWidget(QLabel("Budget ($)"))
        self.budget_input = QLineEdit()
        self.budget_input.setPlaceholderText("e.g. 50000")
        budget_layout.addWidget(self.budget_input)
        
        spent_layout = QVBoxLayout()
        spent_layout.addWidget(QLabel("Amount Spent ($)"))
        self.spent_input = QLineEdit()
        self.spent_input.setPlaceholderText("e.g. 25000")
        spent_layout.addWidget(self.spent_input)
        
        financials_layout.addLayout(budget_layout)
        financials_layout.addLayout(spent_layout)
        layout.addLayout(financials_layout)
        
        # Documents
        docs_layout = QVBoxLayout()
        docs_layout.addWidget(QLabel("Documents (PDFs)"))
        
        # Invoice
        inv_hlayout = QHBoxLayout()
        self.inv_btn = QPushButton("Upload Invoice")
        self.inv_btn.setCursor(Qt.PointingHandCursor)
        self.inv_btn.clicked.connect(self.select_invoice)
        self.inv_label = QLabel(self.invoice_path.split("/")[-1] if self.invoice_path else "No file selected")
        self.inv_label.setStyleSheet(f"color: {Theme.TEXT_COLOR_SECONDARY}; font-size: 12px;")
        
        self.inv_remove_btn = QPushButton("✕")
        self.inv_remove_btn.setFixedSize(20, 20)
        self.inv_remove_btn.setStyleSheet(f"color: #E06C75; border: none; font-weight: bold; background: transparent;")
        self.inv_remove_btn.setCursor(Qt.PointingHandCursor)
        self.inv_remove_btn.clicked.connect(self.remove_invoice)
        self.inv_remove_btn.setVisible(bool(self.invoice_path))
        
        inv_hlayout.addWidget(self.inv_btn)
        inv_hlayout.addWidget(self.inv_label)
        inv_hlayout.addWidget(self.inv_remove_btn)
        inv_hlayout.addStretch()
        docs_layout.addLayout(inv_hlayout)
        
        # Plan
        plan_hlayout = QHBoxLayout()
        self.plan_btn = QPushButton("Upload Plan")
        self.plan_btn.setCursor(Qt.PointingHandCursor)
        self.plan_btn.clicked.connect(self.select_plan)
        self.plan_label = QLabel(self.plan_path.split("/")[-1] if self.plan_path else "No file selected")
        self.plan_label.setStyleSheet(f"color: {Theme.TEXT_COLOR_SECONDARY}; font-size: 12px;")
        
        self.plan_remove_btn = QPushButton("✕")
        self.plan_remove_btn.setFixedSize(20, 20)
        self.plan_remove_btn.setStyleSheet(f"color: #E06C75; border: none; font-weight: bold; background: transparent;")
        self.plan_remove_btn.setCursor(Qt.PointingHandCursor)
        self.plan_remove_btn.clicked.connect(self.remove_plan)
        self.plan_remove_btn.setVisible(bool(self.plan_path))
        
        plan_hlayout.addWidget(self.plan_btn)
        plan_hlayout.addWidget(self.plan_label)
        plan_hlayout.addWidget(self.plan_remove_btn)
        plan_hlayout.addStretch()
        docs_layout.addLayout(plan_hlayout)
        
        layout.addLayout(docs_layout)
        
        # Description
        layout.addWidget(QLabel("Description"))
        self.desc_input = QTextEdit()
        self.desc_input.setPlaceholderText("Briefly describe the project goals...")
        layout.addWidget(self.desc_input)
        
        # Buttons
        btn_layout = QHBoxLayout()
        btn_layout.addStretch()
        
        self.cancel_btn = QPushButton("Cancel")
        self.cancel_btn.setStyleSheet(f"""
            QPushButton {{
                background-color: transparent;
                color: {Theme.TEXT_COLOR_SECONDARY};
                border: 1px solid {Theme.BORDER_COLOR};
            }}
            QPushButton:hover {{
                background-color: {Theme.BG_COLOR_MAIN};
                color: {Theme.TEXT_COLOR_PRIMARY};
            }}
        """)
        self.cancel_btn.clicked.connect(self.reject)
        self.cancel_btn.setCursor(Qt.PointingHandCursor)
        
        self.save_btn = QPushButton("Save Project")
        self.save_btn.clicked.connect(self.accept)
        self.save_btn.setCursor(Qt.PointingHandCursor)
        
        btn_layout.addWidget(self.cancel_btn)
        btn_layout.addWidget(self.save_btn)
        
        layout.addLayout(btn_layout)
        
        # Pre-fill if editing
        if self.project_data:
            self.title_input.setText(self.project_data.get("title", ""))
            self.location_input.setText(self.project_data.get("location", ""))
            self.start_date_input.setText(self.project_data.get("start_date", ""))
            self.deadline_input.setText(self.project_data.get("deadline", ""))
            self.client_name_input.setText(self.project_data.get("client_name", ""))
            self.client_contact_input.setText(self.project_data.get("client_contact", ""))
            self.budget_input.setText(str(self.project_data.get("budget", "")))
            self.spent_input.setText(str(self.project_data.get("spent", "")))
            self.desc_input.setPlainText(self.project_data.get("description", ""))
            status = self.project_data.get("status", "Active")
            index = self.status_input.findText(status)
            if index >= 0:
                self.status_input.setCurrentIndex(index)
                
    def select_invoice(self):
        file_name, _ = QFileDialog.getOpenFileName(self, "Select Invoice PDF", "", "PDF Files (*.pdf)")
        if file_name:
            self.invoice_path = file_name
            self.inv_label.setText(file_name.split("/")[-1])
            self.inv_remove_btn.setVisible(True)

    def remove_invoice(self):
        self.invoice_path = ""
        self.inv_label.setText("No file selected")
        self.inv_remove_btn.setVisible(False)

    def select_plan(self):
        file_name, _ = QFileDialog.getOpenFileName(self, "Select Plan PDF", "", "PDF Files (*.pdf)")
        if file_name:
            self.plan_path = file_name
            self.plan_label.setText(file_name.split("/")[-1])
            self.plan_remove_btn.setVisible(True)

    def remove_plan(self):
        self.plan_path = ""
        self.plan_label.setText("No file selected")
        self.plan_remove_btn.setVisible(False)
                
    def get_data(self):
        return {
            "title": self.title_input.text().strip(),
            "location": self.location_input.text().strip(),
            "start_date": self.start_date_input.text().strip(),
            "deadline": self.deadline_input.text().strip(),
            "client_name": self.client_name_input.text().strip(),
            "client_contact": self.client_contact_input.text().strip(),
            "budget": self.budget_input.text().strip(),
            "spent": self.spent_input.text().strip(),
            "invoice_path": self.invoice_path,
            "plan_path": self.plan_path,
            "description": self.desc_input.toPlainText().strip(),
            "status": self.status_input.currentText()
        }
