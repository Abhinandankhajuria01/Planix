import { formatNumberWithLocale } from './CurrencyContext';

const escapeHtml = (unsafe) => {
    if (!unsafe && unsafe !== 0) return '';
    return String(unsafe)
         .replace(/&/g, "&amp;")
         .replace(/</g, "&lt;")
         .replace(/>/g, "&gt;")
         .replace(/"/g, "&quot;")
         .replace(/'/g, "&#039;");
};

export const generateProjectReportHtml = (project, tasks, members, payments, currencySymbol = '$') => {
    const budget = parseFloat(project.budget) || 0;
    const spent = parseFloat(project.spent) || 0;
    const profit = budget - spent;
    const isProfitPositive = profit >= 0;

    const formattedPayments = (payments || []).map(p => {
        const amt = parseFloat(p.amount);
        const displayAmt = formatNumberWithLocale(amt, currencySymbol);
        return `
            <tr>
                <td>${escapeHtml(p.date || 'N/A')}</td>
                <td><span class="badge badge-category">${escapeHtml(p.category || 'Other')}</span></td>
                <td>${escapeHtml(p.description || '-')}</td>
                <td class="amount">${currencySymbol}${displayAmt}</td>
            </tr>
        `;
    }).join('');

    const formattedTasks = (tasks || []).map(t => `
        <div class="task-item">
            <span class="task-status ${t.completed ? 'completed' : 'pending'}">
                ${t.completed ? '✓ Done' : '○ Pending'}
            </span>
            <span class="task-desc">${escapeHtml(t.desc || '')}</span>
            <span class="task-date">${escapeHtml(t.date || '')}</span>
        </div>
    `).join('');

    const formattedMembers = (members || []).map(m => {
        const paid = parseFloat(m.money_paid);
        const displayPaid = formatNumberWithLocale(paid, currencySymbol);
        return `
            <div class="member-card">
                <div class="member-name">${escapeHtml(m.name || 'Unknown')}</div>
                <div class="member-role">${escapeHtml(m.role || 'Worker')}</div>
                <div class="member-stats">Shifts Completed: ${m.shifts_done || 0}/${m.total_shifts || 0} • Paid: ${currencySymbol}${displayPaid}</div>
            </div>
        `;
    }).join('');

    return `
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="utf-8">
        <style>
            body {
                font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
                color: #2D3748;
                margin: 40px;
                line-height: 1.5;
            }
            .header {
                border-bottom: 2px solid #E2E8F0;
                padding-bottom: 20px;
                margin-bottom: 25px;
            }
            .title {
                font-size: 28px;
                font-weight: 700;
                color: #1A365D;
                margin: 0;
            }
            .subtitle {
                font-size: 14px;
                color: #718096;
                margin-top: 5px;
            }
            .grid-2 {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 20px;
                margin-bottom: 25px;
            }
            .info-card {
                background-color: #F7FAFC;
                border: 1px solid #EDF2F7;
                border-radius: 8px;
                padding: 15px;
            }
            .info-label {
                font-size: 11px;
                text-transform: uppercase;
                letter-spacing: 0.5px;
                color: #A0AEC0;
                font-weight: 600;
            }
            .info-val {
                font-size: 15px;
                color: #2D3748;
                font-weight: 600;
                margin-top: 2px;
            }
            .metric-bar {
                display: grid;
                grid-template-columns: 1fr 1fr 1fr;
                gap: 15px;
                margin-bottom: 30px;
            }
            .metric-card {
                border-radius: 8px;
                padding: 20px;
                color: white;
                text-align: center;
            }
            .metric-budget {
                background: linear-gradient(135deg, #3182CE, #2B6CB0);
            }
            .metric-spent {
                background: linear-gradient(135deg, #DD6B20, #C05621);
            }
            .metric-profit {
                background: ${isProfitPositive ? 'linear-gradient(135deg, #38A169, #2F855A)' : 'linear-gradient(135deg, #E53E3E, #9B2C2C)'};
            }
            .metric-num {
                font-size: 24px;
                font-weight: 700;
                margin-top: 5px;
            }
            .section-title {
                font-size: 18px;
                font-weight: 700;
                color: #2B6CB0;
                border-bottom: 1px solid #E2E8F0;
                padding-bottom: 8px;
                margin-top: 30px;
                margin-bottom: 15px;
            }
            table {
                width: 100%;
                border-collapse: collapse;
                margin-bottom: 25px;
            }
            th {
                background-color: #EDF2F7;
                text-align: left;
                padding: 10px;
                font-size: 12px;
                font-weight: 600;
                color: #4A5568;
                text-transform: uppercase;
            }
            td {
                padding: 10px;
                border-bottom: 1px solid #E2E8F0;
                font-size: 13px;
            }
            .amount {
                text-align: right;
                font-weight: 600;
            }
            th.amount {
                text-align: right;
            }
            .badge {
                padding: 3px 8px;
                border-radius: 4px;
                font-size: 11px;
                font-weight: 600;
                text-transform: uppercase;
            }
            .badge-category {
                background-color: #E2E8F0;
                color: #4A5568;
            }
            .task-item {
                display: flex;
                align-items: center;
                padding: 10px;
                border-bottom: 1px solid #EDF2F7;
                font-size: 13px;
            }
            .task-status {
                font-size: 12px;
                font-weight: 600;
                margin-right: 15px;
                width: 80px;
            }
            .completed { color: #38A169; }
            .pending { color: #DD6B20; }
            .task-desc { flex-grow: 1; }
            .task-date { color: #718096; font-size: 12px; }
            
            .members-list {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 15px;
            }
            .member-card {
                border: 1px solid #E2E8F0;
                border-radius: 6px;
                padding: 12px;
                background-color: #F8FAFC;
            }
            .member-name { font-weight: 600; font-size: 14px; }
            .member-role { font-size: 12px; color: #718096; }
            .member-stats { font-size: 12px; color: #4A5568; margin-top: 5px; }
        </style>
    </head>
    <body>
        <div class="header">
            <h1 class="title">${escapeHtml(project.title || 'Project')}</h1>
            <div class="subtitle">Project Report • Generated on ${new Date().toLocaleDateString()}</div>
        </div>
        
        <div class="grid-2">
            <div class="info-card">
                <div class="info-label">Client Details</div>
                <div class="info-val">${escapeHtml(project.client_name || 'N/A')}</div>
                <div style="font-size: 12px; color: #718096; margin-top: 3px;">${escapeHtml(project.client_contact || '')}</div>
            </div>
            <div class="info-card">
                <div class="info-label">Project Details</div>
                <div class="info-val">Location: ${escapeHtml(project.location || 'N/A')}</div>
                <div style="font-size: 12px; color: #718096; margin-top: 3px;">
                    Start: ${escapeHtml(project.start_date || 'N/A')} • End: ${escapeHtml(project.deadline || 'N/A')}
                </div>
            </div>
        </div>

        <div class="metric-bar">
            <div class="metric-card metric-budget">
                <div style="font-size: 12px; text-transform: uppercase;">Total Budget</div>
                <div class="metric-num">${currencySymbol}${formatNumberWithLocale(budget, currencySymbol)}</div>
            </div>
            <div class="metric-card metric-spent">
                <div style="font-size: 12px; text-transform: uppercase;">Amount Spent</div>
                <div class="metric-num">${currencySymbol}${formatNumberWithLocale(spent, currencySymbol)}</div>
            </div>
            <div class="metric-card metric-profit">
                <div style="font-size: 12px; text-transform: uppercase;">Profit Remaining</div>
                <div class="metric-num">${currencySymbol}${formatNumberWithLocale(profit, currencySymbol)}</div>
            </div>
        </div>

        <div class="section-title">Important Tasks</div>
        ${formattedTasks.length > 0 ? formattedTasks : '<p style="font-size: 13px; color: #718096;">No tasks registered for this project.</p>'}

        <div class="section-title">Invoices & Payments (Material, Labour, Other)</div>
        ${formattedPayments.length > 0 ? `
        <table>
            <thead>
                <tr>
                    <th>Date</th>
                    <th>Category</th>
                    <th>Description</th>
                    <th class="amount">Amount</th>
                </tr>
            </thead>
            <tbody>
                ${formattedPayments}
            </tbody>
        </table>
        ` : '<p style="font-size: 13px; color: #718096;">No payments logged.</p>'}

        <div class="section-title">Project Team</div>
        ${formattedMembers.length > 0 ? `
        <div class="members-list">
            ${formattedMembers}
        </div>
        ` : '<p style="font-size: 13px; color: #718096;">No team members assigned.</p>'}
    </body>
    </html>
    `;
};

export const generateWorkerReportHtml = (member, logs, currencySymbol = '$') => {
    const shiftRate = parseFloat(member.shift_rate) || 0;
    
    // Calculate shifts completed and paid from logs
    const completedShifts = (logs || []).filter(l => l.type === 'shift').length;
    const holidays = (logs || []).filter(l => l.type === 'holiday').length;
    const totalPaid = (logs || []).filter(l => l.type === 'payment').reduce((acc, l) => acc + (parseFloat(l.amount) || 0), 0);
    
    const totalEarned = completedShifts * shiftRate;
    const pendingAmount = totalEarned - totalPaid;
    
    const formattedLogs = (logs || []).map(l => {
        const amt = parseFloat(l.amount);
        const displayAmt = formatNumberWithLocale(amt, currencySymbol);
        return `
            <tr>
                <td>${escapeHtml(l.date || 'N/A')}</td>
                <td>
                    <span class="badge badge-type badge-${escapeHtml(l.type)}">
                        ${escapeHtml(l.type)}
                    </span>
                </td>
                <td>${escapeHtml(l.description || '-')}</td>
                <td class="amount">${l.type === 'payment' ? `${currencySymbol}${displayAmt}` : '-'}</td>
            </tr>
        `;
    }).join('');

    return `
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="utf-8">
        <style>
            body {
                font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
                color: #2D3748;
                margin: 40px;
                line-height: 1.5;
            }
            .header {
                border-bottom: 2px solid #E2E8F0;
                padding-bottom: 20px;
                margin-bottom: 25px;
            }
            .title {
                font-size: 28px;
                font-weight: 700;
                color: #1A365D;
                margin: 0;
            }
            .subtitle {
                font-size: 14px;
                color: #718096;
                margin-top: 5px;
            }
            .grid-2 {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 20px;
                margin-bottom: 25px;
            }
            .info-card {
                background-color: #F7FAFC;
                border: 1px solid #EDF2F7;
                border-radius: 8px;
                padding: 15px;
            }
            .info-label {
                font-size: 11px;
                text-transform: uppercase;
                letter-spacing: 0.5px;
                color: #A0AEC0;
                font-weight: 600;
            }
            .info-val {
                font-size: 15px;
                color: #2D3748;
                font-weight: 600;
                margin-top: 2px;
            }
            .metric-bar {
                display: grid;
                grid-template-columns: 1fr 1fr 1fr;
                gap: 15px;
                margin-bottom: 30px;
            }
            .metric-card {
                border-radius: 8px;
                padding: 20px;
                color: white;
                text-align: center;
            }
            .metric-earned {
                background: linear-gradient(135deg, #3182CE, #2B6CB0);
            }
            .metric-paid {
                background: linear-gradient(135deg, #38A169, #2F855A);
            }
            .metric-pending {
                background: ${pendingAmount >= 0 ? 'linear-gradient(135deg, #DD6B20, #C05621)' : 'linear-gradient(135deg, #E53E3E, #9B2C2C)'};
            }
            .metric-num {
                font-size: 24px;
                font-weight: 700;
                margin-top: 5px;
            }
            .section-title {
                font-size: 18px;
                font-weight: 700;
                color: #2B6CB0;
                border-bottom: 1px solid #E2E8F0;
                padding-bottom: 8px;
                margin-top: 30px;
                margin-bottom: 15px;
            }
            table {
                width: 100%;
                border-collapse: collapse;
                margin-bottom: 25px;
            }
            th {
                background-color: #EDF2F7;
                text-align: left;
                padding: 10px;
                font-size: 12px;
                font-weight: 600;
                color: #4A5568;
                text-transform: uppercase;
            }
            td {
                padding: 10px;
                border-bottom: 1px solid #E2E8F0;
                font-size: 13px;
            }
            .amount {
                text-align: right;
                font-weight: 600;
            }
            th.amount {
                text-align: right;
            }
            .badge {
                padding: 3px 8px;
                border-radius: 4px;
                font-size: 11px;
                font-weight: 600;
                text-transform: uppercase;
            }
            .badge-type {
                color: white;
            }
            .badge-shift {
                background-color: #3182CE;
            }
            .badge-holiday {
                background-color: #805AD5;
            }
            .badge-payment {
                background-color: #38A169;
            }
        </style>
    </head>
    <body>
        <div class="header">
            <h1 class="title">${escapeHtml(member.name || 'Worker')}</h1>
            <div class="subtitle">Worker Report • Generated on ${new Date().toLocaleDateString()}</div>
        </div>
        
        <div class="grid-2">
            <div class="info-card">
                <div class="info-label">Contact Details</div>
                <div class="info-val">${escapeHtml(member.contact_info || 'N/A')}</div>
            </div>
            <div class="info-card">
                <div class="info-label">Worker Profile</div>
                <div class="info-val">Role: ${escapeHtml(member.role || 'Worker')}</div>
                <div style="font-size: 12px; color: #718096; margin-top: 3px;">
                    Rate: ${currencySymbol}${shiftRate}/shift • Target Shifts: ${member.total_shifts || '0'}
                </div>
            </div>
        </div>

        <div class="grid-2" style="grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 25px;">
            <div class="info-card" style="text-align: center;">
                <div class="info-label">Shifts Completed</div>
                <div style="font-size: 20px; font-weight: 700; color: #2B6CB0; margin-top: 5px;">${completedShifts}</div>
            </div>
            <div class="info-card" style="text-align: center;">
                <div class="info-label">Holidays Taken</div>
                <div style="font-size: 20px; font-weight: 700; color: #805AD5; margin-top: 5px;">${holidays}</div>
            </div>
        </div>

        <div class="metric-bar">
            <div class="metric-card metric-earned">
                <div style="font-size: 12px; text-transform: uppercase;">Total Earned</div>
                <div class="metric-num">${currencySymbol}${formatNumberWithLocale(totalEarned, currencySymbol)}</div>
            </div>
            <div class="metric-card metric-paid">
                <div style="font-size: 12px; text-transform: uppercase;">Total Paid</div>
                <div class="metric-num">${currencySymbol}${formatNumberWithLocale(totalPaid, currencySymbol)}</div>
            </div>
            <div class="metric-card metric-pending">
                <div style="font-size: 12px; text-transform: uppercase;">Pending Balance</div>
                <div class="metric-num">${currencySymbol}${formatNumberWithLocale(pendingAmount, currencySymbol)}</div>
            </div>
        </div>

        <div class="section-title">Activity Logs (Shifts, Holidays, Payments)</div>
        ${formattedLogs.length > 0 ? `
        <table>
            <thead>
                <tr>
                    <th>Date</th>
                    <th>Log Type</th>
                    <th>Description</th>
                    <th class="amount">Amount Paid</th>
                </tr>
            </thead>
            <tbody>
                ${formattedLogs}
            </tbody>
        </table>
        ` : '<p style="font-size: 13px; color: #718096;">No worker activity logs found.</p>'}
    </body>
    </html>
    `;
};
