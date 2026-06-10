import sys
# pyrefly: ignore [missing-import]
from PySide6.QtWidgets import QApplication
from ui.main_window import MainWindow
from styles.theme import Theme

def main():
    Theme.load_theme()
    app = QApplication(sys.argv)
    
    # Apply a global stylesheet base
    app.setStyle("Fusion")
    
    window = MainWindow()
    window.show()
    
    sys.exit(app.exec())

if __name__ == "__main__":
    main()
