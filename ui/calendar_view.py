# pyrefly: ignore [missing-import]
from PySide6.QtWidgets import QWidget, QVBoxLayout, QHBoxLayout, QLabel, QCalendarWidget, QFrame, QTextEdit, QCheckBox, QPushButton
from PySide6.QtCore import Qt, QDate
from PySide6.QtGui import QTextCharFormat, QColor, QFont
from styles.theme import Theme
import db.database as db

class CalendarView(QWidget):
    def __init__(self, parent=None):
        super().__init__(parent)
        self.init_ui()
        
    def init_ui(self):
        self.setStyleSheet(f"background-color: {Theme.BG_COLOR_MAIN};")
        self.layout = QVBoxLayout(self)
        self.layout.setContentsMargins(40, 40, 40, 40)
        
        # Header
        header = QLabel("Calendar")
        header.setStyleSheet(f"font-size: 28px; font-weight: bold; color: {Theme.TEXT_COLOR_PRIMARY};")
        self.layout.addWidget(header)
        self.layout.addSpacing(20)
        
        # Main split layout
        main_layout = QHBoxLayout()
        self.layout.addLayout(main_layout)
        
        # --- Left: Calendar ---
        self.calendar = QCalendarWidget()
        self.calendar.setGridVisible(True)
        self.calendar.setStyleSheet(f"""
            QCalendarWidget QWidget {{
                alternate-background-color: {Theme.BG_COLOR_SIDEBAR};
            }}
            QCalendarWidget QAbstractItemView:enabled {{
                font-size: 14px;
                color: {Theme.TEXT_COLOR_PRIMARY};
                background-color: {Theme.BG_COLOR_SIDEBAR};
                selection-background-color: {Theme.ACCENT_COLOR};
                selection-color: white;
            }}
            QCalendarWidget QToolButton {{
                color: {Theme.TEXT_COLOR_PRIMARY};
                font-size: 14px;
                background-color: transparent;
            }}
            QCalendarWidget QMenu {{
                background-color: {Theme.BG_COLOR_SIDEBAR};
                color: {Theme.TEXT_COLOR_PRIMARY};
            }}
            QCalendarWidget QSpinBox {{
                background-color: {Theme.BG_COLOR_MAIN};
                color: {Theme.TEXT_COLOR_PRIMARY};
            }}
        """)
        self.calendar.clicked.connect(self.on_date_selected)
        main_layout.addWidget(self.calendar, stretch=2)
        
        # --- Right: Details Panel ---
        details_frame = QFrame()
        details_frame.setStyleSheet(f"""
            QFrame {{
                background-color: {Theme.BG_COLOR_SIDEBAR};
                border-radius: 8px;
            }}
        """)
        details_layout = QVBoxLayout(details_frame)
        details_layout.setContentsMargins(20, 20, 20, 20)
        details_layout.setSpacing(15)
        
        self.date_lbl = QLabel()
        self.date_lbl.setStyleSheet(f"font-size: 20px; font-weight: bold; color: {Theme.TEXT_COLOR_PRIMARY};")
        details_layout.addWidget(self.date_lbl)
        
        self.important_cb = QCheckBox("Mark as Important")
        self.important_cb.setStyleSheet(f"color: {Theme.WARNING_COLOR}; font-weight: bold; font-size: 14px;")
        details_layout.addWidget(self.important_cb)
        
        note_lbl = QLabel("Notes:")
        note_lbl.setStyleSheet(f"color: {Theme.TEXT_COLOR_SECONDARY}; font-weight: bold;")
        details_layout.addWidget(note_lbl)
        
        self.note_edit = QTextEdit()
        self.note_edit.setPlaceholderText("Write your notes for this day here...")
        self.note_edit.setStyleSheet(f"""
            QTextEdit {{
                background-color: {Theme.BG_COLOR_MAIN};
                color: {Theme.TEXT_COLOR_PRIMARY};
                border: 1px solid {Theme.BORDER_COLOR};
                border-radius: 6px;
                padding: 10px;
                font-size: 14px;
            }}
        """)
        details_layout.addWidget(self.note_edit)
        
        save_btn = QPushButton("Save Details")
        save_btn.setStyleSheet(f"""
            QPushButton {{
                background-color: {Theme.ACCENT_COLOR};
                color: white;
                font-weight: bold;
                padding: 10px;
                border-radius: 6px;
                border: none;
            }}
            QPushButton:hover {{
                background-color: {Theme.ACCENT_COLOR};
            }}
            QCalendarWidget QWidget#qt_calendar_navigationbar {{
                background-color: {Theme.ACCENT_COLOR};
                border-top-left-radius: 8px;
            }}
        """)
        save_btn.setCursor(Qt.PointingHandCursor)
        save_btn.clicked.connect(self.save_details)
        details_layout.addWidget(save_btn)
        
        main_layout.addWidget(details_frame, stretch=1)
        
        # Initialize with today
        self.calendar.setSelectedDate(QDate.currentDate())
        self.on_date_selected(QDate.currentDate())
        self.highlight_dates()
        
    def on_date_selected(self, qdate):
        date_str = qdate.toString("yyyy-MM-dd")
        self.date_lbl.setText(qdate.toString("dddd, MMMM d, yyyy"))
        
        # Load details
        data = db.get_calendar_event(date_str)
        self.important_cb.setChecked(data.get("important", False))
        self.note_edit.setPlainText(data.get("note", ""))
        
    def save_details(self):
        qdate = self.calendar.selectedDate()
        date_str = qdate.toString("yyyy-MM-dd")
        
        is_important = self.important_cb.isChecked()
        note_text = self.note_edit.toPlainText().strip()
        
        if is_important or note_text:
            db.save_calendar_event(date_str, is_important, note_text)
        else:
            db.delete_calendar_event(date_str)
                
        self.highlight_dates()
        from PySide6.QtWidgets import QMessageBox
        QMessageBox.information(self, "Success", "Calendar details saved!")
        
    def highlight_dates(self):
        # Reset formatting by iterating over existing DB (simplest way without breaking defaults)
        self.calendar.setDateTextFormat(QDate(), QTextCharFormat())
        
        events = db.get_all_calendar_events()
        for date_str, data in events.items():
            qdate = QDate.fromString(date_str, "yyyy-MM-dd")
            fmt = QTextCharFormat()
            
            if data.get("important"):
                fmt.setForeground(QColor(Theme.WARNING_COLOR)) # Gold text
                fmt.setFontWeight(QFont.Bold)
                # You can also set a subtle background if you want
                fmt.setBackground(QColor(229, 192, 123, 30))
            elif data.get("note"):
                fmt.setForeground(QColor(Theme.ACCENT_COLOR)) # Blue text
                fmt.setFontWeight(QFont.Bold)
                
            self.calendar.setDateTextFormat(qdate, fmt)
