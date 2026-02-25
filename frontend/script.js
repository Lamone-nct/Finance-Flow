/* =========================================
   JAVASCRIPT LOGIC - CONNECTED TO FLASK API
   ========================================= */

// Flask Server URL
const API_URL = 'http://127.0.0.1:5000/api';

// State variables
let categoriesDB = [];
let transactionsDB = [];
let currentSortColumn = 'date';
let currentSortDesc = true;
let chartInstance = null;

// --- Initialization & View Management ---

document.addEventListener('DOMContentLoaded', () => {
    initApp();
    
    // Set default date to today for the form
    document.getElementById('form-date').valueAsDate = new Date();
    
    // Form Submit Listener
    document.getElementById('transaction-form').addEventListener('submit', handleFormSubmit);
});

async function initApp() {
    // Fetch data from Python/MySQL BEFORE rendering the page
    await fetchCategories();
    await fetchTransactions();
    
    populateFilterCategories();
    updateDashboard();
    updateTransactionsTable();
}

function switchView(viewName) {
    document.querySelectorAll('nav button').forEach(btn => btn.classList.remove('active'));
    document.getElementById('nav-' + viewName).classList.add('active');

    document.querySelectorAll('.view-section').forEach(sec => sec.classList.remove('active'));
    document.getElementById('view-' + viewName).classList.add('active');

    if(viewName === 'dashboard') updateDashboard();
    else if (viewName === 'transactions') updateTransactionsTable();
}

// --- API FETCH FUNCTIONS ---

async function fetchCategories() {
    try {
        const response = await fetch(`${API_URL}/categories`);
        categoriesDB = await response.json();
    } catch (error) {
        console.error("Error fetching categories:", error);
    }
}

async function fetchTransactions() {
    try {
        const response = await fetch(`${API_URL}/transactions`);
        transactionsDB = await response.json();
    } catch (error) {
        console.error("Error fetching transactions:", error);
    }
}

// --- Dashboard Logic ---

function updateDashboard() {
    let totalIncome = 0;
    let totalExpense = 0;

    transactionsDB.forEach(t => {
        if (t.type === 'Income') totalIncome += t.amount;
        if (t.type === 'Expense') totalExpense += t.amount;
    });

    const balance = totalIncome - totalExpense;

    document.getElementById('dash-balance').innerText = formatCurrency(balance);
    document.getElementById('dash-income').innerText = '+' + formatCurrency(totalIncome);
    document.getElementById('dash-expense').innerText = '-' + formatCurrency(totalExpense);
    
    const balanceEl = document.getElementById('dash-balance');
    balanceEl.className = 'amount ' + (balance >= 0 ? 'text-success' : 'text-danger');

    renderRecentTransactions();
    renderChart();
}

function renderRecentTransactions() {
    const tbody = document.getElementById('recent-transactions-tbody');
    tbody.innerHTML = '';

    const recent = [...transactionsDB]
        .sort((a, b) => new Date(b.date) - new Date(a.date))
        .slice(0, 5);

    if (recent.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;">No recent transactions.</td></tr>';
        return;
    }

    recent.forEach(t => {
        const category = getCategoryById(t.category_id);
        const isExpense = t.type === 'Expense';
        const row = `
            <tr>
                <td>${formatDate(t.date)}</td>
                <td>${t.description}</td>
                <td>${category.name}</td>
                <td class="${isExpense ? 'text-danger' : 'text-success'}">
                    ${isExpense ? '-' : '+'}${formatCurrency(t.amount)}
                </td>
            </tr>
        `;
        tbody.innerHTML += row;
    });
}

function renderChart() {
    const ctx = document.getElementById('expenseChart').getContext('2d');
    
    const expenseData = {};
    transactionsDB.forEach(t => {
        if (t.type === 'Expense') {
            const catName = getCategoryById(t.category_id).name;
            expenseData[catName] = (expenseData[catName] || 0) + t.amount;
        }
    });

    const labels = Object.keys(expenseData);
    const data = Object.values(expenseData);

    if (chartInstance) chartInstance.destroy();

    if (labels.length === 0) {
        chartInstance = new Chart(ctx, {
            type: 'doughnut',
            data: { labels: ['No Expenses Yet'], datasets: [{ data: [1], backgroundColor: ['#e9ecef'] }] },
            options: { responsive: true, plugins: { legend: { position: 'bottom' } } }
        });
        return;
    }

    chartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: data,
                backgroundColor: ['#e74c3c', '#3498db', '#f1c40f', '#9b59b6', '#e67e22', '#1abc9c', '#34495e', '#ecf0f1'],
                borderWidth: 1
            }]
        },
        options: { responsive: true, plugins: { legend: { position: 'right' } } }
    });
}

// --- Transactions Table & Filters Logic ---

function applyFilters() { updateTransactionsTable(); }

function resetFilters() {
    document.getElementById('filter-type').value = 'All';
    document.getElementById('filter-category').value = 'All';
    document.getElementById('filter-date-from').value = '';
    document.getElementById('filter-date-to').value = '';
    updateTransactionsTable();
}

function sortTable(column) {
    if (currentSortColumn === column) {
        currentSortDesc = !currentSortDesc;
    } else {
        currentSortColumn = column;
        currentSortDesc = false;
    }
    updateTransactionsTable();
}

function updateTransactionsTable() {
    const tbody = document.getElementById('all-transactions-tbody');
    tbody.innerHTML = '';

    const typeFilter = document.getElementById('filter-type').value;
    const catFilter = document.getElementById('filter-category').value;
    const dateFrom = document.getElementById('filter-date-from').value;
    const dateTo = document.getElementById('filter-date-to').value;

    let filtered = transactionsDB.filter(t => {
        const category = getCategoryById(t.category_id);
        if (typeFilter !== 'All' && t.type !== typeFilter) return false;
        if (catFilter !== 'All' && t.category_id.toString() !== catFilter) return false;
        if (dateFrom && t.date < dateFrom) return false;
        if (dateTo && t.date > dateTo) return false;
        
        t.categoryName = category.name; // Temp for sorting
        return true;
    });

    filtered.sort((a, b) => {
        let valA = a[currentSortColumn];
        let valB = b[currentSortColumn];
        if (typeof valA === 'string') valA = valA.toLowerCase();
        if (typeof valB === 'string') valB = valB.toLowerCase();
        if (valA < valB) return currentSortDesc ? 1 : -1;
        if (valA > valB) return currentSortDesc ? -1 : 1;
        return 0;
    });

    if (filtered.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;">No transactions found.</td></tr>';
        return;
    }

    filtered.forEach(t => {
        const isExpense = t.type === 'Expense';
        const row = `
            <tr>
                <td>${formatDate(t.date)}</td>
                <td>${t.type}</td>
                <td>${t.categoryName}</td>
                <td>${t.description}</td>
                <td class="${isExpense ? 'text-danger' : 'text-success'}">
                    ${isExpense ? '-' : '+'}${formatCurrency(t.amount)}
                </td>
                <td class="actions">
                    <button class="btn btn-sm btn-outline" onclick="editTransaction(${t.id})">Edit</button>
                    <button class="btn btn-sm btn-danger" onclick="deleteTransaction(${t.id})">Delete</button>
                </td>
            </tr>
        `;
        tbody.innerHTML += row;
    });
}

// --- Form & CRUD Logic ---

function openFormModal(editId = null) {
    document.getElementById('transaction-modal').classList.add('active');
    document.querySelectorAll('.error-message').forEach(el => el.style.display = 'none');

    if (editId) {
        document.getElementById('modal-title').innerText = 'Edit Transaction';
        const t = transactionsDB.find(x => x.id === editId);
        
        document.getElementById('form-id').value = t.id;
        document.getElementById('form-date').value = t.date;
        document.querySelector(`input[name="form-type"][value="${t.type}"]`).checked = true;
        
        updateCategoryDropdown();
        document.getElementById('form-category').value = t.category_id;
        document.getElementById('form-desc').value = t.description;
        document.getElementById('form-amount').value = t.amount;
    } else {
        document.getElementById('modal-title').innerText = 'Add Transaction';
        document.getElementById('transaction-form').reset();
        document.getElementById('form-id').value = '';
        document.getElementById('form-date').valueAsDate = new Date();
        document.querySelector('input[name="form-type"][value="Expense"]').checked = true;
        updateCategoryDropdown();
    }
}

function closeFormModal() {
    document.getElementById('transaction-modal').classList.remove('active');
}

function updateCategoryDropdown() {
    const type = document.querySelector('input[name="form-type"]:checked').value;
    const select = document.getElementById('form-category');
    select.innerHTML = ''; 

    const filteredCategories = categoriesDB.filter(c => c.type === type);
    filteredCategories.forEach(c => {
        const option = document.createElement('option');
        option.value = c.id;
        option.textContent = c.name;
        select.appendChild(option);
    });
}

function populateFilterCategories() {
    const select = document.getElementById('filter-category');
    categoriesDB.forEach(c => {
        const option = document.createElement('option');
        option.value = c.id;
        option.textContent = `${c.name} (${c.type})`;
        select.appendChild(option);
    });
}

async function handleFormSubmit(e) {
    e.preventDefault();
    document.querySelectorAll('.error-message').forEach(el => el.style.display = 'none');

    const id = document.getElementById('form-id').value;
    const payload = {
        date: document.getElementById('form-date').value,
        type: document.querySelector('input[name="form-type"]:checked').value,
        category_id: parseInt(document.getElementById('form-category').value),
        description: document.getElementById('form-desc').value.trim(),
        amount: parseFloat(document.getElementById('form-amount').value)
    };

    if (!payload.date || isNaN(payload.amount) || payload.amount <= 0) return;

    try {
        if (id) {
            // Edit existing transaction via PUT
            await fetch(`${API_URL}/transactions/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
        } else {
            // Add new transaction via POST
            await fetch(`${API_URL}/transactions`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
        }
        
        closeFormModal();
        await initApp(); // Re-fetch from database and re-render
    } catch (error) {
        console.error("Error saving transaction:", error);
        alert("Failed to save transaction.");
    }
}

function editTransaction(id) { openFormModal(id); }

// Confirmation before deletion and then call API to delete
async function deleteTransaction(id) {
    if (confirm("Are you sure you want to delete this transaction? This action cannot be undone.")) {
        try {
            await fetch(`${API_URL}/transactions/${id}`, { method: 'DELETE' });
            await initApp(); // Re-fetch from database and re-render
        } catch (error) {
            console.error("Error deleting transaction:", error);
            alert("Failed to delete transaction.");
        }
    }
}

// --- Utility Functions ---

function getCategoryById(id) {
    return categoriesDB.find(c => c.id === id) || { name: 'Unknown' };
}

function formatCurrency(amount) { return 'Ksh ' + Math.abs(amount).toFixed(2); }

function formatDate(dateStr) {
    const options = { year: 'numeric', month: 'short', day: 'numeric' };
    // Fixing timezone issues by appending T00:00:00
    return new Date(dateStr + 'T00:00:00').toLocaleDateString(undefined, options);
}