// IndexedDB Database Manager for Expense Tracker
// Provides persistent storage with database functionality

const DB_NAME = 'ExpenseTrackerDB';
const DB_VERSION = 1;
const STORE_NAME = 'expenses';

let db = null;

// Initialize the database
function initDatabase() {
    return new Promise((resolve, reject) => {
        // Check if database is already open
        if (db) {
            resolve(db);
            return;
        }

        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onerror = () => {
            console.error('Error opening database:', request.error);
            reject(request.error);
        };

        request.onsuccess = () => {
            db = request.result;
            resolve(db);
        };

        request.onupgradeneeded = (event) => {
            const database = event.target.result;
            
            // Create object store if it doesn't exist
            if (!database.objectStoreNames.contains(STORE_NAME)) {
                const objectStore = database.createObjectStore(STORE_NAME, {
                    keyPath: 'id',
                    autoIncrement: false
                });

                // Create indexes for better query performance
                objectStore.createIndex('date', 'date', { unique: false });
                objectStore.createIndex('dateTime', 'dateTime', { unique: false });
                objectStore.createIndex('category', 'category', { unique: false });
                objectStore.createIndex('amount', 'amount', { unique: false });
                
                console.log('Database initialized with object store and indexes');
            }
        };
    });
}

// Migrate data from localStorage to IndexedDB (one-time migration)
async function migrateFromLocalStorage() {
    try {
        // Check if migration has already been done
        const migrationFlag = localStorage.getItem('migratedToIndexedDB');
        if (migrationFlag === 'true') {
            return; // Already migrated
        }

        // Check if there's data in localStorage
        const stored = localStorage.getItem('expenses');
        if (!stored) {
            localStorage.setItem('migratedToIndexedDB', 'true');
            return; // No data to migrate
        }

        const expenses = JSON.parse(stored);
        if (!Array.isArray(expenses) || expenses.length === 0) {
            localStorage.setItem('migratedToIndexedDB', 'true');
            return; // No valid data to migrate
        }

        // Initialize database
        await initDatabase();

        // Add all expenses to IndexedDB
        const transaction = db.transaction([STORE_NAME], 'readwrite');
        const store = transaction.objectStore(STORE_NAME);

        const promises = expenses.map(expense => {
            return new Promise((resolve, reject) => {
                const request = store.add(expense);
                request.onsuccess = () => resolve();
                request.onerror = () => reject(request.error);
            });
        });

        await Promise.all(promises);

        // Mark migration as complete
        localStorage.setItem('migratedToIndexedDB', 'true');
        console.log(`Migrated ${expenses.length} expenses from localStorage to IndexedDB`);
        
        // Optionally clear localStorage after migration (uncomment if desired)
        // localStorage.removeItem('expenses');
        
    } catch (error) {
        console.error('Migration error:', error);
        // Continue even if migration fails
    }
}

// Save expense to database
async function saveExpenseToDB(expense) {
    try {
        await initDatabase();
        
        const transaction = db.transaction([STORE_NAME], 'readwrite');
        const store = transaction.objectStore(STORE_NAME);
        
        return new Promise((resolve, reject) => {
            const request = store.put(expense);
            
            request.onsuccess = () => {
                resolve(request.result);
            };
            
            request.onerror = () => {
                reject(request.error);
            };
        });
    } catch (error) {
        console.error('Error saving expense:', error);
        throw error;
    }
}

// Get all expenses from database
async function getAllExpensesFromDB() {
    try {
        await initDatabase();
        
        const transaction = db.transaction([STORE_NAME], 'readonly');
        const store = transaction.objectStore(STORE_NAME);
        
        return new Promise((resolve, reject) => {
            const request = store.getAll();
            
            request.onsuccess = () => {
                resolve(request.result);
            };
            
            request.onerror = () => {
                reject(request.error);
            };
        });
    } catch (error) {
        console.error('Error loading expenses:', error);
        throw error;
    }
}

// Delete expense from database
async function deleteExpenseFromDB(id) {
    try {
        await initDatabase();
        
        const transaction = db.transaction([STORE_NAME], 'readwrite');
        const store = transaction.objectStore(STORE_NAME);
        
        return new Promise((resolve, reject) => {
            const request = store.delete(id);
            
            request.onsuccess = () => {
                resolve();
            };
            
            request.onerror = () => {
                reject(request.error);
            };
        });
    } catch (error) {
        console.error('Error deleting expense:', error);
        throw error;
    }
}

// Clear all expenses from database
async function clearAllExpensesFromDB() {
    try {
        await initDatabase();
        
        const transaction = db.transaction([STORE_NAME], 'readwrite');
        const store = transaction.objectStore(STORE_NAME);
        
        return new Promise((resolve, reject) => {
            const request = store.clear();
            
            request.onsuccess = () => {
                resolve();
            };
            
            request.onerror = () => {
                reject(request.error);
            };
        });
    } catch (error) {
        console.error('Error clearing expenses:', error);
        throw error;
    }
}

// Get expenses by date range
async function getExpensesByDateRange(startDate, endDate) {
    try {
        await initDatabase();
        
        const transaction = db.transaction([STORE_NAME], 'readonly');
        const store = transaction.objectStore(STORE_NAME);
        const index = store.index('date');
        
        return new Promise((resolve, reject) => {
            const range = IDBKeyRange.bound(startDate, endDate);
            const request = index.getAll(range);
            
            request.onsuccess = () => {
                resolve(request.result);
            };
            
            request.onerror = () => {
                reject(request.error);
            };
        });
    } catch (error) {
        console.error('Error querying expenses by date range:', error);
        throw error;
    }
}

// Get expenses by category
async function getExpensesByCategory(category) {
    try {
        await initDatabase();
        
        const transaction = db.transaction([STORE_NAME], 'readonly');
        const store = transaction.objectStore(STORE_NAME);
        const index = store.index('category');
        
        return new Promise((resolve, reject) => {
            const request = index.getAll(category);
            
            request.onsuccess = () => {
                resolve(request.result);
            };
            
            request.onerror = () => {
                reject(request.error);
            };
        });
    } catch (error) {
        console.error('Error querying expenses by category:', error);
        throw error;
    }
}

// Get database statistics
async function getDatabaseStats() {
    try {
        await initDatabase();
        
        const expenses = await getAllExpensesFromDB();
        
        return {
            totalExpenses: expenses.length,
            totalAmount: expenses.reduce((sum, exp) => sum + (exp.amount || 0), 0),
            categories: [...new Set(expenses.map(exp => exp.category))].length,
            dateRange: expenses.length > 0 ? {
                earliest: new Date(Math.min(...expenses.map(exp => new Date(exp.dateTime || exp.date).getTime()))),
                latest: new Date(Math.max(...expenses.map(exp => new Date(exp.dateTime || exp.date).getTime())))
            } : null
        };
    } catch (error) {
        console.error('Error getting database stats:', error);
        throw error;
    }
}

// Export all expenses (for export functionality)
async function exportAllExpenses() {
    try {
        const expenses = await getAllExpensesFromDB();
        return expenses;
    } catch (error) {
        console.error('Error exporting expenses:', error);
        throw error;
    }
}

// Import expenses (for import functionality)
async function importExpensesToDB(expenses, replace = false) {
    try {
        await initDatabase();
        
        if (replace) {
            // Clear existing data first
            await clearAllExpensesFromDB();
        }
        
        const transaction = db.transaction([STORE_NAME], 'readwrite');
        const store = transaction.objectStore(STORE_NAME);
        
        const promises = expenses.map(expense => {
            return new Promise((resolve, reject) => {
                const request = store.put(expense);
                request.onsuccess = () => resolve();
                request.onerror = () => reject(request.error);
            });
        });
        
        await Promise.all(promises);
        
        return expenses.length;
    } catch (error) {
        console.error('Error importing expenses:', error);
        throw error;
    }
}

// Migration will be called from script.js during initialization

