from PySide6.QtWidgets import QWidget, QVBoxLayout, QHBoxLayout, QLabel, QPushButton, QFrame, QGridLayout
from PySide6.QtCore import Qt, Signal
import random
from styles.theme import Theme

class ProfileView(QWidget):
    back_requested = Signal()
    delete_requested = Signal(str)
    
    # Mock Database for attendance
    ATTENDANCE_DB = {}
    
    def __init__(self, parent=None):
        super().__init__(parent)
        self.init_ui()
        
    def init_ui(self):
        self.layout = QVBoxLayout(self)
        self.layout.setContentsMargins(40, 40, 40, 40)
        self.layout.setSpacing(20)
        
        # Header with back button
        header_layout = QHBoxLayout()
        self.back_btn = QPushButton("← Back")
        self.back_btn.setStyleSheet(f"""
            QPushButton {{
                background-color: {Theme.BG_COLOR_SIDEBAR};
                color: {Theme.TEXT_COLOR_PRIMARY};
                border: 1px solid {Theme.BORDER_COLOR};
                border-radius: 6px;
                padding: 8px 16px;
                font-weight: bold;
            }}
            QPushButton:hover {{
                background-color: {Theme.BORDER_COLOR};
            }}
        """)
        self.back_btn.setCursor(Qt.PointingHandCursor)
        self.back_btn.clicked.connect(self.back_requested.emit)
        
        self.delete_btn = QPushButton("Delete Member")
        self.delete_btn.setStyleSheet(f"""
            QPushButton {{
                background-color: transparent;
                color: #E06C75;
                border: 1px solid #E06C75;
                border-radius: 6px;
                padding: 8px 16px;
                font-weight: bold;
            }}
            QPushButton:hover {{
                background-color: rgba(224, 108, 117, 0.1);
            }}
        """)
        self.delete_btn.setCursor(Qt.PointingHandCursor)
        self.delete_btn.clicked.connect(self.request_delete)
        
        header_layout.addWidget(self.back_btn)
        header_layout.addStretch()
        header_layout.addWidget(self.delete_btn)
        self.layout.addLayout(header_layout)
        
        # Profile Card
        card = QFrame()
        card.setStyleSheet(f"""
            QFrame {{
                background-color: {Theme.BG_COLOR_SIDEBAR};
                border-radius: 12px;
                border: 1px solid {Theme.BORDER_COLOR};
            }}
        """)
        card_layout = QVBoxLayout(card)
        card_layout.setContentsMargins(40, 40, 40, 40)
        card_layout.setSpacing(15)
        
        # Avatar (Mock)
        avatar = QLabel("👤")
        avatar.setStyleSheet("font-size: 64px; border: none; background: transparent;")
        avatar.setAlignment(Qt.AlignCenter)
        card_layout.addWidget(avatar)
        
        # Name
        self.name_label = QLabel("Name")
        self.name_label.setStyleSheet(f"font-size: 28px; font-weight: bold; color: {Theme.TEXT_COLOR_PRIMARY}; border: none; background: transparent;")
        self.name_label.setAlignment(Qt.AlignCenter)
        card_layout.addWidget(self.name_label)
        
        # Role
        self.role_label = QLabel("Role")
        self.role_label.setStyleSheet(f"font-size: 16px; color: {Theme.ACCENT_COLOR}; border: none; background: transparent;")
        self.role_label.setAlignment(Qt.AlignCenter)
        card_layout.addWidget(self.role_label)
        
        # Contact
        self.contact_label = QLabel("Contact: email@example.com")
        self.contact_label.setStyleSheet(f"font-size: 14px; color: {Theme.TEXT_COLOR_SECONDARY}; border: none; background: transparent;")
        self.contact_label.setAlignment(Qt.AlignCenter)
        card_layout.addWidget(self.contact_label)
        
        card_layout.addSpacing(30)
        
        # Init Stats Grid
        self.init_stats_grid(card_layout)
        
        # Init Attendance Controls
        self.init_attendance_controls(card_layout)
        
        self.layout.addWidget(card)
        self.layout.addStretch()
        
    def init_stats_grid(self, card_layout):
        self.stats_grid = QGridLayout()
        self.stats_grid.setSpacing(15)
        
        def create_stat_box(title):
            box = QFrame()
            box.setStyleSheet(f"""
                QFrame {{
                    background-color: {Theme.BG_COLOR_MAIN};
                    border: 1px solid {Theme.BORDER_COLOR};
                    border-radius: 8px;
                }}
            """)
            box_layout = QVBoxLayout(box)
            title_label = QLabel(title)
            title_label.setStyleSheet(f"color: {Theme.TEXT_COLOR_SECONDARY}; font-size: 12px; border: none; background: transparent;")
            title_label.setAlignment(Qt.AlignCenter)
            val_label = QLabel("-")
            val_label.setStyleSheet(f"color: {Theme.TEXT_COLOR_PRIMARY}; font-size: 18px; font-weight: bold; border: none; background: transparent;")
            val_label.setAlignment(Qt.AlignCenter)
            box_layout.addWidget(title_label)
            box_layout.addWidget(val_label)
            return box, val_label

        box_total, self.val_total_shifts = create_stat_box("Total Shifts")
        box_done, self.val_shifts_done = create_stat_box("Shifts Done")
        box_pending, self.val_pending_shifts = create_stat_box("Pending Shifts")
        box_holidays, self.val_holidays = create_stat_box("Holidays")
        
        box_per_shift, self.val_per_shift = create_stat_box("Per Shift Rate")
        box_paid, self.val_money_paid = create_stat_box("Money Paid")
        box_money_pending, self.val_money_pending = create_stat_box("Money Pending")
        
        # Row 1: Shifts
        self.stats_grid.addWidget(box_total, 0, 0)
        self.stats_grid.addWidget(box_done, 0, 1)
        self.stats_grid.addWidget(box_pending, 0, 2)
        self.stats_grid.addWidget(box_holidays, 0, 3)
        
        # Row 2: Financials
        self.stats_grid.addWidget(box_per_shift, 1, 0)
        self.stats_grid.addWidget(box_paid, 1, 1, 1, 2)
        self.stats_grid.addWidget(box_money_pending, 1, 3)
        
        card_layout.addLayout(self.stats_grid)
        
    def init_attendance_controls(self, card_layout):
        controls_layout = QHBoxLayout()
        controls_layout.setSpacing(10)
        
        def create_action_btn(text, color, callback):
            btn = QPushButton(text)
            btn.setStyleSheet(f"""
                QPushButton {{
                    background-color: transparent;
                    color: {color};
                    border: 1px solid {color};
                    border-radius: 6px;
                    padding: 8px;
                    font-weight: bold;
                }}
                QPushButton:hover {{
                    background-color: {Theme.BG_COLOR_MAIN};
                }}
            """)
            btn.setCursor(Qt.PointingHandCursor)
            btn.clicked.connect(callback)
            return btn
            
        self.btn_add_shift = create_action_btn("+1 Shift Done", Theme.ACCENT_COLOR, self.mark_shift)
        self.btn_add_holiday = create_action_btn("+1 Holiday", "#E06C75", self.mark_holiday)
        self.btn_pay = create_action_btn("Pay 1 Shift", "#98C379", self.pay_shift)
        self.btn_reset = create_action_btn("Reset", Theme.TEXT_COLOR_SECONDARY, self.reset_attendance)
        
        controls_layout.addWidget(self.btn_add_shift)
        controls_layout.addWidget(self.btn_add_holiday)
        controls_layout.addWidget(self.btn_pay)
        controls_layout.addStretch()
        controls_layout.addWidget(self.btn_reset)
        
        card_layout.addSpacing(10)
        card_layout.addLayout(controls_layout)
        
    def get_or_create_record(self, name):
        if name not in self.ATTENDANCE_DB:
            self.ATTENDANCE_DB[name] = {
                "total_shifts": 120,
                "shifts_done": 0,
                "holidays": 0,
                "per_shift": 200,
                "money_paid": 0
            }
        return self.ATTENDANCE_DB[name]
        
    def refresh_stats(self):
        record = self.get_or_create_record(self.current_name)
        
        total = record["total_shifts"]
        done = record["shifts_done"]
        pending = max(0, total - done)
        holidays = record["holidays"]
        rate = record["per_shift"]
        paid = record["money_paid"]
        
        total_earned = done * rate
        pending_money = max(0, total_earned - paid)
        
        self.val_total_shifts.setText(str(total))
        self.val_shifts_done.setText(str(done))
        self.val_pending_shifts.setText(str(pending))
        self.val_holidays.setText(str(holidays))
        
        self.val_per_shift.setText(f"${rate}")
        self.val_money_paid.setText(f"${paid:,}")
        self.val_money_pending.setText(f"${pending_money:,}")
        
    def mark_shift(self):
        record = self.get_or_create_record(self.current_name)
        record["shifts_done"] += 1
        self.refresh_stats()
        
    def mark_holiday(self):
        record = self.get_or_create_record(self.current_name)
        record["holidays"] += 1
        self.refresh_stats()
        
    def pay_shift(self):
        record = self.get_or_create_record(self.current_name)
        record["money_paid"] += record["per_shift"]
        self.refresh_stats()
        
    def reset_attendance(self):
        record = self.get_or_create_record(self.current_name)
        record["shifts_done"] = 0
        record["holidays"] = 0
        record["money_paid"] = 0
        self.refresh_stats()
        
    def request_delete(self):
        if self.current_name in self.ATTENDANCE_DB:
            del self.ATTENDANCE_DB[self.current_name]
        self.delete_requested.emit(self.current_name)
        
    def load_profile(self, name, role):
        self.current_name = name.strip()
        self.name_label.setText(self.current_name)
        self.role_label.setText(role.strip() if role else "Team Member")
        
        record = self.get_or_create_record(self.current_name)
        
        contact = record.get("contact")
        if contact:
            self.contact_label.setText(f"Contact: {contact}")
        else:
            email = f"{self.current_name.split(' ')[0].lower()}@example.com" if self.current_name else "unknown@example.com"
            self.contact_label.setText(f"Contact: {email}  |  Phone: +1 234 567 8900")
        
        self.refresh_stats()
