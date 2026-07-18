# pyrefly: ignore [missing-import]
from PySide6.QtWidgets import QMainWindow, QStackedWidget
from styles.theme import Theme
from ui.login_view import LoginView
from ui.home_view import HomeView
from ui.signup_view import SignupView
import db.database as db

class MainWindow(QMainWindow):
    def __init__(self):
        super().__init__()
        self.setWindowTitle("Planix")
        self.setMinimumSize(1000, 700)
        
        # Apply global stylesheet
        self.setStyleSheet(Theme.get_global_style())
        
        self.stacked_widget = QStackedWidget()
        self.setCentralWidget(self.stacked_widget)
        
        # Initialize views
        self.login_view = LoginView()
        self.signup_view = SignupView()
        self.home_view = HomeView()
        
        # Add views to stacked widget
        self.stacked_widget.addWidget(self.login_view)
        self.stacked_widget.addWidget(self.signup_view)
        self.stacked_widget.addWidget(self.home_view)
        
        # Connections
        self.login_view.login_successful.connect(self.show_home)
        self.login_view.signup_requested.connect(self.show_signup)
        
        self.signup_view.login_requested.connect(self.show_login)
        self.signup_view.signup_successful.connect(self.show_home)
        
        self.home_view.logout_requested.connect(self.show_login)
        
        # Start at login
        self.show_login()

    def show_home(self):
        self.home_view.tasks_view.refresh_list()
        self.home_view.priority_overlay.refresh()
        self.home_view.calendar_view.highlight_dates()
        self.home_view.populate_projects()
        self.home_view.estimation_view.load_saved_estimations()
        self.stacked_widget.setCurrentWidget(self.home_view)

    def show_signup(self):
        self.signup_view.name_input.clear()
        self.signup_view.email_input.clear()
        self.signup_view.password_input.clear()
        self.stacked_widget.setCurrentWidget(self.signup_view)

    def show_login(self):
        # Clear fields when logging out or returning
        db.logout()
        self.login_view.email_input.clear()
        self.login_view.password_input.clear()
        self.stacked_widget.setCurrentWidget(self.login_view)
