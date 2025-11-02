// Expense Tracker Application

// Initialize the app when DOM is loaded
document.addEventListener('DOMContentLoaded', async () => {
    await initializeApp();
});

// Initialize date and time inputs with current values
async function initializeApp() {
    const dateInput = document.getElementById('date');
    const timeInput = document.getElementById('time');
    const now = new Date();
    dateInput.value = now.toISOString().split('T')[0];
    
    // Format time as HH:MM
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    timeInput.value = `${hours}:${minutes}`;
    
    // Initialize database
    try {
        await initDatabase();
        // Migrate data from localStorage if needed (one-time migration)
        await migrateFromLocalStorage();
        await loadExpenses();
    } catch (error) {
        console.error('Database initialization error:', error);
        showNotification('Database initialization failed. Some features may not work.', 'danger');
    }
    
    setupEventListeners();
}

// Setup event listeners
function setupEventListeners() {
    const form = document.getElementById('expenseForm');
    form.addEventListener('submit', handleFormSubmit);
}

// Handle form submission
async function handleFormSubmit(e) {
    e.preventDefault();
    
    const date = document.getElementById('date').value;
    const time = document.getElementById('time').value;
    const amount = parseFloat(document.getElementById('amount').value);
    const category = document.getElementById('category').value;
    const description = document.getElementById('description').value.trim();
    
    // Validation
    if (!date || !time || !amount || amount <= 0 || !category) {
        alert('Please fill in all required fields with valid values.');
        return;
    }
    
    // Combine date and time for sorting/comparison
    const dateTime = `${date}T${time}`;
    
    // Get current user ID
    const userId = getCurrentUserId();
    if (!userId) {
        showNotification('You must be logged in to add expenses.', 'danger');
        window.location.href = 'login.html';
        return;
    }
    
    // Create expense object
    const expense = {
        id: Date.now(),
        userId: userId, // Link expense to user
        date: date,
        time: time,
        dateTime: dateTime, // For sorting and filtering
        amount: amount,
        category: category,
        description: description || ''
    };
    
    try {
        // Save expense to database
        await saveExpense(expense);
        
        // Reset form
        document.getElementById('expenseForm').reset();
        const now = new Date();
        document.getElementById('date').value = now.toISOString().split('T')[0];
        const hours = String(now.getHours()).padStart(2, '0');
        const minutes = String(now.getMinutes()).padStart(2, '0');
        document.getElementById('time').value = `${hours}:${minutes}`;
        
        // Reload data
        await loadExpenses();
        
        showNotification('Expense added successfully!', 'success');
    } catch (error) {
        console.error('Error saving expense:', error);
        showNotification('Failed to save expense. Please try again.', 'danger');
    }
}

// Save expense to database
async function saveExpense(expense) {
    await saveExpenseToDB(expense);
}

// Load expenses from database (filtered by current user)
async function loadExpensesFromStorage() {
    try {
        const userId = getCurrentUserId();
        if (!userId) {
            return [];
        }
        
        const allExpenses = await getAllExpensesFromDB();
        // Filter expenses by current user
        return allExpenses.filter(expense => expense.userId === userId);
    } catch (error) {
        console.error('Error loading expenses:', error);
        return [];
    }
}

// Load and display expenses
async function loadExpenses() {
    try {
        const expenses = await loadExpensesFromStorage();
        
        // Sort by dateTime (newest first), fallback to date for backward compatibility
        expenses.sort((a, b) => {
            const dateA = a.dateTime ? new Date(a.dateTime) : new Date(a.date);
            const dateB = b.dateTime ? new Date(b.dateTime) : new Date(b.date);
            return dateB - dateA;
        });
        
        renderTable(expenses);
        renderAnalytics(expenses);
    } catch (error) {
        console.error('Error loading expenses:', error);
        showNotification('Failed to load expenses.', 'danger');
    }
}

// Convert category name to valid CSS class name
function getCategoryClass(categoryName) {
    return categoryName
        .toLowerCase()
        .replace(/\s+/g, '-')  // Replace spaces with hyphens
        .replace(/&/g, 'and')   // Replace & with 'and'
        .replace(/[^a-z0-9-]/g, ''); // Remove any other special characters
}

// Render expenses table
function renderTable(expenses) {
    const tbody = document.getElementById('expensesTableBody');
    
    if (expenses.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="empty-state">No expenses yet. Add your first expense above!</td></tr>';
        return;
    }
    
    tbody.innerHTML = expenses.map(expense => {
        const categoryClass = getCategoryClass(expense.category);
        return `
        <tr>
            <td>${formatDate(expense.date, expense.time)}</td>
            <td class="amount-cell">₹${expense.amount.toFixed(2)}</td>
            <td><span class="category-badge category-${categoryClass}">${expense.category}</span></td>
            <td>${expense.description || '-'}</td>
            <td>
                <button class="btn btn-delete btn-sm" onclick="deleteExpense(${expense.id})">Delete</button>
            </td>
        </tr>
        `;
    }).join('');
}

// Delete expense
async function deleteExpense(id) {
    if (confirm('Are you sure you want to delete this expense?')) {
        try {
            await deleteExpenseFromDB(id);
            await loadExpenses();
            showNotification('Expense deleted successfully!', 'success');
        } catch (error) {
            console.error('Error deleting expense:', error);
            showNotification('Failed to delete expense.', 'danger');
        }
    }
}

// Render analytics
function renderAnalytics(expenses) {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    
    // Get monthly expenses
    const monthlyExpenses = getMonthlyExpenses(expenses, currentMonth, currentYear);
    const monthlyTotal = calculateTotal(monthlyExpenses);
    const monthlyBreakdown = calculateCategoryTotals(monthlyExpenses);
    
    // Get weekly expenses
    const weeklyExpenses = getWeeklyExpenses(expenses);
    const weeklyTotal = calculateTotal(weeklyExpenses);
    const weeklyBreakdown = calculateCategoryTotals(weeklyExpenses);
    
    // Update monthly display
    document.getElementById('monthlyTotal').textContent = `₹${monthlyTotal.toFixed(2)}`;
    document.getElementById('monthlyBreakdown').innerHTML = renderCategoryBreakdown(monthlyBreakdown);
    
    // Update weekly display
    document.getElementById('weeklyTotal').textContent = `₹${weeklyTotal.toFixed(2)}`;
    document.getElementById('weeklyBreakdown').innerHTML = renderCategoryBreakdown(weeklyBreakdown);
    
    // Render charts
    renderMonthlyChart(monthlyBreakdown, monthlyTotal);
    renderWeeklyChart(weeklyExpenses);
}

// Get expenses for current month
function getMonthlyExpenses(expenses, month, year) {
    return expenses.filter(expense => {
        const expenseDate = expense.dateTime ? new Date(expense.dateTime) : new Date(expense.date);
        return expenseDate.getMonth() === month && expenseDate.getFullYear() === year;
    });
}

// Get expenses for current week (last 7 days)
function getWeeklyExpenses(expenses) {
    const now = new Date();
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    
    return expenses.filter(expense => {
        const expenseDate = expense.dateTime ? new Date(expense.dateTime) : new Date(expense.date);
        return expenseDate >= weekAgo && expenseDate <= now;
    });
}

// Group expenses by week for trend chart
function getWeeklyExpensesGrouped(expenses) {
    const now = new Date();
    const weeks = [];
    
    // Get last 4 weeks
    for (let i = 0; i < 4; i++) {
        const weekStart = new Date(now);
        weekStart.setDate(now.getDate() - (i + 1) * 7);
        weekStart.setHours(0, 0, 0, 0);
        
        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekStart.getDate() + 7);
        
        const weekExpenses = expenses.filter(expense => {
            const expenseDate = expense.dateTime ? new Date(expense.dateTime) : new Date(expense.date);
            return expenseDate >= weekStart && expenseDate < weekEnd;
        });
        
        const total = calculateTotal(weekExpenses);
        weeks.push({
            label: `Week ${4 - i}`,
            total: total,
            date: weekStart
        });
    }
    
    return weeks.reverse();
}

// Calculate total amount
function calculateTotal(expenses) {
    return expenses.reduce((sum, expense) => sum + expense.amount, 0);
}

// Calculate category totals
function calculateCategoryTotals(expenses) {
    const totals = {};
    
    expenses.forEach(expense => {
        if (totals[expense.category]) {
            totals[expense.category] += expense.amount;
        } else {
            totals[expense.category] = expense.amount;
        }
    });
    
    return totals;
}

// Render category breakdown
function renderCategoryBreakdown(breakdown) {
    if (Object.keys(breakdown).length === 0) {
        return '<p style="color: #999; font-style: italic;">No expenses in this period</p>';
    }
    
    return Object.entries(breakdown)
        .sort((a, b) => b[1] - a[1])
        .map(([category, amount]) => `
            <div class="category-item">
                <span class="category-label">${category}</span>
                <span class="category-amount">₹${amount.toFixed(2)}</span>
            </div>
        `).join('');
}

// Render monthly chart
function renderMonthlyChart(breakdown, total) {
    const container = document.getElementById('monthlyChart');
    
    if (Object.keys(breakdown).length === 0) {
        container.innerHTML = '<p style="text-align: center; color: #999; padding: 40px;">No data available</p>';
        return;
    }
    
    const entries = Object.entries(breakdown)
        .sort((a, b) => b[1] - a[1]);
    
    const maxAmount = Math.max(...entries.map(e => e[1]));
    
    container.innerHTML = `
        <div class="bar-chart">
            ${entries.map(([category, amount]) => {
                const percentage = total > 0 ? (amount / total) * 100 : 0;
                const categoryClass = `category-${getCategoryClass(category)}`;
                return `
                    <div class="bar-item">
                        <div class="bar-label">${category}</div>
                        <div class="bar-wrapper">
                            <div class="bar-fill ${categoryClass}" style="width: ${percentage}%">
                                ${percentage > 10 ? `₹${amount.toFixed(2)}` : ''}
                            </div>
                        </div>
                        <div class="bar-value">₹${amount.toFixed(2)}</div>
                    </div>
                `;
            }).join('')}
        </div>
    `;
}

// Render weekly trend chart
function renderWeeklyChart(expenses) {
    const container = document.getElementById('weeklyChart');
    const weeklyData = getWeeklyExpensesGrouped(expenses);
    
    if (weeklyData.length === 0 || weeklyData.every(w => w.total === 0)) {
        container.innerHTML = '<p style="text-align: center; color: #999; padding: 40px;">No data available for the past weeks</p>';
        return;
    }
    
    const maxAmount = Math.max(...weeklyData.map(w => w.total));
    
    container.innerHTML = `
        <div class="bar-chart">
            ${weeklyData.map((week) => {
                const percentage = maxAmount > 0 ? (week.total / maxAmount) * 100 : 0;
                return `
                    <div class="bar-item">
                        <div class="bar-label">${week.label}</div>
                        <div class="bar-wrapper">
                            <div class="bar-fill category-green" style="width: ${percentage}%">
                                ${percentage > 10 ? `₹${week.total.toFixed(2)}` : ''}
                            </div>
                        </div>
                        <div class="bar-value">₹${week.total.toFixed(2)}</div>
                    </div>
                `;
            }).join('')}
        </div>
    `;
}

// Format date and time for display
function formatDate(dateString, timeString) {
    const date = new Date(dateString);
    let formatted = date.toLocaleDateString('en-US', { 
        year: 'numeric', 
        month: 'short', 
        day: 'numeric' 
    });
    
    // Add time if available
    if (timeString) {
        // Format time as HH:MM AM/PM
        const [hours, minutes] = timeString.split(':');
        const hour12 = parseInt(hours) % 12 || 12;
        const ampm = parseInt(hours) >= 12 ? 'PM' : 'AM';
        formatted += `, ${hour12}:${minutes} ${ampm}`;
    }
    
    return formatted;
}

// Export data to JSON file
async function exportData() {
    try {
        const expenses = await exportAllExpenses();
        
        if (expenses.length === 0) {
            alert('No expenses to export. Please add some expenses first.');
            return;
        }
        
        // Create export data with metadata
        const exportData = {
            version: '2.0',
            exportDate: new Date().toISOString(),
            totalExpenses: expenses.length,
            storageType: 'IndexedDB',
            expenses: expenses
        };
        
        // Convert to JSON string
        const jsonString = JSON.stringify(exportData, null, 2);
        
        // Create blob and download
        const blob = new Blob([jsonString], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        
        // Generate filename with date
        const dateStr = new Date().toISOString().split('T')[0];
        a.download = `expenses_backup_${dateStr}.json`;
        
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        // Show success message
        showNotification('Data exported successfully!', 'success');
    } catch (error) {
        console.error('Error exporting data:', error);
        showNotification('Failed to export data. Please try again.', 'danger');
    }
}

// Import data from JSON file
async function importData(event) {
    const file = event.target.files[0];
    
    if (!file) {
        return;
    }
    
    // Check file type
    if (!file.name.endsWith('.json')) {
        alert('Please select a valid JSON file.');
        event.target.value = '';
        return;
    }
    
    const reader = new FileReader();
    
    reader.onload = async function(e) {
        try {
            const importedData = JSON.parse(e.target.result);
            
            // Handle both old format (array) and new format (object with expenses property)
            let expenses = [];
            if (Array.isArray(importedData)) {
                expenses = importedData;
            } else if (importedData.expenses && Array.isArray(importedData.expenses)) {
                expenses = importedData.expenses;
            } else {
                throw new Error('Invalid file format');
            }
            
            // Validate expense structure
            if (expenses.length === 0) {
                alert('The file contains no expenses.');
                event.target.value = '';
                return;
            }
            
            // Get current user ID
            const userId = getCurrentUserId();
            if (!userId) {
                alert('You must be logged in to import expenses.');
                event.target.value = '';
                return;
            }
            
            // Validate each expense has required fields and add userId
            const validExpenses = expenses
                .filter(exp => {
                    return exp.hasOwnProperty('date') && 
                           exp.hasOwnProperty('amount') && 
                           exp.hasOwnProperty('category');
                })
                .map(exp => {
                    // Ensure userId is set for imported expenses
                    if (!exp.userId) {
                        exp.userId = userId;
                    }
                    return exp;
                });
            
            if (validExpenses.length === 0) {
                alert('The file does not contain valid expense data.');
                event.target.value = '';
                return;
            }
            
            if (validExpenses.length < expenses.length) {
                const skipped = expenses.length - validExpenses.length;
                alert(`Imported ${validExpenses.length} expenses. ${skipped} invalid entries were skipped.`);
            }
            
            // Ask user how to import (replace or merge)
            const currentExpenses = await loadExpensesFromStorage();
            
            if (currentExpenses.length > 0) {
                const importOption = confirm(
                    `You currently have ${currentExpenses.length} expense(s).\n\n` +
                    `Click OK to REPLACE all existing data with imported data.\n` +
                    `Click Cancel to MERGE imported data with existing data.`
                );
                
                if (importOption) {
                    // Replace all current user's data
                    // First delete all current user's expenses
                    const deletePromises = currentExpenses.map(exp => deleteExpenseFromDB(exp.id));
                    await Promise.all(deletePromises);
                    
                    // Then import new expenses
                    await importExpensesToDB(validExpenses, false);
                    showNotification(`Successfully imported ${validExpenses.length} expense(s). All previous data was replaced.`, 'success');
                } else {
                    // Merge data - combine and remove duplicates based on ID
                    const existingIds = new Set(currentExpenses.map(exp => exp.id));
                    const newExpenses = validExpenses.filter(exp => !existingIds.has(exp.id));
                    
                    if (newExpenses.length > 0) {
                        await importExpensesToDB(newExpenses, false);
                        showNotification(`Successfully merged ${newExpenses.length} new expense(s) with existing data.`, 'success');
                    } else {
                        showNotification('No new expenses to merge. All expenses already exist.', 'info');
                    }
                }
            } else {
                // No existing data, just import
                await importExpensesToDB(validExpenses, false);
                showNotification(`Successfully imported ${validExpenses.length} expense(s).`, 'success');
            }
            
            // Reload expenses
            await loadExpenses();
            
        } catch (error) {
            alert('Error reading file: ' + error.message + '\n\nPlease make sure the file is a valid JSON format.');
            console.error('Import error:', error);
        }
        
        // Reset file input
        event.target.value = '';
    };
    
    reader.onerror = function() {
        alert('Error reading file. Please try again.');
        event.target.value = '';
    };
    
    reader.readAsText(file);
}

// Clear all data (for current user only)
async function clearAllData() {
    try {
        const userId = getCurrentUserId();
        if (!userId) {
            showNotification('You must be logged in to clear expenses.', 'danger');
            return;
        }
        
        const expenses = await loadExpensesFromStorage();
        
        if (expenses.length === 0) {
            alert('No expenses to clear.');
            return;
        }
        
        const confirmClear = confirm(
            `Are you sure you want to delete ALL ${expenses.length} expense(s)?\n\n` +
            `This action cannot be undone!\n\n` +
            `Tip: Export your data first to keep a backup.`
        );
        
        if (confirmClear) {
            // Delete only current user's expenses
            const deletePromises = expenses.map(exp => deleteExpenseFromDB(exp.id));
            await Promise.all(deletePromises);
            await loadExpenses();
            showNotification('All expenses have been cleared.', 'info');
        }
    } catch (error) {
        console.error('Error clearing data:', error);
        showNotification('Failed to clear data. Please try again.', 'danger');
    }
}

// Show notification message
function showNotification(message, type = 'info') {
    // Remove existing notification if any
    const existingNotification = document.querySelector('.expense-notification');
    if (existingNotification) {
        existingNotification.remove();
    }
    
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `expense-notification alert alert-${type === 'success' ? 'success' : type === 'info' ? 'info' : 'danger'} alert-dismissible fade show position-fixed`;
    notification.style.cssText = 'top: 20px; right: 20px; z-index: 9999; min-width: 300px; box-shadow: 0 4px 12px rgba(0,0,0,0.15);';
    notification.innerHTML = `
        ${message}
        <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
    `;
    
    document.body.appendChild(notification);
    
    // Auto remove after 4 seconds
    setTimeout(() => {
        if (notification.parentNode) {
            notification.classList.remove('show');
            setTimeout(() => notification.remove(), 150);
        }
    }, 4000);
}

