from PySide6.QtWidgets import QLabel, QGraphicsOpacityEffect
from PySide6.QtCore import Qt, QPropertyAnimation, QEasingCurve, QTimer, QPoint

class ToastNotification(QLabel):
    def __init__(self, parent=None):
        super().__init__(parent)
        self.init_ui()
        
    def init_ui(self):
        self.setStyleSheet("""
            background-color: rgba(224, 108, 117, 0.9);
            color: white;
            font-weight: bold;
            font-size: 13px;
            border-radius: 8px;
            padding: 10px 20px;
        """)
        self.setAlignment(Qt.AlignCenter)
        self.setWordWrap(True)
        self.setMaximumWidth(400)
        self.hide()
        
        self.opacity_effect = QGraphicsOpacityEffect(self)
        self.setGraphicsEffect(self.opacity_effect)
        
        self.slide_anim = QPropertyAnimation(self, b"pos")
        self.slide_anim.setDuration(400)
        self.slide_anim.setEasingCurve(QEasingCurve.OutBack)
        
        self.fade_anim = QPropertyAnimation(self.opacity_effect, b"opacity")
        self.fade_anim.setDuration(400)
        self.fade_anim.setStartValue(1.0)
        self.fade_anim.setEndValue(0.0)
        self.fade_anim.finished.connect(self.hide)
        
        self.timer = QTimer(self)
        self.timer.setSingleShot(True)
        self.timer.timeout.connect(self.fade_anim.start)

    def show_toast(self, message, target_widget=None, duration=3000):
        self.setText(message)
        self.adjustSize()
        
        if not self.parent():
            return
            
        parent_rect = self.parent().rect()
        
        if target_widget:
            # Center relative to target widget
            target_geo = target_widget.geometry()
            x = target_geo.x() + (target_geo.width() - self.width()) // 2
            
            # Start below the screen or parent
            start_y = parent_rect.height()
            
            # End just below the target widget
            end_y = target_geo.bottom() + 20
        else:
            # Default centering
            x = (parent_rect.width() - self.width()) // 2
            start_y = parent_rect.height()
            end_y = parent_rect.height() - self.height() - 20
        
        self.opacity_effect.setOpacity(1.0)
        self.move(x, start_y)
        self.show()
        self.raise_()
        
        self.slide_anim.setStartValue(QPoint(x, start_y))
        self.slide_anim.setEndValue(QPoint(x, end_y))
        self.slide_anim.start()
        
        self.timer.start(duration)
