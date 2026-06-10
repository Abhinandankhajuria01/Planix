from PySide6.QtWidgets import QWidget, QVBoxLayout, QHBoxLayout, QLabel, QLineEdit, QPushButton, QDateEdit, QTimeEdit, QCheckBox, QScrollArea, QFrame
from PySide6.QtCore import Qt, QDate, QTime, Signal
from styles.theme import Theme
import uuid
import db.database as db

class TasksView(QWidget):
    tasks_changed = Signal()
    
    def __init__(self, parent=None):
        super().__init__(parent)
        self.init_ui()
        
    def init_ui(self):
        self.setStyleSheet(f"background-color: {Theme.BG_COLOR_MAIN};")
        self.layout = QVBoxLayout(self)
        self.layout.setContentsMargins(40, 40, 40, 40)
        
        # Header
        header = QLabel("Global Tasks")
        header.setStyleSheet(f"font-size: 28px; font-weight: bold; color: {Theme.TEXT_COLOR_PRIMARY};")
        self.layout.addWidget(header)
        self.layout.addSpacing(20)
        
        # Input Form
        form_frame = QFrame()
        form_frame.setStyleSheet(f"""
            QFrame {{
                background-color: {Theme.BG_COLOR_SIDEBAR};
                border-radius: 8px;
                padding: 16px;
            }}
            QLabel {{ color: {Theme.TEXT_COLOR_SECONDARY}; font-weight: bold; }}
            QLineEdit, QDateEdit, QTimeEdit {{
                background-color: {Theme.BG_COLOR_MAIN};
                color: {Theme.TEXT_COLOR_PRIMARY};
                border: 1px solid {Theme.BORDER_COLOR};
                border-radius: 4px;
                padding: 6px;
            }}
        """)
        form_layout = QHBoxLayout(form_frame)
        
        self.desc_input = QLineEdit()
        self.desc_input.setPlaceholderText("What needs to be done?")
        form_layout.addWidget(self.desc_input, stretch=2)
        
        self.date_input = QDateEdit()
        self.date_input.setCalendarPopup(True)
        self.date_input.setDate(QDate.currentDate())
        form_layout.addWidget(self.date_input)
        
        self.time_cb = QCheckBox("Set Time")
        self.time_cb.setStyleSheet(f"color: {Theme.TEXT_COLOR_PRIMARY};")
        self.time_cb.stateChanged.connect(self.toggle_time)
        form_layout.addWidget(self.time_cb)
        
        self.time_input = QTimeEdit()
        self.time_input.setTime(QTime.currentTime())
        self.time_input.setEnabled(False)
        form_layout.addWidget(self.time_input)
        
        self.priority_cb = QCheckBox("High Priority")
        self.priority_cb.setStyleSheet(f"color: #E5C07B; font-weight: bold;")
        form_layout.addWidget(self.priority_cb)
        
        add_btn = QPushButton("Add Task")
        add_btn.setStyleSheet(f"""
            QPushButton {{
                background-color: {Theme.ACCENT_COLOR};
                color: #FFF;
                border: none;
                padding: 8px 16px;
                border-radius: 4px;
                font-weight: bold;
            }}
            QPushButton:hover {{ background-color: #528BFF; }}
        """)
        add_btn.setCursor(Qt.PointingHandCursor)
        add_btn.clicked.connect(self.add_task)
        form_layout.addWidget(add_btn)
        
        self.layout.addWidget(form_frame)
        self.layout.addSpacing(20)
        
        # Task List
        self.scroll = QScrollArea()
        self.scroll.setWidgetResizable(True)
        self.scroll.setStyleSheet("QScrollArea { border: none; background-color: transparent; }")
        
        self.list_container = QWidget()
        self.list_container.setStyleSheet("background-color: transparent;")
        self.list_layout = QVBoxLayout(self.list_container)
        self.list_layout.setAlignment(Qt.AlignTop)
        self.list_layout.setSpacing(10)
        
        self.scroll.setWidget(self.list_container)
        self.layout.addWidget(self.scroll)
        
        self.refresh_list()
        
    def toggle_time(self, state):
        self.time_input.setEnabled(state == Qt.Checked.value)
        
    def add_task(self):
        desc = self.desc_input.text().strip()
        if not desc: return
        
        task = {
            "id": str(uuid.uuid4()),
            "desc": desc,
            "date": self.date_input.date().toString("yyyy-MM-dd"),
            "has_time": self.time_cb.isChecked(),
            "time": self.time_input.time().toString("HH:mm") if self.time_cb.isChecked() else None,
            "completed": False,
            "notified": False,
            "priority": self.priority_cb.isChecked()
        }
        
        db.save_task(task)
        self.desc_input.clear()
        self.priority_cb.setChecked(False)
        self.refresh_list()
        self.tasks_changed.emit()
        
    def delete_task(self, task_id):
        db.delete_task(task_id)
        self.refresh_list()
        self.tasks_changed.emit()
        
    def toggle_completed(self, task_id, state):
        db.update_task_field(task_id, "completed", state)
        self.refresh_list()
        self.tasks_changed.emit()
        
    def toggle_priority(self, task_id):
        # We need to know current state, fetch it from DB
        tasks = db.get_all_tasks()
        for t in tasks:
            if t["id"] == task_id:
                db.update_task_field(task_id, "priority", not t["priority"])
                break
        self.refresh_list()
        self.tasks_changed.emit()
        
    def refresh_list(self):
        # Clear existing
        while self.list_layout.count():
            child = self.list_layout.takeAt(0)
            if child.widget():
                child.widget().deleteLater()
                
        # Sort tasks by date, then by time (uncompleted first ideally, but simple sort for now)
        tasks = db.get_all_tasks()
        sorted_tasks = sorted(tasks, key=lambda x: (x["completed"], x["date"], x["time"] or "23:59"))
        
        for t in sorted_tasks:
            frame = QFrame()
            frame.setStyleSheet(f"""
                QFrame {{
                    background-color: {Theme.BG_COLOR_SIDEBAR};
                    border-radius: 6px;
                    padding: 10px;
                }}
            """)
            item_layout = QHBoxLayout(frame)
            
            prio_btn = QPushButton("★" if t.get("priority", False) else "☆")
            prio_btn.setStyleSheet(f"color: #E5C07B; border: none; background: transparent; font-size: 18px;")
            prio_btn.setCursor(Qt.PointingHandCursor)
            prio_btn.setFixedSize(24, 24)
            prio_btn.clicked.connect(lambda checked=False, tid=t["id"]: self.toggle_priority(tid))
            item_layout.addWidget(prio_btn)
            
            color = Theme.TEXT_COLOR_SECONDARY if t["completed"] else Theme.TEXT_COLOR_PRIMARY
            decoration = "line-through" if t["completed"] else "none"
            
            desc_lbl = QLabel(t["desc"])
            desc_lbl.setStyleSheet(f"color: {color}; font-size: 14px; text-decoration: {decoration};")
            item_layout.addWidget(desc_lbl, stretch=1)
            
            cb = QCheckBox("Done")
            cb.setChecked(t["completed"])
            cb.setStyleSheet(f"color: {Theme.TEXT_COLOR_SECONDARY}; font-weight: bold;")
            cb.clicked.connect(lambda checked=False, tid=t["id"]: self.toggle_completed(tid, cb.isChecked()))
            item_layout.addWidget(cb)
            
            date_str = t["date"]
            if t["has_time"]:
                date_str += f" @ {t['time']}"
                
            date_lbl = QLabel(date_str)
            date_lbl.setStyleSheet(f"color: {Theme.ACCENT_COLOR}; font-size: 12px; font-weight: bold;")
            item_layout.addWidget(date_lbl)
            
            del_btn = QPushButton("✕")
            del_btn.setStyleSheet("color: #E06C75; border: none; background: transparent; font-weight: bold;")
            del_btn.setCursor(Qt.PointingHandCursor)
            del_btn.setFixedSize(24, 24)
            del_btn.clicked.connect(lambda checked=False, tid=t["id"]: self.delete_task(tid))
            item_layout.addWidget(del_btn)
            
            self.list_layout.addWidget(frame)
