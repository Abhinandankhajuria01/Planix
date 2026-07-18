from PySide6.QtWidgets import QWidget, QVBoxLayout, QLabel, QPushButton, QHBoxLayout, QInputDialog, QDialog, QFrame, QScrollArea, QMessageBox
from ui.components.team_member_form import TeamMemberFormDialog
from PySide6.QtCore import Qt, Signal, QUrl
from PySide6.QtGui import QDesktopServices
from styles.theme import Theme
import db.database as db
from api import call_gemini_project_insights

class ProjectWorkspaceView(QWidget):
    back_requested = Signal()
    edit_requested = Signal(dict)
    delete_requested = Signal(dict)
    open_profile = Signal(str, str)

    def __init__(self, project_data, parent=None):
        super().__init__(parent)
        self.project_data = project_data
        self.init_ui()

    def init_ui(self):
        self.setStyleSheet(f"background-color: {Theme.BG_COLOR_MAIN};")
        layout = QVBoxLayout(self)
        layout.setContentsMargins(40, 40, 40, 40)
        
        # Header
        header_layout = QHBoxLayout()
        
        back_btn = QPushButton("← Back to Projects")
        back_btn.setStyleSheet(Theme.SIDEBAR_BTN_STYLE) # Reuse a clean style
        back_btn.clicked.connect(self.back_requested.emit)
        back_btn.setCursor(Qt.PointingHandCursor)
        header_layout.addWidget(back_btn)
        
        header_layout.addStretch()
        
        # Action Buttons
        edit_btn = QPushButton("Edit")
        edit_btn.setStyleSheet(f"""
            QPushButton {{
                background-color: transparent;
                color: {Theme.TEXT_COLOR_SECONDARY};
                border: 1px solid {Theme.BORDER_COLOR};
                border-radius: 6px;
                padding: 6px 12px;
            }}
            QPushButton:hover {{
                background-color: {Theme.BG_COLOR_CARD_HOVER};
                color: {Theme.TEXT_COLOR_PRIMARY};
            }}
        """)
        edit_btn.setCursor(Qt.PointingHandCursor)
        edit_btn.clicked.connect(lambda: self.edit_requested.emit(self.project_data))
        
        delete_btn = QPushButton("Delete")
        delete_btn.setStyleSheet(f"""
            QPushButton {{
                background-color: transparent;
                color: #E06C75;
                border: 1px solid #E06C75;
                border-radius: 6px;
                padding: 6px 12px;
            }}
            QPushButton:hover {{
                background-color: rgba(224, 108, 117, 0.1);
            }}
        """)
        delete_btn.setCursor(Qt.PointingHandCursor)
        delete_btn.clicked.connect(lambda: self.delete_requested.emit(self.project_data))
        
        ai_btn = QPushButton("✨ AI Builder Insights")
        ai_btn.setStyleSheet(f"""
            QPushButton {{
                background-color: {Theme.ACCENT_COLOR};
                color: #FFFFFF;
                font-weight: bold;
                border: none;
                border-radius: 6px;
                padding: 6px 14px;
            }}
            QPushButton:hover {{
                background-color: {Theme.ACCENT_COLOR_HOVER};
            }}
        """)
        ai_btn.setCursor(Qt.PointingHandCursor)
        ai_btn.clicked.connect(self.show_ai_insights)

        header_layout.addWidget(ai_btn)
        header_layout.addWidget(edit_btn)
        header_layout.addWidget(delete_btn)
        
        layout.addLayout(header_layout)
        layout.addSpacing(20)
        
        title_label = QLabel(self.project_data.get("title", ""))
        title_label.setStyleSheet(f"font-size: 28px; font-weight: bold; color: {Theme.TEXT_COLOR_PRIMARY};")
        layout.addWidget(title_label)
        
        # Meta info
        loc = self.project_data.get("location", "Unspecified")
        status = self.project_data.get("status", "Active")
        start_date = self.project_data.get("start_date", "TBD")
        deadline = self.project_data.get("deadline", "TBD")
        
        meta_label = QLabel(f"📍 {loc}   |   📌 {status}   |   📅 {start_date} to {deadline}")
        meta_label.setStyleSheet(f"font-size: 14px; color: {Theme.ACCENT_COLOR}; font-weight: bold;")
        layout.addWidget(meta_label)
        
        layout.addSpacing(10)
        
        # Client info
        client_name = self.project_data.get("client_name", "N/A")
        client_contact = self.project_data.get("client_contact", "N/A")
        client_label = QLabel(f"👤 Client: {client_name} ({client_contact})")
        client_label.setStyleSheet(f"font-size: 14px; color: {Theme.TEXT_COLOR_SECONDARY};")
        layout.addWidget(client_label)
        
        # Financials
        budget = self.project_data.get("budget", "0")
        spent = self.project_data.get("spent", "0")
        fin_label = QLabel(f"💰 Budget: ${budget}   |   💸 Spent: ${spent}")
        fin_label.setStyleSheet(f"font-size: 14px; color: {Theme.TEXT_COLOR_SECONDARY};")
        layout.addWidget(fin_label)
        
        layout.addSpacing(20)
        
        # Mock content
        desc = self.project_data.get("description", "")
        content_label = QLabel(f"Description:\n{desc}")
        content_label.setStyleSheet(f"font-size: 16px; color: {Theme.TEXT_COLOR_SECONDARY};")
        content_label.setAlignment(Qt.AlignTop | Qt.AlignLeft)
        content_label.setWordWrap(True)
        
        layout.addWidget(content_label)
        layout.addSpacing(20)
        
        # Team Members
        team_header_layout = QHBoxLayout()
        team_header = QLabel("👥 Team Members:")
        team_header.setStyleSheet(f"font-size: 16px; font-weight: bold; color: {Theme.TEXT_COLOR_PRIMARY};")
        team_header_layout.addWidget(team_header)
        
        self.add_member_btn = QPushButton("+ Add")
        self.add_member_btn.setStyleSheet(f"""
            QPushButton {{
                background-color: {Theme.BG_COLOR_SIDEBAR};
                color: {Theme.TEXT_COLOR_PRIMARY};
                border: 1px solid {Theme.BORDER_COLOR};
                border-radius: 4px;
                padding: 4px 8px;
            }}
            QPushButton:hover {{
                background-color: {Theme.BORDER_COLOR};
            }}
        """)
        self.add_member_btn.setCursor(Qt.PointingHandCursor)
        self.add_member_btn.clicked.connect(self.prompt_add_member)
        team_header_layout.addWidget(self.add_member_btn)
        team_header_layout.addStretch()
        
        layout.addLayout(team_header_layout)
        
        self.team_layout = QVBoxLayout()
        layout.addLayout(self.team_layout)
        
        self.refresh_team_list()
        
        layout.addSpacing(20)
        
        # Documents
        inv_path = self.project_data.get("invoice_path", "")
        plan_path = self.project_data.get("plan_path", "")
        
        if inv_path or plan_path:
            docs_header = QLabel("Attached Documents:")
            docs_header.setStyleSheet(f"font-size: 16px; font-weight: bold; color: {Theme.TEXT_COLOR_PRIMARY};")
            layout.addWidget(docs_header)
            
            if inv_path:
                inv_btn = QPushButton(f"📄 Invoice: {inv_path.split('/')[-1]}")
                inv_btn.setStyleSheet(f"""
                    QPushButton {{
                        color: {Theme.ACCENT_COLOR};
                        background: transparent;
                        border: none;
                        font-size: 14px;
                        text-align: left;
                        text-decoration: underline;
                    }}
                    QPushButton:hover {{
                        color: {Theme.TEXT_COLOR_PRIMARY};
                    }}
                """)
                inv_btn.setCursor(Qt.PointingHandCursor)
                inv_btn.clicked.connect(lambda: QDesktopServices.openUrl(QUrl.fromLocalFile(inv_path)))
                layout.addWidget(inv_btn)
                
            if plan_path:
                plan_btn = QPushButton(f"📄 Plan: {plan_path.split('/')[-1]}")
                plan_btn.setStyleSheet(f"""
                    QPushButton {{
                        color: {Theme.ACCENT_COLOR};
                        background: transparent;
                        border: none;
                        font-size: 14px;
                        text-align: left;
                        text-decoration: underline;
                    }}
                    QPushButton:hover {{
                        color: {Theme.TEXT_COLOR_PRIMARY};
                    }}
                """)
                plan_btn.setCursor(Qt.PointingHandCursor)
                plan_btn.clicked.connect(lambda: QDesktopServices.openUrl(QUrl.fromLocalFile(plan_path)))
                layout.addWidget(plan_btn)
                
        layout.addStretch()
            
    def refresh_team_list(self):
        # Clear layout
        while self.team_layout.count():
            child = self.team_layout.takeAt(0)
            if child.widget():
                child.widget().deleteLater()
                
        team_text = self.project_data.get("team", "")
        if team_text:
            for line in team_text.split('\n'):
                if line.strip():
                    parts = line.split('-', 1)
                    name = parts[0].strip()
                    role = parts[1].strip() if len(parts) > 1 else ""
                    
                    member_btn = QPushButton(f"• {name}" + (f" - {role}" if role else ""))
                    member_btn.setStyleSheet(f"""
                        QPushButton {{
                            color: {Theme.ACCENT_COLOR};
                            background: transparent;
                            border: none;
                            font-size: 14px;
                            text-align: left;
                            text-decoration: underline;
                            margin-left: 10px;
                        }}
                        QPushButton:hover {{
                            color: {Theme.TEXT_COLOR_PRIMARY};
                        }}
                    """)
                    member_btn.setCursor(Qt.PointingHandCursor)
                    member_btn.clicked.connect(lambda checked=False, n=name, r=role: self.open_profile.emit(n, r))
                    self.team_layout.addWidget(member_btn)
                    
    def prompt_add_member(self):
        dialog = TeamMemberFormDialog(self)
        if dialog.exec():
            data = dialog.get_data()
            name = data["name"]
            if not name: return
            
            role = data["role"]
            new_entry = f"{name} - {role}" if role else name
            
            current_team = self.project_data.get("team", "")
            if current_team:
                self.project_data["team"] = current_team + f"\n{new_entry}"
            else:
                self.project_data["team"] = new_entry
                
            # Populate DB with custom data
            from ui.profile_view import ProfileView
            
            try:
                total_shifts = int(data["total_shifts"]) if data["total_shifts"] else 120
            except ValueError:
                total_shifts = 120
                
            try:
                per_shift = int(data["per_shift"]) if data["per_shift"] else 200
            except ValueError:
                per_shift = 200
                
            ProfileView.ATTENDANCE_DB[name] = {
                "total_shifts": total_shifts,
                "shifts_done": 0,
                "holidays": 0,
                "per_shift": per_shift,
                "money_paid": 0,
                "contact": data["contact"]
            }
                
            self.refresh_team_list()

    def show_ai_insights(self):
        try:
            user_email = self.project_data.get("user_email", "admin@planix.com")
            all_tasks = db.get_all_tasks(user_email)
            proj_id = str(self.project_data.get("id", ""))
            proj_title = self.project_data.get("title", "")
            proj_tasks = [t for t in all_tasks if str(t.get("project_id")) == proj_id or t.get("project_id") == proj_title]
            total_tasks = len(proj_tasks)
            completed_tasks = sum(1 for t in proj_tasks if t.get("completed"))
            
            members = db.get_project_members(proj_id, user_email)
            total_members = len(members) if members else 0
            
            res = call_gemini_project_insights(self.project_data, total_tasks, completed_tasks, total_members)
            
            dlg = QDialog(self)
            dlg.setWindowTitle("✨ AI Builder Insights & Health Check")
            dlg.resize(650, 500)
            dlg.setStyleSheet(f"background-color: {Theme.BG_COLOR_CARD}; color: {Theme.TEXT_COLOR_PRIMARY};")
            
            layout = QVBoxLayout(dlg)
            
            header_lbl = QLabel(f"<b>Overall Health: {res.get('status_summary')}</b> (Score: {res.get('health_score')}/100)")
            header_lbl.setStyleSheet(f"font-size: 18px; color: {Theme.ACCENT_COLOR}; padding: 10px 0;")
            layout.addWidget(header_lbl)
            
            scroll = QScrollArea()
            scroll.setWidgetResizable(True)
            scroll.setStyleSheet("border: none; background-color: transparent;")
            
            content_w = QWidget()
            c_layout = QVBoxLayout(content_w)
            
            fin = res.get("financial_analysis", {})
            fin_lbl = QLabel(f"<b>💰 Cost & Budget Audit ({fin.get('status')})</b><br>{fin.get('commentary')}<br><i>Projected Final Cost: {fin.get('projected_final_cost', 'N/A')}</i>")
            fin_lbl.setWordWrap(True)
            fin_lbl.setStyleSheet(f"background-color: {Theme.BG_COLOR_MAIN}; padding: 12px; border-radius: 8px; margin-bottom: 10px;")
            c_layout.addWidget(fin_lbl)
            
            sch = res.get("schedule_analysis", {})
            sch_lbl = QLabel(f"<b>⏱ Schedule Audit ({sch.get('status')} — {sch.get('completion_percentage')}% Done)</b><br>{sch.get('commentary')}")
            sch_lbl.setWordWrap(True)
            sch_lbl.setStyleSheet(f"background-color: {Theme.BG_COLOR_MAIN}; padding: 12px; border-radius: 8px; margin-bottom: 10px;")
            c_layout.addWidget(sch_lbl)
            
            tips_title = QLabel("<b>💡 Builder Insider Recommendations:</b>")
            tips_title.setStyleSheet(f"color: {Theme.ACCENT_COLOR}; font-size: 15px; margin-top: 10px;")
            c_layout.addWidget(tips_title)
            
            for tip in res.get("insider_tips", []):
                t_lbl = QLabel(f"<b>[{tip.get('category')}] {tip.get('title')}</b><br>{tip.get('tip')}")
                t_lbl.setWordWrap(True)
                t_lbl.setStyleSheet(f"background-color: {Theme.BG_COLOR_MAIN}; border-left: 4px solid {Theme.ACCENT_COLOR}; padding: 10px; border-radius: 6px; margin-top: 6px;")
                c_layout.addWidget(t_lbl)
                
            actions = res.get("action_items", [])
            if actions:
                act_title = QLabel("<b>⚠️ Immediate Action Items:</b>")
                act_title.setStyleSheet("color: #E06C75; font-size: 14px; margin-top: 10px;")
                c_layout.addWidget(act_title)
                for act in actions:
                    a_lbl = QLabel(f"• {act}")
                    a_lbl.setWordWrap(True)
                    a_lbl.setStyleSheet("color: #E06C75; margin-left: 10px;")
                    c_layout.addWidget(a_lbl)
                    
            scroll.setWidget(content_w)
            layout.addWidget(scroll)
            
            btn_close = QPushButton("Close")
            btn_close.setStyleSheet(Theme.SIDEBAR_BTN_STYLE)
            btn_close.clicked.connect(dlg.accept)
            layout.addWidget(btn_close)
            
            dlg.exec()
        except Exception as e:
            QMessageBox.critical(self, "Error", f"Failed to generate AI Builder Insights:\n{str(e)}")

