# pyrefly: ignore [missing-import]
from PySide6.QtWidgets import QFrame, QVBoxLayout, QHBoxLayout, QLabel
# pyrefly: ignore [missing-import]
from PySide6.QtCore import Qt, QEvent, Signal
from styles.theme import Theme

class ProjectCard(QFrame):
    clicked = Signal(str)

    def __init__(self, data, parent=None):
        super().__init__(parent)
        self.data = data
        self.title_text = data.get("title", "Untitled")
        self.init_ui()
        
    def init_ui(self):
        title = self.title_text
        description = self.data.get("description", "")
        status = self.data.get("status", "Active")
        location = self.data.get("location", "Unspecified")
        start_date = self.data.get("start_date", "TBD")
        deadline = self.data.get("deadline", "TBD")
        self.setFrameShape(QFrame.StyledPanel)
        
        self.setStyleSheet(f"""
            ProjectCard {{
                background-color: {Theme.BG_COLOR_CARD};
                border: 1px solid {Theme.BORDER_COLOR};
                border-radius: 8px;
            }}
            ProjectCard:hover {{
                background-color: {Theme.BG_COLOR_CARD_HOVER};
                border: 1px solid {Theme.ACCENT_COLOR};
            }}
        """)
        
        layout = QVBoxLayout(self)
        layout.setContentsMargins(16, 16, 16, 16)
        layout.setSpacing(8)
        
        # Title
        title_label = QLabel(title)
        title_label.setStyleSheet(f"font-weight: bold; font-size: 16px; color: {Theme.TEXT_COLOR_PRIMARY}; border: none; background: transparent;")
        
        # Status Badge (Simple text for now)
        status_label = QLabel(status)
        status_label.setStyleSheet(f"""
            color: {Theme.ACCENT_COLOR}; 
            font-size: 12px; 
            font-weight: bold; 
            border: 1px solid {Theme.ACCENT_COLOR};
            border-radius: 4px;
            padding: 2px 6px;
            background: transparent;
        """)
        status_label.setAlignment(Qt.AlignLeft)
        
        # Location
        loc_label = QLabel(f"📍 {location}")
        loc_label.setStyleSheet(f"color: {Theme.TEXT_COLOR_SECONDARY}; font-size: 12px; border: none; background: transparent;")
        
        # Dates
        dates_label = QLabel(f"📅 {start_date} - {deadline}")
        dates_label.setStyleSheet(f"color: {Theme.TEXT_COLOR_SECONDARY}; font-size: 11px; border: none; background: transparent;")
        
        # Description
        desc_label = QLabel(description)
        desc_label.setStyleSheet(f"color: {Theme.TEXT_COLOR_SECONDARY}; font-size: 13px; border: none; background: transparent;")
        desc_label.setWordWrap(True)
        
        layout.addWidget(title_label)
        
        meta_layout = QHBoxLayout()
        meta_layout.setContentsMargins(0, 0, 0, 0)
        meta_layout.addWidget(status_label)
        meta_layout.addSpacing(10)
        meta_layout.addWidget(loc_label)
        meta_layout.addStretch()
        
        layout.addLayout(meta_layout)
        layout.addWidget(dates_label)
        layout.addSpacing(4)
        layout.addWidget(desc_label)
        layout.addStretch()
        
        self.setCursor(Qt.PointingHandCursor)

    def enterEvent(self, event):
        # Trigger re-evaluation of stylesheet for hover effect if needed, 
        # though QSS :hover pseudo-class usually handles it.
        super().enterEvent(event)

    def leaveEvent(self, event):
        super().leaveEvent(event)

    def mousePressEvent(self, event):
        if event.button() == Qt.LeftButton:
            self.clicked.emit(self.title_text)
        super().mousePressEvent(event)
