import json
import os

class Theme:
    # Colors
    BG_COLOR_MAIN = "#FFFFFF"
    BG_COLOR_SIDEBAR = "#F0F4F8"
    BG_COLOR_CARD = "#F0F4F8"
    BG_COLOR_CARD_HOVER = "#E8EEF4"
    
    TEXT_COLOR_PRIMARY = "#1E272E"
    TEXT_COLOR_SECONDARY = "#7A8B99"
    
    ACCENT_COLOR = "#0D325E"
    ACCENT_COLOR_HOVER = "#13427A"
    
    BORDER_COLOR = "#E0E6ED"
    WARNING_COLOR = "#E74C3C"
    SUCCESS_COLOR = "#2ECC71"

    FONT_FAMILY = "Inter, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Helvetica, Arial, sans-serif"

    @classmethod
    def load_theme(cls):
        # We now use the requested pastel palette as the primary theme globally.
        pass
            
    # Common Stylesheets
    @classmethod
    def get_global_style(cls):
        return f"""
        QWidget {{
            background-color: {cls.BG_COLOR_MAIN};
            color: {cls.TEXT_COLOR_PRIMARY};
            font-family: {cls.FONT_FAMILY};
            font-size: 14px;
        }}
        
        QPushButton {{
            background-color: {cls.ACCENT_COLOR};
            color: #FFFFFF;
            border: none;
            border-radius: 12px;
            padding: 8px 16px;
            font-weight: bold;
        }}
        
        QPushButton:hover {{
            background-color: {cls.ACCENT_COLOR_HOVER};
        }}
        
        QLineEdit {{
            background-color: #FFFFFF;
            color: {cls.TEXT_COLOR_PRIMARY};
            border: 1px solid {cls.BORDER_COLOR};
            border-radius: 12px;
            padding: 10px;
        }}
        
        QLineEdit:focus {{
            border: 2px solid {cls.ACCENT_COLOR};
        }}
    """
    
    @classmethod
    def get_sidebar_btn_style(cls):
        return f"""
        QPushButton {{
            background-color: transparent;
            color: {cls.TEXT_COLOR_SECONDARY};
            text-align: left;
            padding: 10px 15px;
            border-radius: 6px;
            font-weight: normal;
        }}
        QPushButton:hover {{
            background-color: {cls.BG_COLOR_CARD};
            color: {cls.TEXT_COLOR_PRIMARY};
        }}
        QPushButton:checked {{
            background-color: {cls.BG_COLOR_CARD};
            color: {cls.TEXT_COLOR_PRIMARY};
            font-weight: bold;
        }}
    """

    # Common Stylesheets

