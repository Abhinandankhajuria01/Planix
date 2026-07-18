# pyrefly: ignore [missing-import]
import uuid
from PySide6.QtWidgets import QCheckBox
from PySide6.QtWidgets import QWidget, QHBoxLayout, QVBoxLayout, QLabel, QScrollArea, QGridLayout, QStackedWidget, QFrame, QPushButton
# pyrefly: ignore [missing-import]
from PySide6.QtCore import Qt, Signal, QTimer, QDateTime
from styles.theme import Theme
from ui.components.nav_drawer import NavDrawer
from ui.components.project_card import ProjectCard
from ui.project_workspace_view import ProjectWorkspaceView
from ui.profile_view import ProfileView
from ui.user_profile_view import UserProfileView
from ui.settings_view import SettingsView
from ui.estimation_view import AIEstimationView
from ui.components.project_form import ProjectFormDialog
from ui.tasks_view import TasksView
from ui.calendar_view import CalendarView
from ui.components.toast import ToastNotification
import db.database as db

class PriorityOverlayWidget(QFrame):
    clicked = Signal()
    task_completed = Signal(str, bool)
    
    def __init__(self, parent=None):
        super().__init__(parent)
        self.init_ui()
        
    def init_ui(self):
        self.setCursor(Qt.PointingHandCursor)
        self.setStyleSheet(f"""
            QFrame {{
                background-color: {Theme.BG_COLOR_CARD};
                border: 2px solid {Theme.ACCENT_COLOR};
                border-radius: 12px;
            }}
            QFrame:hover {{
                background-color: {Theme.BG_COLOR_CARD_HOVER};
            }}
            QLabel {{ background: transparent; border: none; }}
        """)
        self.setMinimumWidth(320)
        self.setMaximumWidth(1600)
        
        self.layout = QHBoxLayout(self)
        self.layout.setContentsMargins(15, 10, 15, 10)
        self.layout.setSpacing(15)
        
        title = QLabel("⭐ Priority:")
        title.setStyleSheet(f"font-size: 14px; font-weight: bold; color: {Theme.WARNING_COLOR};")
        self.layout.addWidget(title)
        
        self.tasks_container = QWidget()
        self.tasks_container.setStyleSheet("background: transparent; border: none;")
        self.tasks_layout = QHBoxLayout(self.tasks_container)
        self.tasks_layout.setContentsMargins(0, 0, 0, 0)
        self.tasks_layout.setSpacing(20)
        self.layout.addWidget(self.tasks_container)
        
        self.layout.addStretch()
        self.hide() # Hidden by default if empty
        
    def refresh(self):
        while self.tasks_layout.count():
            child = self.tasks_layout.takeAt(0)
            if child.widget():
                child.widget().deleteLater()
                
        tasks = db.get_all_tasks()
        active_priority = [t for t in tasks if t.get("priority") and not t.get("completed")]
        
        if not active_priority:
            self.hide()
            return
            
        self.show()
        for t in active_priority:
            row_widget = QWidget()
            row_widget.setStyleSheet("background: transparent;")
            row_layout = QHBoxLayout(row_widget)
            row_layout.setContentsMargins(0, 0, 0, 0)
            row_layout.setSpacing(8)
            
            cb = QCheckBox()
            # Stop the click event from bubbling up to the widget (which navigates to Tasks)
            cb.installEventFilter(self)
            cb.clicked.connect(lambda checked=False, tid=t["id"]: self.task_completed.emit(tid, True))
            row_layout.addWidget(cb)
            
            lbl = QLabel(t['desc'])
            lbl.setStyleSheet(f"color: {Theme.TEXT_COLOR_SECONDARY}; font-size: 13px;")
            lbl.setWordWrap(False)
            row_layout.addWidget(lbl)
            
            # Add a vertical separator if it's not the last item?
            # Actually, spacing=20 handles separation nicely.
            
            self.tasks_layout.addWidget(row_widget)
            
        self.adjustSize()
        if self.parent():
            # Trigger repositioning with larger padding to prevent scrollbar clipping
            x = self.parent().width() - self.width() - 40
            y = self.parent().height() - self.height() - 40
            self.move(x, max(0, y))

    def mousePressEvent(self, event):
        # Only emit clicked if it's the left button and we didn't click a checkbox
        child = self.childAt(event.position().toPoint())
        if not isinstance(child, QCheckBox):
            self.clicked.emit()
        super().mousePressEvent(event)

class HomeView(QWidget):
    logout_requested = Signal()

    def __init__(self, parent=None):
        super().__init__(parent)
        self.init_ui()
        
    def init_ui(self):
        self.layout = QHBoxLayout(self)
        self.layout.setContentsMargins(0, 0, 0, 0)
        self.layout.setSpacing(0)
        
        # Navigation Drawer
        self.nav_drawer = NavDrawer()
        self.nav_drawer.navigation_requested.connect(self.handle_navigation)
        self.layout.addWidget(self.nav_drawer)
        
        # Main Content Area
        self.content_area = QStackedWidget()
        
        # Projects Page
        self.projects_page = QWidget()
        self.projects_page.setStyleSheet(f"background-color: {Theme.BG_COLOR_MAIN};")
        self.content_layout = QVBoxLayout(self.projects_page)
        self.content_layout.setContentsMargins(40, 40, 40, 40)
        
        # Header for Content Area
        self.header_label = QLabel("All Projects")
        self.header_label.setStyleSheet(f"font-size: 28px; font-weight: bold; color: {Theme.TEXT_COLOR_PRIMARY};")
        self.content_layout.addWidget(self.header_label)
        
        self.content_layout.addSpacing(20)
        
        # Scroll Area for Projects Grid
        self.scroll_area = QScrollArea()
        self.scroll_area.setWidgetResizable(True)
        self.scroll_area.setFrameShape(QScrollArea.NoFrame)
        self.scroll_area.setStyleSheet(f"""
            QScrollArea {{ background-color: transparent; }}
            QScrollBar:vertical {{
                border: none;
                background: transparent;
                width: 8px;
                margin: 0px 0px 0px 0px;
            }}
            QScrollBar::handle:vertical {{
                background: {Theme.BORDER_COLOR};
                min-height: 20px;
                border-radius: 4px;
            }}
            QScrollBar::add-line:vertical, QScrollBar::sub-line:vertical {{
                height: 0px;
            }}
        """)
        
        # Projects Grid Container
        self.grid_container = QWidget()
        self.grid_container.setStyleSheet("background-color: transparent;")
        self.grid_layout = QGridLayout(self.grid_container)
        self.grid_layout.setSpacing(20)
        
        # Populate with data from DB
        self.populate_projects()
        
        self.scroll_area.setWidget(self.grid_container)
        self.content_layout.addWidget(self.scroll_area)
        
        self.content_area.addWidget(self.projects_page)
        self.layout.addWidget(self.content_area)

        self.project_workspace = None
        self.profile_view = ProfileView()
        self.profile_view.back_requested.connect(self.close_profile)
        self.profile_view.delete_requested.connect(self.delete_team_member)
        self.content_area.addWidget(self.profile_view)
        
        self.tasks_view = TasksView()
        self.content_area.addWidget(self.tasks_view)
        
        self.calendar_view = CalendarView()
        self.content_area.addWidget(self.calendar_view)
        
        self.user_profile_view = UserProfileView()
        self.content_area.addWidget(self.user_profile_view)
        
        self.estimation_view = AIEstimationView()
        self.content_area.addWidget(self.estimation_view)
        
        self.settings_view = SettingsView()
        self.content_area.addWidget(self.settings_view)
        
        # Priority Overlay
        self.priority_overlay = PriorityOverlayWidget(self.content_area)
        self.priority_overlay.refresh()
        self.tasks_view.tasks_changed.connect(self.priority_overlay.refresh)
        self.priority_overlay.clicked.connect(lambda: self.nav_drawer.handle_nav_click("Tasks"))
        self.priority_overlay.task_completed.connect(self.tasks_view.toggle_completed)
        
        self.toast = ToastNotification(self)
        
        self.task_timer = QTimer(self)
        self.task_timer.timeout.connect(self.check_task_reminders)
        self.task_timer.start(10000) # Check every 10 seconds

    def check_task_reminders(self):
        now = QDateTime.currentDateTime()
        current_date = now.date().toString("yyyy-MM-dd")
        current_time = now.time().toString("HH:mm")
        
        tasks = db.get_all_tasks()
        for task in tasks:
            if not task["completed"] and not task["notified"] and task["has_time"]:
                if task["date"] == current_date and task["time"] == current_time:
                    db.update_task_field(task["id"], "notified", True)
                    self.toast.show_toast(f"Reminder: {task['desc']}", duration=5000)

    def resizeEvent(self, event):
        super().resizeEvent(event)
        if hasattr(self, 'priority_overlay') and self.priority_overlay.isVisible():
            # Parent is content_area now, so position it relative to content_area bounds
            x = self.content_area.width() - self.priority_overlay.width() - 40
            y = self.content_area.height() - self.priority_overlay.height() - 40
            self.priority_overlay.move(x, max(0, y))

    def populate_projects(self):
        # Clear existing
        for i in reversed(range(self.grid_layout.count())): 
            widget_to_remove = self.grid_layout.itemAt(i).widget()
            self.grid_layout.removeWidget(widget_to_remove)
            widget_to_remove.setParent(None)
            
        projects_data = db.get_all_projects()
        row, col = 0, 0
            
        for data in projects_data:
            card = ProjectCard(data)
            card.setMinimumHeight(160)
            card.clicked.connect(self.open_project_workspace)
            self.grid_layout.addWidget(card, row, col)
            col += 1
            if col >= 3:
                col = 0
                row += 1
                
        # Add a stretch to the bottom so cards don't expand vertically too much if there are few
        self.grid_layout.setRowStretch(row + 1, 1)

    def open_project_workspace(self, title):
        projects_data = db.get_all_projects()
        project_data = next((p for p in projects_data if p["title"] == title), None)
        if not project_data: return
        
        self.project_workspace = ProjectWorkspaceView(project_data)
        self.project_workspace.back_requested.connect(self.close_project_workspace)
        self.project_workspace.edit_requested.connect(self.handle_edit_project)
        self.project_workspace.delete_requested.connect(self.handle_delete_project)
        self.project_workspace.open_profile.connect(self.open_profile)
        
        self.content_area.addWidget(self.project_workspace)
        self.content_area.setCurrentWidget(self.project_workspace)

    def close_project_workspace(self):
        self.content_area.setCurrentWidget(self.projects_page)
        if self.project_workspace:
            self.content_area.removeWidget(self.project_workspace)
            self.project_workspace.deleteLater()
            self.project_workspace = None

    def handle_edit_project(self, project_data_copy):
        original_id = project_data_copy.get("id")
        if not original_id: return
        
        dialog = ProjectFormDialog(self, project_data=project_data_copy)
        if dialog.exec():
            new_data = dialog.get_data()
            new_data["id"] = original_id
            db.save_project(new_data)
            self.populate_projects()
            self.content_area.setCurrentWidget(self.projects_page)
            
    def handle_delete_project(self, project_data_copy):
        original_id = project_data_copy.get("id")
        if original_id:
            db.delete_project(original_id)
        self.populate_projects()
        self.close_project_workspace()

    def open_profile(self, name, role):
        self.profile_view.load_profile(name, role)
        self.content_area.setCurrentWidget(self.profile_view)
        
    def delete_team_member(self, name):
        if not self.project_workspace:
            return
            
        current_team = self.project_workspace.project_data.get("team", "")
        if current_team:
            lines = current_team.split('\n')
            new_lines = []
            for line in lines:
                if line.strip():
                    parts = line.split('-', 1)
                    if parts[0].strip() != name:
                        new_lines.append(line)
                        
            self.project_workspace.project_data["team"] = '\n'.join(new_lines)
            self.project_workspace.refresh_team_list()
            
        self.close_profile()
        
    def close_profile(self):
        if self.project_workspace:
            self.content_area.setCurrentWidget(self.project_workspace)
        else:
            self.content_area.setCurrentWidget(self.projects_page)
        
    def show_new_project_form(self):
        dialog = ProjectFormDialog(self)
        if dialog.exec():
            new_data = dialog.get_data()
            new_data["id"] = str(uuid.uuid4())
            db.save_project(new_data)
            self.populate_projects()

    def handle_navigation(self, item_name):
        if item_name == "Logout":
            self.logout_requested.emit()
        elif item_name == "All Projects":
            self.content_area.setCurrentWidget(self.projects_page)
            self.populate_projects()
        elif item_name == "New Project":
            self.show_new_project_form()
            self.nav_drawer.handle_nav_click("All Projects")
        elif item_name == "Tasks":
            self.content_area.setCurrentWidget(self.tasks_view)
        elif item_name == "AI Estimation":
            self.estimation_view.show_list_mode()
            self.content_area.setCurrentWidget(self.estimation_view)
        elif item_name == "Calendar":
            self.content_area.setCurrentWidget(self.calendar_view)
        elif item_name == "Profile":
            self.content_area.setCurrentWidget(self.user_profile_view)
        elif item_name == "Settings":
            self.content_area.setCurrentWidget(self.settings_view)
        else:
            from PySide6.QtWidgets import QMessageBox
            QMessageBox.information(self, "Under Construction", f"The '{item_name}' section is not yet implemented.")
            self.nav_drawer.handle_nav_click("All Projects")
