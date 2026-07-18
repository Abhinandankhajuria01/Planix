from PySide6.QtWidgets import QWidget, QVBoxLayout, QPushButton, QLabel, QSpacerItem, QSizePolicy
from PySide6.QtCore import Qt, QSize, QPropertyAnimation, QEasingCurve, Signal
from styles.theme import Theme

class NavDrawer(QWidget):
    # Signal emitted when a navigation item is clicked
    navigation_requested = Signal(str)

    def __init__(self, parent=None):
        super().__init__(parent)
        self.expanded_width = 240
        self.collapsed_width = 60
        self.is_expanded = True
        
        self.init_ui()
        
    def init_ui(self):
        self.setFixedWidth(self.expanded_width)
        self.setStyleSheet(f"""
            NavDrawer {{
                background-color: {Theme.BG_COLOR_SIDEBAR};
                border-right: 1px solid {Theme.BORDER_COLOR};
            }}
        """)
        
        self.layout = QVBoxLayout(self)
        self.layout.setContentsMargins(10, 20, 10, 20)
        self.layout.setSpacing(5)
        
        # Header / App Name or Logo
        self.header = QLabel("✦ Planix")
        self.header.setStyleSheet(f"font-weight: bold; font-size: 18px; color: {Theme.TEXT_COLOR_PRIMARY}; padding: 10px;")
        self.layout.addWidget(self.header)
        
        self.layout.addSpacing(20)
        
        # Navigation Buttons
        self.buttons = {}
        nav_items = [
            ("All Projects", "📁"),
            ("New Project", "➕"),
            ("AI Estimation", "📐"),
            ("Tasks", "✓"),
            ("Calendar", "📅"),
            ("Notifications", "🔔")
        ]
        
        for name, icon in nav_items:
            btn = self.create_nav_button(name, icon)
            self.layout.addWidget(btn)
            self.buttons[name] = btn
            
        self.layout.addSpacerItem(QSpacerItem(20, 40, QSizePolicy.Minimum, QSizePolicy.Expanding))
        
        # Bottom Actions
        bottom_items = [
            ("Settings", "⚙️"),
            ("Profile", "👤"),
            ("Logout", "🚪")
        ]
        
        for name, icon in bottom_items:
            btn = self.create_nav_button(name, icon)
            self.layout.addWidget(btn)
            self.buttons[name] = btn
            
        # Select first item by default
        self.buttons["All Projects"].setChecked(True)

    def create_nav_button(self, name, icon):
        # We will put the icon text inside the button text for simplicity
        text = f"{icon}   {name}"
        btn = QPushButton(text)
        btn.setCheckable(True)
        btn.setStyleSheet(Theme.get_sidebar_btn_style())
        
        btn.clicked.connect(lambda checked=False, n=name: self.handle_nav_click(n))
        return btn

    def handle_nav_click(self, name):
        # Uncheck others
        for btn_name, btn in self.buttons.items():
            if btn_name != name:
                btn.setChecked(False)
        self.buttons[name].setChecked(True)
        self.navigation_requested.emit(name)

    def toggle_drawer(self):
        # Optional: Add animation for expanding/collapsing if we want a toggle button
        self.animation = QPropertyAnimation(self, b"minimumWidth")
        self.animation.setDuration(250)
        self.animation.setEasingCurve(QEasingCurve.InOutQuad)
        
        if self.is_expanded:
            self.animation.setStartValue(self.expanded_width)
            self.animation.setEndValue(self.collapsed_width)
            # hide text on buttons
        else:
            self.animation.setStartValue(self.collapsed_width)
            self.animation.setEndValue(self.expanded_width)
            # show text on buttons
            
        self.animation.start()
        self.is_expanded = not self.is_expanded
