// IndexedDB Database Manager for Expense Tracker
// Provides persistent storage with database functionality

const DB_NAME = 'ExpenseTrackerDB';
const DB_VERSION = 3; // Incremented to ensure users store is created
const STORE_NAME = 'expenses';
const USERS_STORE_NAME = 'users';

let db = null;

// Initialize the database
function initDatabase() {
    return new Promise((resolve, reject) => {
        // Close existing connection if any
        if (db) {
            db.close();
            db = null;
        }

        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onerror = () => {
            console.error('Error opening database:', request.error);
            reject(request.error);
        };

        request.onsuccess = () => {
            db = request.result;
            
            // Verify all stores exist
            if (!db.objectStoreNames.contains(USERS_STORE_NAME)) {
                console.warn('Users store missing, forcing upgrade...');
                db.close();
                db = null;
                // Force upgrade by incrementing version
                const upgradeRequest = indexedDB.open(DB_NAME, DB_VERSION + 1);
                upgradeRequest.onupgradeneeded = createStores;
                upgradeRequest.onsuccess = () => {
                    db = upgradeRequest.result;
                    resolve(db);
                };
                upgradeRequest.onerror = () => reject(upgradeRequest.error);
            } else {
                resolve(db);
            }
        };

        request.onupgradeneeded = (event) => {
            createStores(event);
        };
    });
}

// Helper function to create all stores
function createStores(event) {
    const database = event.target.result;
    
    // Create expenses object store if it doesn't exist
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
        objectStore.createIndex('userId', 'userId', { unique: false });
        
        console.log('Expenses store created with indexes');
    } else {
        // Update existing store if needed
        try {
            const transaction = event.target.transaction;
            const objectStore = transaction.objectStore(STORE_NAME);
            
            // Add userId index if it doesn't exist
            if (!objectStore.indexNames.contains('userId')) {
                objectStore.createIndex('userId', 'userId', { unique: false });
                console.log('Added userId index to expenses store');
            }
        } catch (e) {
            console.log('Could not update expenses store:', e);
        }
    }

    // Create users object store if it doesn't exist
    if (!database.objectStoreNames.contains(USERS_STORE_NAME)) {
        const userStore = database.createObjectStore(USERS_STORE_NAME, {
            keyPath: 'id',
            autoIncrement: false
        });

        // Create index for username (must be unique)
        userStore.createIndex('username', 'username', { unique: true });
        
        console.log('Users store created with indexes');
    }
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

// User Management Functions

// Save user to database
async function saveUserToDB(user) {
    try {
        await initDatabase();
        
        // Verify users store exists
        if (!db.objectStoreNames.contains(USERS_STORE_NAME)) {
            throw new Error('Users store does not exist. Please refresh the page to initialize the database.');
        }
        
        const transaction = db.transaction([USERS_STORE_NAME], 'readwrite');
        const store = transaction.objectStore(USERS_STORE_NAME);
        
        return new Promise((resolve, reject) => {
            const request = store.put(user);
            
            request.onsuccess = () => {
                resolve(request.result);
            };
            
            request.onerror = () => {
                console.error('Transaction error:', request.error);
                reject(new Error('Failed to save user: ' + request.error.message));
            };
        });
    } catch (error) {
        console.error('Error saving user:', error);
        throw error;
    }
}

// Get user by username
async function getUserByUsername(username) {
    try {
        await initDatabase();
        
        // Verify users store exists
        if (!db.objectStoreNames.contains(USERS_STORE_NAME)) {
            return null; // Store doesn't exist yet, user doesn't exist
        }
        
        const transaction = db.transaction([USERS_STORE_NAME], 'readonly');
        const store = transaction.objectStore(USERS_STORE_NAME);
        const index = store.index('username');
        
        return new Promise((resolve, reject) => {
            const request = index.get(username);
            
            request.onsuccess = () => {
                resolve(request.result);
            };
            
            request.onerror = () => {
                // If index doesn't exist or other error, return null
                console.warn('Error getting user by username:', request.error);
                resolve(null);
            };
        });
    } catch (error) {
        console.error('Error getting user:', error);
        return null;
    }
}

// Get user by ID
async function getUserById(userId) {
    try {
        await initDatabase();
        
        const transaction = db.transaction([USERS_STORE_NAME], 'readonly');
        const store = transaction.objectStore(USERS_STORE_NAME);
        
        return new Promise((resolve, reject) => {
            const request = store.get(userId);
            
            request.onsuccess = () => {
                resolve(request.result);
            };
            
            request.onerror = () => {
                reject(request.error);
            };
        });
    } catch (error) {
        console.error('Error getting user:', error);
        throw error;
    }
}

// Migration will be called from script.js during initialization

