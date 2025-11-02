// Authentication System for Expense Tracker
// Handles user registration, login, logout, and session management

// Hash password using Web Crypto API
async function hashPassword(password) {
    const encoder = new TextEncoder();
    const data = encoder.encode(password);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(byte => byte.toString(16).padStart(2, '0')).join('');
}

// Register a new user
async function registerUser(username, password) {
    try {
        // Validate input
        const trimmedUsername = username.trim();
        if (!trimmedUsername || trimmedUsername.length !== 5) {
            throw new Error('Username must be exactly 5 characters long');
        }
        
        // Validate password is exactly 4 digits
        if (!password || password.length !== 4) {
            throw new Error('Password must be exactly 4 digits');
        }
        
        // Check if password contains only numbers
        if (!/^\d+$/.test(password)) {
            throw new Error('Password must contain only numbers (0-9)');
        }

        // Check if user already exists
        const existingUser = await getUserByUsername(username);
        if (existingUser) {
            throw new Error('Username already exists. Please choose a different username.');
        }

        // Hash password
        const hashedPassword = await hashPassword(password);
        
        // Create user object
        const user = {
            id: Date.now(),
            username: username.trim(),
            password: hashedPassword,
            createdAt: new Date().toISOString()
        };

        // Save user to database
        await saveUserToDB(user);
        
        return user;
    } catch (error) {
        console.error('Registration error:', error);
        throw error;
    }
}

// Login user
async function loginUser(username, password) {
    try {
        if (!username || !password) {
            throw new Error('Please enter both username and password');
        }

        // Get user from database
        const user = await getUserByUsername(username);
        
        if (!user) {
            throw new Error('Invalid username or password');
        }

        // Hash provided password and compare
        const hashedPassword = await hashPassword(password);
        
        if (user.password !== hashedPassword) {
            throw new Error('Invalid username or password');
        }

        // Create session
        const session = {
            userId: user.id,
            username: user.username,
            loginTime: new Date().toISOString()
        };

        // Store session
        sessionStorage.setItem('currentUser', JSON.stringify(session));
        
        return session;
    } catch (error) {
        console.error('Login error:', error);
        throw error;
    }
}

// Logout user
function logoutUser() {
    sessionStorage.removeItem('currentUser');
    window.location.href = 'index.html';
}

// Get current logged-in user
function getCurrentUser() {
    const sessionData = sessionStorage.getItem('currentUser');
    if (sessionData) {
        return JSON.parse(sessionData);
    }
    return null;
}

// Check if user is logged in
function isLoggedIn() {
    return getCurrentUser() !== null;
}

// Get current user ID
function getCurrentUserId() {
    const user = getCurrentUser();
    return user ? user.userId : null;
}

// Protect routes - redirect to login if not authenticated
function requireAuth() {
    if (!isLoggedIn()) {
        // Check if we're already on login page to avoid redirect loop
        if (!window.location.pathname.includes('login.html')) {
            window.location.href = 'login.html';
        }
        return false;
    }
    return true;
}

