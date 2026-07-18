import json
import uuid
import datetime
from PySide6.QtWidgets import (
    QWidget, QVBoxLayout, QHBoxLayout, QLabel, QPushButton, QFrame,
    QScrollArea, QLineEdit, QComboBox, QTextEdit, QStackedWidget,
    QFormLayout, QGridLayout, QMessageBox, QGroupBox, QTableWidget,
    QTableWidgetItem, QHeaderView
)
from PySide6.QtCore import Qt, QSize
from styles.theme import Theme
import db.database as db
from api import call_gemini_estimation, EstimationGenerateRequest

class AIEstimationView(QWidget):
    def __init__(self, parent=None):
        super().__init__(parent)
        self.current_user = db.CURRENT_USER_EMAIL or "admin@planix.com"
        self.current_estimation = None
        self.is_saved_view = False
        self.init_ui()
        
    def init_ui(self):
        self.setStyleSheet(f"background-color: {Theme.BG_COLOR_MAIN};")
        self.main_layout = QVBoxLayout(self)
        self.main_layout.setContentsMargins(30, 30, 30, 30)
        self.main_layout.setSpacing(20)
        
        # Header bar
        header_row = QHBoxLayout()
        self.title_label = QLabel("✦ AI Project Estimations")
        self.title_label.setStyleSheet(f"font-size: 24px; font-weight: bold; color: {Theme.TEXT_COLOR_PRIMARY};")
        header_row.addWidget(self.title_label)
        
        header_row.addStretch()
        
        self.btn_list = QPushButton("📁 Saved Estimates")
        self.btn_list.setStyleSheet(self.get_secondary_btn_style())
        self.btn_list.clicked.connect(self.show_list_mode)
        header_row.addWidget(self.btn_list)
        
        self.btn_new = QPushButton("+ New Estimation")
        self.btn_new.setStyleSheet(self.get_primary_btn_style())
        self.btn_new.clicked.connect(self.show_form_mode)
        header_row.addWidget(self.btn_new)
        
        self.main_layout.addLayout(header_row)
        
        # Stacked widget for pages (List, Form, Result)
        self.stack = QStackedWidget()
        self.main_layout.addWidget(self.stack)
        
        # Page 0: List
        self.page_list = self.create_list_page()
        self.stack.addWidget(self.page_list)
        
        # Page 1: Form
        self.page_form = self.create_form_page()
        self.stack.addWidget(self.page_form)
        
        # Page 2: Result
        self.page_result = self.create_result_page()
        self.stack.addWidget(self.page_result)
        
        self.show_list_mode()

    def get_primary_btn_style(self):
        return f"""
            QPushButton {{
                background-color: {Theme.ACCENT_COLOR};
                color: #ffffff;
                font-weight: bold;
                border-radius: 6px;
                padding: 10px 18px;
                font-size: 14px;
            }}
            QPushButton:hover {{
                background-color: #3b82f6;
            }}
        """

    def get_secondary_btn_style(self):
        return f"""
            QPushButton {{
                background-color: {Theme.BG_COLOR_CARD};
                color: {Theme.TEXT_COLOR_PRIMARY};
                border: 1px solid {Theme.BORDER_COLOR};
                border-radius: 6px;
                padding: 10px 18px;
                font-size: 14px;
            }}
            QPushButton:hover {{
                background-color: {Theme.BG_COLOR_SIDEBAR};
            }}
        """

    def show_list_mode(self):
        self.load_saved_estimations()
        self.stack.setCurrentIndex(0)
        self.btn_list.setVisible(False)
        self.btn_new.setVisible(True)

    def show_form_mode(self):
        self.stack.setCurrentIndex(1)
        self.btn_list.setVisible(True)
        self.btn_new.setVisible(False)

    def show_result_mode(self, estimation_dict, is_saved=False):
        self.current_estimation = estimation_dict
        self.is_saved_view = is_saved
        self.populate_result_view()
        self.stack.setCurrentIndex(2)
        self.btn_list.setVisible(True)
        self.btn_new.setVisible(True)

    # List view page
    def create_list_page(self):
        widget = QWidget()
        layout = QVBoxLayout(widget)
        layout.setContentsMargins(0, 0, 0, 0)
        
        self.list_scroll = QScrollArea()
        self.list_scroll.setWidgetResizable(True)
        self.list_scroll.setFrameShape(QFrame.NoFrame)
        self.list_scroll.setStyleSheet("background: transparent;")
        
        self.list_container = QWidget()
        self.list_layout = QVBoxLayout(self.list_container)
        self.list_layout.setAlignment(Qt.AlignTop)
        self.list_layout.setSpacing(15)
        
        self.list_scroll.setWidget(self.list_container)
        layout.addWidget(self.list_scroll)
        return widget

    def load_saved_estimations(self):
        # Clear layout
        while self.list_layout.count():
            item = self.list_layout.takeAt(0)
            if item.widget():
                item.widget().deleteLater()
                
        user_email = db.CURRENT_USER_EMAIL or "admin@planix.com"
        rows = db.get_all_estimations(user_email)
        
        if not rows:
            empty_lbl = QLabel("No AI estimations saved yet.\nClick '+ New Estimation' above to generate an instant construction budget.")
            empty_lbl.setAlignment(Qt.AlignCenter)
            empty_lbl.setStyleSheet(f"color: {Theme.TEXT_COLOR_SECONDARY}; font-size: 16px; padding: 60px;")
            self.list_layout.addWidget(empty_lbl)
            return
            
        for est in rows:
            card = QFrame()
            card.setStyleSheet(f"""
                QFrame {{
                    background-color: {Theme.BG_COLOR_CARD};
                    border: 1px solid {Theme.BORDER_COLOR};
                    border-radius: 10px;
                    padding: 15px;
                }}
                QFrame:hover {{
                    border-color: {Theme.ACCENT_COLOR};
                }}
            """)
            card_layout = QHBoxLayout(card)
            
            info_layout = QVBoxLayout()
            type_lbl = QLabel(f"<b>{est.get('project_type', 'Project')}</b> — {est.get('location', 'Unknown')}")
            type_lbl.setStyleSheet(f"font-size: 16px; color: {Theme.TEXT_COLOR_PRIMARY};")
            
            # Extract cost
            cost_str = "Cost Range: N/A"
            try:
                est_json = json.loads(est.get("estimation_json", "{}")) if isinstance(est.get("estimation_json"), str) else est.get("estimation_json", {})
                cr = est_json.get("estimated_cost_range", {})
                min_c = cr.get("min", 0)
                max_c = cr.get("max", 0)
                curr = cr.get("currency", "INR")
                sym = "₹" if curr == "INR" else "$"
                if min_c and max_c:
                    cost_str = f"Estimated Cost: <b>{sym}{min_c:,} - {sym}{max_c:,}</b>"
                elif min_c:
                    cost_str = f"Estimated Cost: <b>{sym}{min_c:,}</b>"
            except Exception:
                pass
                
            cost_lbl = QLabel(cost_str)
            cost_lbl.setStyleSheet(f"font-size: 18px; color: {Theme.ACCENT_COLOR}; margin-top: 5px;")
            
            details_lbl = QLabel(f"Plot: {est.get('plot_size')} sq.ft | Built-up: {est.get('built_up_area')} sq.ft | Floors: {est.get('number_of_floors')}")
            details_lbl.setStyleSheet(f"color: {Theme.TEXT_COLOR_SECONDARY}; font-size: 13px; margin-top: 5px;")
            
            info_layout.addWidget(type_lbl)
            info_layout.addWidget(cost_lbl)
            info_layout.addWidget(details_lbl)
            
            card_layout.addLayout(info_layout)
            card_layout.addStretch()
            
            # Actions
            btn_view = QPushButton("View Details")
            btn_view.setStyleSheet(self.get_secondary_btn_style())
            btn_view.clicked.connect(lambda ch=False, item=est: self.show_result_mode(item, is_saved=True))
            card_layout.addWidget(btn_view)
            
            btn_del = QPushButton("🗑️")
            btn_del.setStyleSheet(f"background: transparent; color: {Theme.TEXT_COLOR_SECONDARY}; font-size: 16px; border: none; padding: 8px;")
            btn_del.clicked.connect(lambda ch=False, est_id=est["id"]: self.delete_estimation_confirm(est_id))
            card_layout.addWidget(btn_del)
            
            self.list_layout.addWidget(card)

    def delete_estimation_confirm(self, est_id):
        res = QMessageBox.question(self, "Confirm Delete", "Are you sure you want to delete this AI estimate?", QMessageBox.Yes | QMessageBox.No)
        if res == QMessageBox.Yes:
            user_email = db.CURRENT_USER_EMAIL or "admin@planix.com"
            db.delete_estimation(est_id, user_email)
            self.load_saved_estimations()

    # Form creation page
    def create_form_page(self):
        widget = QWidget()
        layout = QVBoxLayout(widget)
        layout.setContentsMargins(0, 0, 0, 0)
        
        card = QFrame()
        card.setStyleSheet(f"background-color: {Theme.BG_COLOR_CARD}; border: 1px solid {Theme.BORDER_COLOR}; border-radius: 12px; padding: 25px;")
        form_layout = QFormLayout(card)
        form_layout.setSpacing(18)
        
        title_lbl = QLabel("Enter Project Specifications")
        title_lbl.setStyleSheet(f"font-size: 18px; font-weight: bold; color: {Theme.TEXT_COLOR_PRIMARY}; margin-bottom: 10px;")
        form_layout.addRow(title_lbl)
        
        self.combo_type = QComboBox()
        self.combo_type.addItems(["Residential", "Commercial", "Renovation", "Industrial"])
        self.style_input(self.combo_type)
        form_layout.addRow("Project Type *:", self.combo_type)
        
        self.inp_plot = QLineEdit()
        self.inp_plot.setPlaceholderText("e.g. 1200")
        self.style_input(self.inp_plot)
        form_layout.addRow("Plot Size (sq. ft.) *:", self.inp_plot)
        
        self.inp_built = QLineEdit()
        self.inp_built.setPlaceholderText("e.g. 2400")
        self.style_input(self.inp_built)
        form_layout.addRow("Built-up Area (sq. ft.) *:", self.inp_built)
        
        self.inp_floors = QLineEdit("1")
        self.style_input(self.inp_floors)
        form_layout.addRow("Number of Floors *:", self.inp_floors)
        
        self.inp_location = QLineEdit()
        self.inp_location.setPlaceholderText("e.g. Mumbai, Maharashtra")
        self.style_input(self.inp_location)
        form_layout.addRow("Location (City / State) *:", self.inp_location)
        
        self.combo_pref = QComboBox()
        self.combo_pref.addItems(["Standard", "Premium", "Budget/Economy"])
        self.style_input(self.combo_pref)
        form_layout.addRow("Material Preference *:", self.combo_pref)
        
        self.inp_notes = QTextEdit()
        self.inp_notes.setPlaceholderText("e.g. Corner plot, basements needed, soil conditions...")
        self.inp_notes.setFixedHeight(80)
        self.style_input(self.inp_notes)
        form_layout.addRow("Additional Notes:", self.inp_notes)
        
        self.btn_submit = QPushButton("✨ Generate AI Estimate")
        self.btn_submit.setStyleSheet(self.get_primary_btn_style())
        self.btn_submit.clicked.connect(self.handle_generate)
        form_layout.addRow("", self.btn_submit)
        
        layout.addWidget(card)
        layout.addStretch()
        return widget

    def style_input(self, widget):
        widget.setStyleSheet(f"""
            background-color: {Theme.BG_COLOR_MAIN};
            color: {Theme.TEXT_COLOR_PRIMARY};
            border: 1px solid {Theme.BORDER_COLOR};
            border-radius: 6px;
            padding: 8px 12px;
            font-size: 14px;
        """)

    def handle_generate(self):
        plot_str = self.inp_plot.text().strip()
        built_str = self.inp_built.text().strip()
        floors_str = self.inp_floors.text().strip()
        location = self.inp_location.text().strip()
        
        if not plot_str or not built_str or not floors_str or not location:
            QMessageBox.warning(self, "Validation Error", "Please fill in all required fields marked with *.")
            return
            
        try:
            plot_val = float(plot_str)
            built_val = float(built_str)
            floors_val = int(floors_str)
            if plot_val <= 0 or built_val <= 0 or floors_val < 1:
                raise ValueError()
        except ValueError:
            QMessageBox.warning(self, "Invalid Inputs", "Plot size, built-up area, and floors must be valid positive numbers.")
            return
            
        # Warning check for high build-up ratio
        if built_val > plot_val * floors_val * 1.2:
            res = QMessageBox.warning(
                self, "High Build-Up Ratio Warning",
                "⚠️ The built-up area significantly exceeds plot size × floors.\nDo you wish to proceed anyway?",
                QMessageBox.Yes | QMessageBox.No
            )
            if res == QMessageBox.No:
                return
                
        self.btn_submit.setText("⏳ Calling Gemini AI... Please wait")
        self.btn_submit.setEnabled(False)
        self.repaint()
        
        try:
            req = EstimationGenerateRequest(
                project_type=self.combo_type.currentText(),
                plot_size=plot_val,
                built_up_area=built_val,
                number_of_floors=floors_val,
                location=location,
                material_preference=self.combo_pref.currentText(),
                additional_notes=self.inp_notes.toPlainText().strip()
            )
            res_json = call_gemini_estimation(req)
            
            est_obj = {
                "id": f"est-{uuid.uuid4().hex[:8]}",
                "project_type": req.project_type,
                "plot_size": str(req.plot_size),
                "built_up_area": str(req.built_up_area),
                "number_of_floors": str(req.number_of_floors),
                "location": req.location,
                "material_preference": req.material_preference,
                "additional_notes": req.additional_notes,
                "estimation_json": json.dumps(res_json),
                "created_at": datetime.datetime.now(datetime.timezone.utc).isoformat()
            }
            self.show_result_mode(est_obj, is_saved=False)
        except Exception as e:
            QMessageBox.critical(self, "Generation Error", f"Estimate generation failed, please try again.\n\nDetail: {str(e)}")
        finally:
            self.btn_submit.setText("✨ Generate AI Estimate")
            self.btn_submit.setEnabled(True)

    # Result display page
    def create_result_page(self):
        widget = QWidget()
        layout = QVBoxLayout(widget)
        layout.setContentsMargins(0, 0, 0, 0)
        
        self.res_scroll = QScrollArea()
        self.res_scroll.setWidgetResizable(True)
        self.res_scroll.setFrameShape(QFrame.NoFrame)
        self.res_scroll.setStyleSheet("background: transparent;")
        
        self.res_container = QWidget()
        self.res_layout = QVBoxLayout(self.res_container)
        self.res_layout.setSpacing(20)
        
        self.res_scroll.setWidget(self.res_container)
        layout.addWidget(self.res_scroll)
        return widget

    def populate_result_view(self):
        while self.res_layout.count():
            item = self.res_layout.takeAt(0)
            if item.widget():
                item.widget().deleteLater()
                
        est = self.current_estimation
        est_json = {}
        try:
            est_json = json.loads(est.get("estimation_json", "{}")) if isinstance(est.get("estimation_json"), str) else est.get("estimation_json", {})
        except Exception:
            pass
            
        cr = est_json.get("estimated_cost_range", {})
        min_c = cr.get("min", 0)
        max_c = cr.get("max", 0)
        curr = cr.get("currency", "INR")
        sym = "₹" if curr == "INR" else "$"
        cost_str = f"{sym}{min_c:,} - {sym}{max_c:,}" if min_c and max_c else f"{sym}{min_c:,}"
        
        # Header banner
        header_frame = QFrame()
        header_frame.setStyleSheet(f"background-color: {Theme.ACCENT_COLOR}15; border: 1px solid {Theme.ACCENT_COLOR}40; border-radius: 12px; padding: 25px;")
        h_layout = QVBoxLayout(header_frame)
        h_layout.setAlignment(Qt.AlignCenter)
        
        t_lbl = QLabel(f"<b>{est.get('project_type')} Estimate</b> — {est.get('location')}")
        t_lbl.setStyleSheet(f"font-size: 16px; color: {Theme.TEXT_COLOR_PRIMARY};")
        t_lbl.setAlignment(Qt.AlignCenter)
        
        c_lbl = QLabel(cost_str)
        c_lbl.setStyleSheet(f"font-size: 32px; font-weight: bold; color: {Theme.ACCENT_COLOR}; margin: 10px 0;")
        c_lbl.setAlignment(Qt.AlignCenter)
        
        sub_lbl = QLabel(f"Plot: {est.get('plot_size')} sq.ft | Built-up: {est.get('built_up_area')} sq.ft | Floors: {est.get('number_of_floors')} | Material: {est.get('material_preference')}")
        sub_lbl.setStyleSheet(f"color: {Theme.TEXT_COLOR_SECONDARY}; font-size: 13px;")
        sub_lbl.setAlignment(Qt.AlignCenter)
        
        h_layout.addWidget(t_lbl)
        h_layout.addWidget(c_lbl)
        h_layout.addWidget(sub_lbl)
        self.res_layout.addWidget(header_frame)
        
        # Action Bar
        action_row = QHBoxLayout()
        if not self.is_saved_view:
            self.btn_save = QPushButton("💾 Save Estimate to Account")
            self.btn_save.setStyleSheet(self.get_primary_btn_style())
            self.btn_save.clicked.connect(self.handle_save_estimation)
            action_row.addWidget(self.btn_save)
        else:
            self.btn_delete = QPushButton("🗑️ Delete Saved Estimate")
            self.btn_delete.setStyleSheet(f"background-color: #ef4444; color: #fff; font-weight: bold; border-radius: 6px; padding: 10px 18px;")
            self.btn_delete.clicked.connect(self.handle_delete_current)
            action_row.addWidget(self.btn_delete)
            
        action_row.addStretch()
        self.res_layout.addLayout(action_row)
        
        # Grid for Breakdown & Workforce
        grid = QGridLayout()
        grid.setSpacing(20)
        
        # Cost Breakdown Box
        box_breakdown = QGroupBox("Cost Breakdown")
        box_breakdown.setStyleSheet(f"QGroupBox {{ font-weight: bold; color: {Theme.TEXT_COLOR_PRIMARY}; border: 1px solid {Theme.BORDER_COLOR}; border-radius: 8px; margin-top: 10px; padding: 15px; }}")
        b_layout = QVBoxLayout(box_breakdown)
        for item in est_json.get("cost_breakdown", []):
            r = QHBoxLayout()
            cat = QLabel(str(item.get("category", "")))
            cat.setStyleSheet(f"color: {Theme.TEXT_COLOR_PRIMARY};")
            amt = QLabel(f"<b>{sym}{item.get('estimated_amount', 0):,}</b>")
            amt.setStyleSheet(f"color: {Theme.TEXT_COLOR_PRIMARY};")
            r.addWidget(cat)
            r.addStretch()
            r.addWidget(amt)
            b_layout.addLayout(r)
        grid.addWidget(box_breakdown, 0, 0)
        
        # Workforce & Duration Box
        box_work = QGroupBox("Workforce & Duration")
        box_work.setStyleSheet(f"QGroupBox {{ font-weight: bold; color: {Theme.TEXT_COLOR_PRIMARY}; border: 1px solid {Theme.BORDER_COLOR}; border-radius: 8px; margin-top: 10px; padding: 15px; }}")
        w_layout = QVBoxLayout(box_work)
        wf = est_json.get("workforce_estimate", {})
        dur = est_json.get("project_duration_estimate", {})
        
        lbl_sk = QLabel(f"Skilled Workers: <b>{wf.get('skilled_workers', 0)}</b>")
        lbl_un = QLabel(f"Unskilled Workers: <b>{wf.get('unskilled_workers', 0)}</b>")
        min_d = dur.get("min_days", wf.get("estimated_duration_days", 0))
        max_d = dur.get("max_days", 0)
        lbl_dur = QLabel(f"Estimated Timeline: <b>{min_d} - {max_d} Days</b>")
        for l in [lbl_sk, lbl_un, lbl_dur]:
            l.setStyleSheet(f"color: {Theme.TEXT_COLOR_PRIMARY}; font-size: 14px; margin-bottom: 6px;")
            w_layout.addWidget(l)
        grid.addWidget(box_work, 0, 1)
        self.res_layout.addLayout(grid)
        
        # Materials Table
        box_mat = QGroupBox("Materials Required")
        box_mat.setStyleSheet(f"QGroupBox {{ font-weight: bold; color: {Theme.TEXT_COLOR_PRIMARY}; border: 1px solid {Theme.BORDER_COLOR}; border-radius: 8px; margin-top: 10px; padding: 15px; }}")
        m_layout = QVBoxLayout(box_mat)
        mats = est_json.get("materials_required", [])
        table = QTableWidget(len(mats), 3)
        table.setHorizontalHeaderLabels(["Material", "Estimated Quantity", "Notes"])
        table.horizontalHeader().setSectionResizeMode(QHeaderView.Stretch)
        table.setStyleSheet(f"background-color: {Theme.BG_COLOR_MAIN}; color: {Theme.TEXT_COLOR_PRIMARY}; gridline-color: {Theme.BORDER_COLOR}; border: none;")
        for idx, m in enumerate(mats):
            table.setItem(idx, 0, QTableWidgetItem(str(m.get("material", ""))))
            table.setItem(idx, 1, QTableWidgetItem(str(m.get("estimated_quantity", ""))))
            table.setItem(idx, 2, QTableWidgetItem(str(m.get("notes", ""))))
        table.setFixedHeight(min(200, 40 + len(mats) * 35))
        m_layout.addWidget(table)
        self.res_layout.addWidget(box_mat)
        
        # Recommendations
        recs = est_json.get("budget_recommendations", [])
        if recs:
            box_rec = QGroupBox("Budget Recommendations")
            box_rec.setStyleSheet(f"QGroupBox {{ font-weight: bold; color: {Theme.TEXT_COLOR_PRIMARY}; border: 1px solid {Theme.BORDER_COLOR}; border-radius: 8px; margin-top: 10px; padding: 15px; }}")
            rec_layout = QVBoxLayout(box_rec)
            for r in recs:
                lbl = QLabel(f"• {r}")
                lbl.setStyleSheet(f"color: {Theme.TEXT_COLOR_PRIMARY}; font-size: 13px; margin-bottom: 4px;")
                lbl.setWordWrap(True)
                rec_layout.addWidget(lbl)
            self.res_layout.addWidget(box_rec)
            
        # Mandatory Disclaimer
        disclaimer_lbl = QLabel(f"⚠️ {est_json.get('disclaimer', 'This is an AI-generated estimate for early planning purposes only. Actual costs may vary based on site conditions, market rates, and detailed engineering assessment.')}")
        disclaimer_lbl.setStyleSheet(f"color: {Theme.TEXT_COLOR_SECONDARY}; font-size: 11px; font-style: italic; padding: 10px; background-color: {Theme.BG_COLOR_CARD}; border-radius: 6px;")
        disclaimer_lbl.setWordWrap(True)
        self.res_layout.addWidget(disclaimer_lbl)

    def handle_save_estimation(self):
        user_email = db.CURRENT_USER_EMAIL or "admin@planix.com"
        db.save_estimation(self.current_estimation, user_email)
        QMessageBox.information(self, "Success", "AI Estimation saved to your account!")
        self.show_list_mode()

    def handle_delete_current(self):
        res = QMessageBox.question(self, "Confirm Delete", "Are you sure you want to delete this AI estimate?", QMessageBox.Yes | QMessageBox.No)
        if res == QMessageBox.Yes:
            user_email = db.CURRENT_USER_EMAIL or "admin@planix.com"
            db.delete_estimation(self.current_estimation["id"], user_email)
            self.show_list_mode()
