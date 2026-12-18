// app.js - COMPLETE VERSION WITH USER ISOLATION AND FIXED TABLES
// DEBUG: App.js loading started

console.log('app.js: Script loading started...');

// ==================== HELPER FUNCTIONS FOR NUMBER FORMATTING ====================
// Helper function to format numbers with commas (e.g., 1,000,000)
function formatNumberWithCommas(amount) {
    // Check if it's a valid number
    if (amount === undefined || amount === null || isNaN(amount)) {
        return '0.00';
    }
    
    // Format with commas and 2 decimal places
    return amount.toLocaleString('en-PK', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

// Format amount for display with PKR and commas
function formatAmount(amount) {
    const sign = amount >= 0 ? '+' : '-';
    const absAmount = Math.abs(amount);
    const formattedNumber = absAmount.toLocaleString('en-PK', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
    return `${sign} PKR ${formattedNumber}`;
}

// Format amount without sign for totals
function formatAmountPlain(amount) {
    if (amount === undefined || amount === null || isNaN(amount)) {
        return '0.00';
    }
    return amount.toLocaleString('en-PK', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

// ==================== DATE PARSER (for CSV / raw import) ====================
// RULE: DAY FIRST, ALWAYS.  03-04-2026 = 3 April 2026 (never 4 March).
// Returns DD-MM-YYYY (the app's storage format) or null if the date is invalid.
// Accepted: DD-MM-YYYY, DD/MM/YYYY, DD.MM.YYYY, D-M-YY, YYYY-MM-DD (ISO), 15 Jun 2024,
// 20240615, Excel serial numbers, and any of these followed by a time.
function normalizeImportDate(raw) {
    if (raw === null || raw === undefined) return null;
    let s = String(raw).trim().replace(/^["']+|["']+$/g, '').trim();
    if (!s) return null;

    const MONTHS = { jan:1, feb:2, mar:3, apr:4, may:5, jun:6, jul:7, aug:8, sep:9, oct:10, nov:11, dec:12 };
    let d, mo, y, m;

    // Excel serial date (e.g. 45458)
    if (/^\d{5}(\.\d+)?$/.test(s)) {
        const n = Math.floor(parseFloat(s));
        if (n > 20000 && n < 80000) {
            const dt = new Date(Date.UTC(1899, 11, 30) + n * 86400000);
            d = dt.getUTCDate(); mo = dt.getUTCMonth() + 1; y = dt.getUTCFullYear();
        }
    }

    if (y === undefined) {
        // strip trailing time part
        s = s.replace(/[T\s]\d{1,2}:\d{2}(:\d{2})?(\.\d+)?\s*(Z|[+-]\d{2}:?\d{2})?\s*(AM|PM)?$/i, '').trim();

        if ((m = s.match(/^(\d{1,2})(?:st|nd|rd|th)?[\s\-\/\.,]+([A-Za-z]{3,9})\.?[\s\-\/\.,]+(\d{2,4})$/))) {
            d = +m[1]; mo = MONTHS[m[2].slice(0, 3).toLowerCase()]; y = +m[3];          // 15 Jun 2024
        } else if ((m = s.match(/^([A-Za-z]{3,9})\.?[\s\-\/\.,]+(\d{1,2})(?:st|nd|rd|th)?[\s\-\/\.,]+(\d{2,4})$/))) {
            mo = MONTHS[m[1].slice(0, 3).toLowerCase()]; d = +m[2]; y = +m[3];          // Jun 15, 2024
        } else if ((m = s.match(/^(\d{4})[\-\/\.\s](\d{1,2})[\-\/\.\s](\d{1,2})$/))) {
            y = +m[1]; mo = +m[2]; d = +m[3];                                            // YYYY-MM-DD
        } else if ((m = s.match(/^(\d{1,2})[\-\/\.\s](\d{1,2})[\-\/\.\s](\d{2,4})$/))) {
            d = +m[1]; mo = +m[2]; y = +m[3];                                            // DD-MM-YYYY (day first, always)
        } else if (/^\d{8}$/.test(s)) {
            if (/^(19|20)/.test(s)) { y = +s.slice(0, 4); mo = +s.slice(4, 6); d = +s.slice(6, 8); }  // YYYYMMDD
            else { d = +s.slice(0, 2); mo = +s.slice(2, 4); y = +s.slice(4, 8); }                    // DDMMYYYY
        } else {
            return null;
        }
    }

    if (y < 100) y += (y >= 70 ? 1900 : 2000);
    if (!mo || mo < 1 || mo > 12 || !d || d < 1 || y < 1900 || y > 2200) return null;
    if (d > new Date(y, mo, 0).getDate()) return null;

    return `${String(d).padStart(2, '0')}-${String(mo).padStart(2, '0')}-${y}`;
}

// ID column in exports: the unique part only (no "_userId"). Import adds the logged-in user's id back.
function exportId(id) {
    const s = String(id || '');
    const u = s.lastIndexOf('_');
    return u > 0 ? s.slice(0, u) : s;
}

// Date text used in EVERY export: 14-Jun-2026. Month is a name, so nobody (and no Excel language setting) can mix up day and month.
// The importer reads this format back correctly.
function exportDate(d) {
    const MN = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
    if (!d) return "";
    const p = String(d).split("-");
    if (p.length !== 3) return String(d);
    let day, mo, y;
    if (p[0].length === 4) { y = p[0]; mo = +p[1]; day = p[2]; } else { day = p[0]; mo = +p[1]; y = p[2]; }
    return mo >= 1 && mo <= 12 ? `${String(day).padStart(2, "0")}-${MN[mo - 1]}-${y}` : String(d);
}

// ==================== HELPER FUNCTION FOR DATE PARSING ====================
function parseDateString(dateStr) {
    if (!dateStr) return new Date(0);
    
    // Check if date is in DD-MM-YYYY format
    if (dateStr.includes('-')) {
        const parts = dateStr.split('-');
        if (parts[0].length === 4) {
            // YYYY-MM-DD format
            return new Date(dateStr);
        } else if (parts[0].length === 2 && parts[1].length === 2 && parts[2].length === 4) {
            // DD-MM-YYYY format
            return new Date(`${parts[2]}-${parts[1]}-${parts[0]}`);
        }
    }
    return new Date(dateStr);
}

// ==================== GLOBAL VARIABLES ====================
const pages = document.querySelectorAll(".page");
let heads = {};
let tempEntries = [];
let isEditing = false;
let editingEntryId = null;
let authToken = null;
let currentUser = null;

// ==================== DEBUG LOGGING ====================
console.log("=== APP INITIALIZATION ===");

// ==================== HELPER FUNCTION TO GET USER ID ====================
function getCurrentUserId() {
    // Always get fresh from currentUser object
    if (currentUser && currentUser.id) {
        return currentUser.id;
    }
    
    // Fallback to localStorage
    const userStr = localStorage.getItem('auth_user');
    if (userStr) {
        try {
            const user = JSON.parse(userStr);
            return user.id || null;
        } catch (e) {
            console.error("Error parsing user data:", e);
        }
    }
    
    console.error("No user ID found");
    return null;
}

// ==================== BASE61 ID GENERATION ====================
class Base61 {
    static characters = '123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
    
    static encode(num) {
        if (num === 0) return this.characters[0];
        let result = '';
        const base = this.characters.length;
        while (num > 0) {
            const remainder = num % base;
            result = this.characters[remainder] + result;
            num = Math.floor(num / base);
        }
        return result;
    }
    
    static random(length) {
        let result = '';
        const charsLength = this.characters.length;
        for (let i = 0; i < length; i++) {
            const randomIndex = Math.floor(Math.random() * charsLength);
            result += this.characters[randomIndex];
        }
        return result;
    }
    
    static getTimestampString(date = new Date()) {
        const year = date.getFullYear().toString();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        const hours = String(date.getHours()).padStart(2, '0');
        const minutes = String(date.getMinutes()).padStart(2, '0');
        const seconds = String(date.getSeconds()).padStart(2, '0');
        const tenths = String(Math.floor(date.getMilliseconds() / 100)).padStart(1, '0');
        return year + month + day + hours + minutes + seconds + tenths;
    }
    
    static timestampToBase61(timestampStr) {
        const num = parseInt(timestampStr, 10);
        return this.encode(num);
    }
    
    static generateBase61Timestamp(date = new Date()) {
        const timestampStr = this.getTimestampString(date);
        return this.timestampToBase61(timestampStr);
    }
    
    static generateEntryId(userId) {
        if (!userId) {
            console.error("Cannot generate entry ID: No user ID");
            return 'temp_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
        }
        const timestampBase61 = this.generateBase61Timestamp();
        const randomPart = this.random(5);
        return timestampBase61 + randomPart + '_' + userId;
    }
}

// ==================== INITIALIZATION ON LOAD ====================
document.addEventListener("DOMContentLoaded", async function() {
    console.log("🔄 DOM fully loaded, initializing app...");
    
    try {
        // Setup event listeners first
        setupEventListeners();
        
        // Set today's date
        const today = new Date().toISOString().split("T")[0];
        const dateInput = document.getElementById("date");
        if (dateInput) dateInput.value = today;
        
        // Add cancel edit button if not exists
        const entryForm = document.querySelector("#entry .entry-form .button-group");
        if (entryForm && !document.getElementById("cancelEditBtn")) {
            const cancelBtn = document.createElement("button");
            cancelBtn.id = "cancelEditBtn";
            cancelBtn.className = "secondary-btn";
            cancelBtn.textContent = "❌ Cancel Edit";
            cancelBtn.style.display = "none";
            cancelBtn.onclick = cancelEdit;
            entryForm.appendChild(cancelBtn);
        }
        
        // Initialize dropdowns
        updateAllDropdowns();
        
        // Check authentication
        await checkAuth();
        
    } catch (error) {
        console.error("❌ Error in initialization:", error);
        showAuthScreen();
    }
});

// ==================== SETUP EVENT LISTENERS ====================
function setupEventListeners() {
    console.log("✅ Event listeners setup");
}

// ==================== DATABASE INITIALIZATION ====================
async function initUserDatabase() {
    // Get user ID using helper function
    const userId = getCurrentUserId();
    if (!userId) {
        console.error("Cannot initialize database: No user ID");
        return false;
    }
    
    try {
        console.log("Initializing database for user:", userId);
        
        // Set the user ID for database API
        if (typeof window.dbAPI?.setCurrentUserId === 'function') {
            window.dbAPI.setCurrentUserId(userId);
        }
        
        if (typeof window.dbAPI?.initDatabaseForUser === 'function') {
            await window.dbAPI.initDatabaseForUser(userId);
            console.log("✅ Database initialized for user:", userId);
            return true;
        } else if (typeof window.dbAPI?.openUserDatabase === 'function') {
            // Fallback to openUserDatabase if initDatabaseForUser doesn't exist
            await window.dbAPI.openUserDatabase();
            console.log("✅ Using fallback database setup for user:", userId);
            return true;
        } else {
            console.error("❌ Database API not available");
            return false;
        }
    } catch (error) {
        console.error("❌ Database initialization failed:", error);
        return false;
    }
}

// ==================== SESSION EXPIRY HANDLING ====================
// When the login token expires (server returns 401/403), we DO NOT logout() because logout
// deletes the local database. Instead we keep all local data and ask for the password again.
let sessionExpiredShown = false;

function getTokenExpiryMs(token) {
    // Works if the token is a JWT (header.payload.signature). Returns null otherwise.
    try {
        const part = token.split('.')[1];
        const json = atob(part.replace(/-/g, '+').replace(/_/g, '/'));
        const payload = JSON.parse(json);
        return payload.exp ? payload.exp * 1000 : null;
    } catch (e) {
        return null;
    }
}

function checkTokenExpiry() {
    if (!authToken) return;
    const exp = getTokenExpiryMs(authToken);
    if (exp && exp <= Date.now()) {
        console.warn("⏰ Saved login token has expired");
        handleSessionExpired(true);
    }
}

// fetch() wrapper: adds the token and handles expired sessions in one place
async function authFetch(url, options = {}) {
    const headers = Object.assign({}, options.headers || {}, {
        "Authorization": `Bearer ${authToken}`
    });
    const response = await fetch(url, Object.assign({}, options, { headers }));
    if (response.status === 401 || response.status === 403) {
        handleSessionExpired(false);
        throw new Error("SESSION_EXPIRED");
    }
    return response;
}

function handleSessionExpired(startup) {
    if (sessionExpiredShown) return;
    sessionExpiredShown = true;
    
    // Keep auth_user + local IndexedDB so no data is lost. The old token also STAYS in localStorage:
    // if it were removed, a restart (or checkAuth running just now) would show the main login page instead of the app.
    // An expired token is harmless, because the app shows the "Session expired" box again and a new login replaces it.
    authToken = null;
    
    const email = (currentUser && currentUser.email) || "";
    const modal = document.createElement("div");
    modal.id = "sessionExpiredModal";
    modal.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:10000;display:flex;align-items:center;justify-content:center;padding:15px;";
    modal.innerHTML = `
        <div style="background:white;border-radius:12px;padding:22px;width:100%;max-width:380px;box-shadow:0 10px 40px rgba(0,0,0,0.4);">
            <h3 style="margin:0 0 8px 0;">🔒 Session expired</h3>
            <p style="margin:0 0 12px 0;color:#555;font-size:0.9em;">
                Your cloud login has expired. Please login again to sync.<br>
                <strong>Your data on this phone is safe</strong> - nothing was deleted.
            </p>
            <input type="email" id="reloginEmail" value="${email.replace(/"/g, '&quot;')}" readonly
                   style="width:100%;margin-bottom:8px;padding:10px;box-sizing:border-box;background:#f3f3f3;">
            <input type="password" id="reloginPassword" placeholder="Password"
                   style="width:100%;margin-bottom:8px;padding:10px;box-sizing:border-box;">
            <p id="reloginError" style="color:#c62828;margin:0 0 8px 0;font-size:0.9em;min-height:1em;"></p>
            <div style="display:flex;gap:10px;">
                <button onclick="reloginAfterExpiry()" class="primary-btn" style="flex:1;padding:10px;">Login</button>
                <button onclick="dismissSessionExpired()" class="secondary-btn" style="flex:1;padding:10px;">Continue offline</button>
            </div>
        </div>`;
    document.body.appendChild(modal);
    setTimeout(() => { const p = document.getElementById("reloginPassword"); if (p) p.focus(); }, 100);
}

function dismissSessionExpired() {
    const modal = document.getElementById("sessionExpiredModal");
    if (modal) modal.remove();
    // allow the prompt to appear again on the next sync attempt
    sessionExpiredShown = false;
}

async function reloginAfterExpiry() {
    const errEl = document.getElementById("reloginError");
    const email = document.getElementById("reloginEmail").value.trim();
    const password = document.getElementById("reloginPassword").value;
    if (!password) { if (errEl) errEl.textContent = "Please enter your password"; return; }
    if (errEl) errEl.textContent = "Logging in...";
    
    try {
        const response = await fetch('/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        const result = await response.json();
        
        if (!(result.success && result.token && result.user)) {
            if (errEl) errEl.textContent = result.message || "Login failed. Check your password.";
            return;
        }
        // Safety: must be the same account, otherwise local data would not match
        if (currentUser && result.user.id !== currentUser.id) {
            if (errEl) errEl.textContent = "Different account. Use the same account as before.";
            return;
        }
        
        authToken = result.token;
        currentUser = result.user;
        localStorage.setItem("auth_token", result.token);
        localStorage.setItem("auth_user", JSON.stringify(result.user));
        
        dismissSessionExpired();
        
        // If the main login page is showing (it started before this login), go straight into the app
        const authScreen = document.getElementById("authScreen");
        if (authScreen && authScreen.style.display !== "none") {
            await checkAuth();
        }
        alert("✅ Logged in again. You can sync now.");
    } catch (error) {
        if (errEl) errEl.textContent = `Login failed: ${error.message}. Check your internet connection.`;
    }
}

window.reloginAfterExpiry = reloginAfterExpiry;
window.dismissSessionExpired = dismissSessionExpired;

// ==================== AUTHENTICATION FUNCTIONS ====================
async function checkAuth() {
    console.log('🔐 Checking authentication...');
    
    // Load from localStorage
    authToken = localStorage.getItem('auth_token');
    const userStr = localStorage.getItem('auth_user');
    
    if (userStr) {
        try {
            currentUser = JSON.parse(userStr);
            console.log("✅ Found user in localStorage:", currentUser.email);
        } catch (e) {
            console.error("❌ Error parsing user data:", e);
        }
    }
    
    const userId = getCurrentUserId();
    console.log({ 
        authToken: !!authToken, 
        currentUser: !!currentUser, 
        userId 
    });
    
    if (authToken && currentUser && userId) {
        console.log("✅ User authenticated:", currentUser.email);
        
        // Initialize database for this user FIRST
        const dbInitialized = await initUserDatabase();
        
        if (!dbInitialized) {
            console.error("Failed to initialize database. Showing auth screen.");
            showAuthScreen();
            return;
        }
        
        // Database ready, show app
        document.getElementById("authScreen").style.display = "none";
        document.getElementById("appScreen").style.display = "block";
        document.getElementById("userName").textContent = currentUser.email || currentUser.name || "User";
        document.getElementById("settingsUserEmail").textContent = currentUser.email;
        
        // Initialize user-specific data
        await initUserData();
        initApp();
        
        // Redirect to home page
        showPage('home');
        
        // If the saved token has expired, ask for the password (local data stays)
        checkTokenExpiry();
    } else {
        console.log("❌ No valid authentication found");
        showAuthScreen();
    }
}

function showAuthScreen() {
    console.log("Showing auth screen");
    document.getElementById("authScreen").style.display = "block";
    document.getElementById("appScreen").style.display = "none";
    
    // Clear any error messages
    const errorEl = document.getElementById("authError");
    if (errorEl) errorEl.textContent = "";
    
    const statusEl = document.getElementById("authStatus");
    if (statusEl) statusEl.textContent = "";
}

async function login() {
    const emailField = document.getElementById("authEmail");
    const passwordField = document.getElementById("authPassword");
    
    if (!emailField || !passwordField) {
        console.error("❌ Could not find email or password input fields");
        const errorEl = document.getElementById("authError");
        if (errorEl) errorEl.textContent = "System error: Input fields not found";
        return;
    }
    
    const email = emailField.value.trim();
    const password = passwordField.value;
    const errorEl = document.getElementById("authError");
    const statusEl = document.getElementById("authStatus");
    
    console.log("📧 Email entered:", email);
    console.log("🔑 Password entered (length):", password.length);
    
    if (!email || !password) {
        if (errorEl) errorEl.textContent = "Please enter both email and password";
        return;
    }
    
    if (errorEl) errorEl.textContent = "";
    if (statusEl) statusEl.textContent = "Logging in...";
    
    console.log("🔐 Attempting login for:", email);
    
    try {
        const response = await fetch('/api/login', {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            body: JSON.stringify({ email, password })
        });
        
        console.log("📥 Login response status:", response.status);
        
        const responseText = await response.text();
        console.log("📥 Login response text:", responseText);
        
        let result;
        try {
            result = JSON.parse(responseText);
        } catch (parseError) {
            console.error("❌ JSON parse error:", parseError);
            if (errorEl) errorEl.textContent = "Invalid server response";
            if (statusEl) statusEl.textContent = "";
            return;
        }
        
        if (result.success && result.token && result.user) {
            authToken = result.token;
            currentUser = result.user;
            
            console.log("✅ Login successful, setting localStorage:", {
                userId: currentUser.id,
                userEmail: currentUser.email
            });
            
            localStorage.setItem("auth_token", result.token);
            localStorage.setItem("auth_user", JSON.stringify(result.user));
            
            if (statusEl) statusEl.textContent = "✅ Login successful! Loading app...";
            
            // Clear only shared localStorage, not user-specific IndexedDB
            clearOtherUserData();
            
            // Call checkAuth which will handle database initialization
            setTimeout(() => {
                checkAuth();
            }, 500);
            
        } else {
            if (errorEl) errorEl.textContent = result.message || "Login failed. Please check your credentials.";
            if (statusEl) statusEl.textContent = "";
        }
    } catch (error) {
        console.error("❌ Login error:", error);
        if (errorEl) errorEl.textContent = `Login failed: ${error.message}. Please check your network connection.`;
        if (statusEl) statusEl.textContent = "";
    }
}

async function register() {
    const emailField = document.getElementById("authEmail");
    const passwordField = document.getElementById("authPassword");
    
    if (!emailField || !passwordField) {
        console.error("❌ Could not find email or password input fields");
        const errorEl = document.getElementById("authError");
        if (errorEl) errorEl.textContent = "System error: Input fields not found";
        return;
    }
    
    const email = emailField.value.trim();
    const password = passwordField.value;
    const errorEl = document.getElementById("authError");
    const statusEl = document.getElementById("authStatus");
    
    if (!email || !password) {
        if (errorEl) errorEl.textContent = "Please enter both email and password";
        return;
    }
    
    if (password.length < 6) {
        if (errorEl) errorEl.textContent = "Password must be at least 6 characters";
        return;
    }
    
    if (errorEl) errorEl.textContent = "";
    if (statusEl) statusEl.textContent = "Registering...";
    
    console.log("📝 Attempting registration for:", email);
    
    try {
        const response = await fetch('/api/register', {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            body: JSON.stringify({ 
                email, 
                password,
                name: email.split("@")[0]
            })
        });
        
        console.log("📥 Register response status:", response.status);
        
        const responseText = await response.text();
        console.log("📥 Register response text:", responseText);
        
        let result;
        try {
            result = JSON.parse(responseText);
        } catch (parseError) {
            console.error("❌ JSON parse error:", parseError);
            if (errorEl) errorEl.textContent = "Invalid server response";
            if (statusEl) statusEl.textContent = "";
            return;
        }
        
        if (result.success && result.token && result.user) {
            authToken = result.token;
            currentUser = result.user;
            
            console.log("✅ Registration successful, setting localStorage");
            
            localStorage.setItem("auth_token", result.token);
            localStorage.setItem("auth_user", JSON.stringify(result.user));
            
            if (statusEl) statusEl.textContent = "✅ Registration successful! Loading app...";
            
            // Clear only shared localStorage, not user-specific IndexedDB
            clearOtherUserData();
            
            // Call checkAuth which will handle database initialization
            setTimeout(() => {
                checkAuth();
            }, 500);
            
        } else {
            if (errorEl) errorEl.textContent = result.message || "Registration failed. User may already exist.";
            if (statusEl) statusEl.textContent = "";
        }
    } catch (error) {
        console.error("❌ Registration error:", error);
        if (errorEl) errorEl.textContent = `Registration failed: ${error.message}`;
        if (statusEl) statusEl.textContent = "";
    }
}

function logout() {
    if (confirm("Are you sure you want to logout?")) {
        const currentUserId = getCurrentUserId();
        
        if (typeof window.dbAPI?.closeDatabase === 'function') {
            window.dbAPI.closeDatabase();
        }
        
        // Clear the current user's IndexedDB database
        if (currentUserId) {
            const dbName = `AccountsDiaryDB_${currentUserId}`;
            console.log(`Deleting current user database on logout: ${dbName}`);
            
            try {
                const deleteRequest = indexedDB.deleteDatabase(dbName);
                deleteRequest.onsuccess = () => {
                    console.log(`✅ Deleted current user database on logout: ${dbName}`);
                };
                deleteRequest.onerror = (error) => {
                    console.error(`❌ Failed to delete database ${dbName}:`, error);
                };
                deleteRequest.onblocked = () => {
                    console.warn(`Database ${dbName} is blocked. Trying again...`);
                    setTimeout(() => {
                        indexedDB.deleteDatabase(dbName);
                    }, 500);
                };
            } catch (error) {
                console.error("Error deleting database on logout:", error);
            }
        }
        
        // Also clear any heads data from localStorage
        if (currentUserId) {
            const userHeadsKey = `heads_${currentUserId}`;
            if (localStorage.getItem(userHeadsKey)) {
                localStorage.removeItem(userHeadsKey);
                console.log(`Removed heads data for user: ${currentUserId}`);
            }
        }
        
        // Budgets are stored on the phone too - remove them so the next user never sees them
        if (currentUserId) {
            localStorage.removeItem(`budgets_${currentUserId}`);
            localStorage.removeItem(`budgets_pending_${currentUserId}`);
            if (window.clearProofStore) window.clearProofStore(currentUserId);
        }
        
        localStorage.removeItem("auth_token");
        localStorage.removeItem("auth_user");
        
        // Clear global variables
        authToken = null;
        currentUser = null;
        heads = {};
        tempEntries = [];
        isEditing = false;
        editingEntryId = null;
        
        showAuthScreen();
        
        // Force a page reload to ensure clean state
        setTimeout(() => {
            console.log("Reloading page for clean logout...");
            window.location.reload();
        }, 1000);
    }
}

function clearOtherUserData() {
    const userId = getCurrentUserId();
    if (!userId) {
        console.error("Cannot clear other user data: No user ID");
        return;
    }
    
    console.log("🧹 Clearing other user data for user:", userId);
    
    // Clear previous user's IndexedDB data - MORE AGGRESSIVE APPROACH
    clearAllOtherUsersDatabases(userId);
    
    // Only clear shared localStorage that doesn't belong to current user
    // Keep auth_token and auth_user for current user
    const allKeys = Object.keys(localStorage);
    allKeys.forEach(key => {
        if (!key.includes(userId) && 
            !key.startsWith('heads_') &&
            key !== 'auth_token' && 
            key !== 'auth_user') {
            localStorage.removeItem(key);
        }
    });
    
    console.log("✅ Other user data cleared successfully");
}

// More aggressive function to clear all other users' databases
async function clearAllOtherUsersDatabases(currentUserId) {
    try {
        console.log("🔍 Looking for IndexedDB databases to clear...");
        
        // Get all databases that might exist
        const allDatabases = await getAllPossibleDatabases();
        
        // Filter out current user's database
        const currentUserDB = `AccountsDiaryDB_${currentUserId}`;
        const otherUserDBs = allDatabases.filter(dbName => 
            dbName !== currentUserDB
        );
        
        console.log(`Found ${otherUserDBs.length} other databases to clear:`, otherUserDBs);
        
        // Try to close any open database connection first
        if (window.dbAPI?.closeDatabase) {
            window.dbAPI.closeDatabase();
        }
        
        // Clear localStorage tracking of other users
        clearOtherUsersFromLocalStorage(currentUserId);
        
        // Try to delete each database
        for (const dbName of otherUserDBs) {
            try {
                const result = await tryDeleteDatabase(dbName);
                if (result) {
                    console.log(`✅ Deleted database: ${dbName}`);
                }
            } catch (error) {
                console.error(`❌ Failed to delete database ${dbName}:`, error);
            }
        }
        
        // Also clear any residual localStorage entries
        clearResidualLocalStorage(currentUserId);
        
        console.log("✅ Other users' databases cleared");
        
    } catch (error) {
        console.error("❌ Error clearing other users' databases:", error);
    }
}

// Try multiple methods to get database names
async function getAllPossibleDatabases() {
    const databases = [];
    
    // Method 1: Use indexedDB.databases() if available
    try {
        if (window.indexedDB && window.indexedDB.databases) {
            const dbList = await window.indexedDB.databases();
            dbList.forEach(db => {
                if (db.name && db.name.startsWith('AccountsDiaryDB_')) {
                    databases.push(db.name);
                }
            });
        }
    } catch (error) {
        console.log("Method 1 (indexedDB.databases) failed:", error.message);
    }
    
    // Method 2: Check localStorage for known user IDs
    try {
        // Get all user IDs from localStorage
        const allKeys = Object.keys(localStorage);
        const potentialUserIds = [];
        
        // Look for auth_user entries
        allKeys.forEach(key => {
            if (key === 'auth_user') {
                try {
                    const userData = JSON.parse(localStorage.getItem(key));
                    if (userData && userData.id) {
                        potentialUserIds.push(userData.id);
                    }
                } catch (e) {
                    console.error("Error parsing auth_user:", e);
                }
            }
        });
        
        // Create database names for these user IDs
        potentialUserIds.forEach(userId => {
            const dbName = `AccountsDiaryDB_${userId}`;
            if (!databases.includes(dbName)) {
                databases.push(dbName);
            }
        });
    } catch (error) {
        console.log("Method 2 (localStorage scan) failed:", error.message);
    }
    
    // Method 3: Try common database names
    try {
        // Try to open and close databases to see which ones exist
        const commonSuffixes = ['pUqxbButo4', 'pUqxWta4Kz'];
        commonSuffixes.forEach(userId => {
            const dbName = `AccountsDiaryDB_${userId}`;
            if (!databases.includes(dbName)) {
                databases.push(dbName);
            }
        });
    } catch (error) {
        console.log("Method 3 (common names) failed:", error.message);
    }
    
    return [...new Set(databases)];
}

// Try to delete a database with retry logic
function tryDeleteDatabase(dbName) {
    return new Promise((resolve, reject) => {
        let attempts = 0;
        const maxAttempts = 3;
        
        const attemptDelete = () => {
            attempts++;
            
            try {
                const deleteRequest = indexedDB.deleteDatabase(dbName);
                
                deleteRequest.onsuccess = () => {
                    console.log(`Successfully deleted database: ${dbName}`);
                    resolve(true);
                };
                
                deleteRequest.onerror = (error) => {
                    console.error(`Error deleting database ${dbName} (attempt ${attempts}):`, error);
                    
                    if (attempts < maxAttempts) {
                        setTimeout(() => {
                            attemptDelete();
                        }, 500);
                    } else {
                        resolve(false);
                    }
                };
                
                deleteRequest.onblocked = () => {
                    console.warn(`Database ${dbName} is blocked. Trying to close connections...`);
                    
                    if (window.dbAPI?.closeDatabase) {
                        window.dbAPI.closeDatabase();
                    }
                    
                    setTimeout(() => {
                        if (attempts < maxAttempts) {
                            attemptDelete();
                        } else {
                            console.error(`Database ${dbName} could not be deleted due to being blocked`);
                            resolve(false);
                        }
                    }, 1000);
                };
            } catch (error) {
                console.error(`Exception deleting database ${dbName}:`, error);
                resolve(false);
            }
        };
        
        attemptDelete();
    });
}

// Clear other users from localStorage
function clearOtherUsersFromLocalStorage(currentUserId) {
    const allKeys = Object.keys(localStorage);
    
    allKeys.forEach(key => {
        if (key.startsWith('heads_') || key.includes('_sync') || key.includes('_last')) {
            let belongsToOtherUser = false;
            
            const patterns = [
                'pUqxbButo4',
                'pUqxWta4Kz'
            ];
            
            patterns.forEach(userId => {
                if (userId !== currentUserId && key.includes(userId)) {
                    belongsToOtherUser = true;
                }
            });
            
            if (belongsToOtherUser) {
                console.log(`Removing localStorage key: ${key}`);
                localStorage.removeItem(key);
            }
        }
    });
}

// Clear residual localStorage entries
function clearResidualLocalStorage(currentUserId) {
    const residualKeys = [
        'sync_timestamp',
        'last_sync',
        'sync_errors',
        'offline_entries'
    ];
    
    residualKeys.forEach(key => {
        if (localStorage.getItem(key)) {
            console.log(`Clearing residual key: ${key}`);
            localStorage.removeItem(key);
        }
    });
}

// ==================== USER-SPECIFIC DATA MANAGEMENT ====================
async function initUserData() {
    const userId = getCurrentUserId();
    if (!userId) {
        console.error("Cannot init user data: No user ID");
        return;
    }
    
    if (typeof window.dbAPI?.getUserHeads === 'function') {
        heads = await window.dbAPI.getUserHeads();
        console.log("✅ Loaded user heads from IndexedDB for user:", userId);
    } else {
        const userHeadsKey = `heads_${userId}`;
        const storedHeads = localStorage.getItem(userHeadsKey);
        if (storedHeads) {
            heads = JSON.parse(storedHeads);
            console.log("⚠️ Loaded user heads from localStorage (fallback) for user:", userId);
        } else {
            heads = {};
            console.log("ℹ️ No existing heads found for user:", userId);
        }
    }
    
    await preloadCategoriesFromEntries();
}

async function saveUserHeads() {
    const userId = getCurrentUserId();
    if (!userId) {
        console.error("Cannot save heads: No user ID");
        return;
    }
    
    if (typeof window.dbAPI?.saveUserHeads === 'function') {
        await window.dbAPI.saveUserHeads(heads);
        console.log("✅ Saved user heads to IndexedDB for user:", userId);
    } else {
        const userHeadsKey = `heads_${userId}`;
        localStorage.setItem(userHeadsKey, JSON.stringify(heads));
        console.log("⚠️ Saved user heads to localStorage (fallback) for user:", userId);
    }
}

async function preloadCategoriesFromEntries() {
    const userId = getCurrentUserId();
    if (!userId) {
        console.error("Cannot preload categories: No user ID");
        return;
    }
    
    if (!window.dbAPI) {
        console.error("Database API not available");
        return;
    }
    
    getAllEntries(userEntries => {
        userEntries.forEach(entry => {
            if (entry.main && !heads[entry.main]) {
                heads[entry.main] = [];
            }
            if (entry.main && entry.sub && heads[entry.main]) {
                if (!heads[entry.main].includes(entry.sub)) {
                    heads[entry.main].push(entry.sub);
                }
            }
        });
        
        saveUserHeads();
        updateAllDropdowns();
    });
}

function generateEntryId() {
    const userId = getCurrentUserId();
    if (!userId) {
        console.error("No user ID available for entry generation");
        return 'temp_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }
    return Base61.generateEntryId(userId);
}

// ==================== INITIALIZATION ====================
function initApp() {
    const userId = getCurrentUserId();
    console.log("🚀 Initializing app for user:", currentUser?.email, "ID:", userId);
    
    updateAllDropdowns();
    calcTotal();
    loadSaved();
    updateSettingsUI();
    updateSyncStatus();
    testAPI();
    
    setupEntryScroll();
}

async function testAPI() {
    console.log("🔌 Testing API connection...");
    try {
        const response = await fetch("/api/health");
        const data = await response.json();
        console.log("📊 API Health status:", data);
        
        const statusElement = document.getElementById("cloudSyncStatus");
        if (statusElement) {
            if (data.success) {
                statusElement.innerHTML = `
                    <div class="status-indicator status-connected">
                        ✅ Cloud Sync: Connected
                    </div>
                `;
            } else {
                statusElement.innerHTML = `
                    <div class="status-indicator status-disconnected">
                        ❌ Cloud Sync: Failed - ${data.message}
                    </div>
                `;
            }
        }
        return data.success;
    } catch (error) {
        console.error("❌ API test failed:", error);
        const statusElement = document.getElementById("cloudSyncStatus");
        if (statusElement) {
            statusElement.innerHTML = `
                <div class="status-indicator status-disconnected">
                    ❌ Cloud Sync: Connection failed
                </div>
            `;
        }
        return false;
    }
}

// ==================== DATABASE WRAPPER FUNCTIONS ====================
function getAllEntries(callback) {
    if (typeof window.dbAPI?.getAllEntries === 'function') {
        window.dbAPI.getAllEntries(callback);
    } else {
        console.error("getAllEntries not available in dbAPI");
        callback([]);
    }
}

function saveEntry(entry) {
    if (typeof window.dbAPI?.saveEntry === 'function') {
        return window.dbAPI.saveEntry(entry);
    } else {
        console.error("saveEntry not available in dbAPI");
        return Promise.reject(new Error("Database not available"));
    }
}

function getEntriesNeedingSync() {
    if (typeof window.dbAPI?.getEntriesNeedingSync === 'function') {
        return window.dbAPI.getEntriesNeedingSync();
    } else {
        console.error("getEntriesNeedingSync not available in dbAPI");
        return Promise.resolve([]);
    }
}

function markAsSynced(entryIds) {
    if (typeof window.dbAPI?.markAsSynced === 'function') {
        return window.dbAPI.markAsSynced(entryIds);
    } else {
        console.error("markAsSynced not available in dbAPI");
        return Promise.resolve({ updatedCount: 0, errors: [] });
    }
}

function getUserEntries(callback) {
    getAllEntries(callback);
}

// ==================== TEMPORARY ENTRIES RENDER ====================
function renderTemp() {
    try {
        const tempList = document.getElementById("tempList");
        if (!tempList) return;
        
        tempList.innerHTML = "";
        
        if (tempEntries.length === 0) {
            tempList.innerHTML = '<div class="no-entries">No temporary entries</div>';
            return;
        }
        
        const tableContainer = document.createElement("div");
        tableContainer.className = "table-container";
        tableContainer.style.height = "300px";
        tableContainer.style.maxHeight = "300px";
        tableContainer.style.overflowY = "auto";
        tableContainer.style.overflowX = "auto";
        tableContainer.style.border = "1px solid #e0e0e0";
        tableContainer.style.borderRadius = "8px";
        tableContainer.style.backgroundColor = "white";
        
        const table = document.createElement("table");
        table.className = "fixed-table";
        table.style.minWidth = "800px";
        table.style.width = "100%";
        table.style.borderCollapse = "collapse";
        
        const thead = document.createElement("thead");
        thead.style.position = "sticky";
        thead.style.top = "0";
        thead.style.zIndex = "10";
        thead.innerHTML = `
            <tr>
                <th style="width: 110px; min-width: 110px;">Date</th>
                <th style="width: 130px; min-width: 130px;">Main Category</th>
                <th style="width: 130px; min-width: 130px;">Sub Category</th>
                <th style="min-width: 200px;">Description</th>
                <th style="width: 130px; min-width: 130px;">Amount</th>
                <th style="width: 110px; min-width: 110px;">Actions</th>
            </tr>
        `;
        
        table.appendChild(thead);
        
        const tbody = document.createElement("tbody");
        
        tempEntries.forEach((entry, index) => {
            const row = document.createElement("tr");
            row.className = entry.amount < 0 ? "expense-row" : "income-row";
            
            row.innerHTML = `
                <td>${entry.date}</td>
                <td>${entry.main}</td>
                <td>${entry.sub}</td>
                <td style="word-wrap: break-word; white-space: normal;">${entry.desc}</td>
                <td class="${entry.amount < 0 ? 'amount-negative' : 'amount-positive'}">
                    ${entry.amount < 0 ? "-" : "+"}PKR ${formatAmountPlain(Math.abs(entry.amount))}
                </td>
                <td style="text-align: center;">
                    <button onclick="editTemp(${index})" class="small-btn edit-btn">✏️</button>
                    <button onclick="deleteTemp(${index})" class="small-btn danger-btn">🗑️</button>
                </td>
            `;
            
            tbody.appendChild(row);
        });
        
        table.appendChild(tbody);
        tableContainer.appendChild(table);
        tempList.appendChild(tableContainer);
        
    } catch (error) {
        console.error("❌ Error in renderTemp:", error);
        const tempList = document.getElementById("tempList");
        if (tempList) {
            tempList.innerHTML = '<div class="no-entries" style="color: #f44336;">Error displaying temporary entries</div>';
        }
    }
}

// ==================== CSV IMPORT/EXPORT ====================
function exportToCSV() {
    getUserEntries(entries => {
        const activeEntries = entries.filter(e => e.syncRemarks !== "deleted");
        
        if (activeEntries.length === 0) {
            alert("No entries to export");
            return;
        }
        
        let csv = "ID,Date,Description,Main Category,Sub Category,Amount,Type,Sync Status\n";
        activeEntries.forEach(e => {
            const type = e.amount >= 0 ? "Income" : "Expense";
            const syncStatus = e.synced ? (e.syncRemarks === "edited" ? "Edited" : "Synced") : "Pending";
            const formattedDate = exportDate(e.date);
            csv += `"${exportId(e.id)}","${formattedDate}","${String(e.desc || "").replace(/\s*[›→]\s*/g, " to ")}","${e.main}","${e.sub}",${e.amount},"${type}","${syncStatus}"\n`;
        });
        
        const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        
        const now = new Date();
        const timestamp = 
            now.getFullYear().toString().slice(-2) +
            String(now.getMonth() + 1).padStart(2, '0') +
            String(now.getDate()).padStart(2, '0') +
            String(now.getHours()).padStart(2, '0') +
            String(now.getMinutes()).padStart(2, '0') +
            String(now.getSeconds()).padStart(2, '0');
        
        a.href = url;
        a.download = `accounts_diary_${timestamp}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
        
        alert(`✅ Exported ${activeEntries.length} entries to CSV`);
    });
}

async function importFromCSV(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = async function(e) {
        const csvData = e.target.result;
        const lines = csvData.split('\n');
        const rowsToImport = parseCSVLines(lines);
        
        if (rowsToImport.length === 0) {
            alert("No valid rows found in CSV file");
            return;
        }
        
        await processImportRows(rowsToImport);
        event.target.value = '';
    };
    
    reader.readAsText(file);
}

function showPasteCSVDialog() {
    const modal = document.createElement('div');
    modal.id = 'csvPasteModal';
    modal.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0,0,0,0.5);
        display: flex;
        justify-content: center;
        align-items: center;
        z-index: 10000;
    `;
    
    const modalContent = document.createElement('div');
    modalContent.style.cssText = `
        background: white;
        border-radius: 12px;
        padding: 20px;
        width: 90%;
        max-width: 700px;
        max-height: 80vh;
        overflow-y: auto;
        box-shadow: 0 4px 20px rgba(0,0,0,0.3);
    `;
    
    modalContent.innerHTML = `
        <h3 style="margin-top: 0;">📋 Paste CSV Data</h3>
        <p style="color: #666; font-size: 0.9em; margin-bottom: 15px;">
            Paste comma-separated values. Each line is a transaction.<br>
            <strong>Format:</strong> Date, Description, Main Category, Sub Category, Amount<br>
            <em>Date is always DD-MM-YYYY (day first).</em><br>
            <em>Example:</em> 15-01-2024, Grocery shopping, Food, Groceries, 1500.00<br>
            <strong>With IDs</strong> (to replace existing entries): first line <code>ID,Date,Description,Main Category,Sub Category,Amount</code>, then one row per entry. ID found = replaced, new ID = created, <strong>empty ID = new entry (keep the comma: ,15-01-2024,...)</strong>.
        </p>
        <textarea id="csvPasteData" rows="8" style="
            width: 100%;
            padding: 10px;
            border: 1px solid #ccc;
            border-radius: 6px;
            font-family: monospace;
            font-size: 14px;
            resize: vertical;
        " placeholder="15-01-2024, Grocery shopping, Food, Groceries, 1500.00
16-01-2024, Salary received, Income, Salary, 50000.00
17-01-2024, Coffee shop, Food, Dining, 250.00"></textarea>
        <div style="margin-top: 15px; display: flex; gap: 10px; justify-content: flex-end;">
            <button onclick="closePasteCSVDialog()" class="secondary-btn" style="padding: 10px 20px;">Cancel</button>
            <button onclick="processPastedCSV()" class="primary-btn" style="padding: 10px 20px;">Import Data</button>
        </div>
        <div id="csvPasteStatus" style="margin-top: 10px; font-size: 0.9em;"></div>
    `;
    
    modal.appendChild(modalContent);
    document.body.appendChild(modal);
}

function closePasteCSVDialog() {
    const modal = document.getElementById('csvPasteModal');
    if (modal) modal.remove();
}

async function processPastedCSV() {
    const textarea = document.getElementById('csvPasteData');
    const statusDiv = document.getElementById('csvPasteStatus');
    
    if (!textarea || !textarea.value.trim()) {
        if (statusDiv) {
            statusDiv.innerHTML = '<span style="color: #f44336;">❌ Please paste some data first.</span>';
        } else {
            alert('Please paste some data first.');
        }
        return;
    }
    
    const csvData = textarea.value;
    const lines = csvData.split(/\r?\n/);
    const rowsToImport = parseCSVLines(lines);
    
    if (rowsToImport.length === 0) {
        if (statusDiv) {
            statusDiv.innerHTML = '<span style="color: #f44336;">❌ No valid rows found. Please check the format.</span>';
        } else {
            alert('No valid rows found. Please check the format.');
        }
        return;
    }
    
    if (statusDiv) {
        statusDiv.innerHTML = `<span style="color: #2196f3;">🔄 Importing ${rowsToImport.length} entries...</span>`;
    }
    
    await processImportRows(rowsToImport);
    
    closePasteCSVDialog();
}

function parseCSVLines(lines) {
    const rowsToImport = [];
    window.lastImportSkippedDates = [];
    window.lastImportForeign = 0;
    
    // Our own Export file has an extra first column (ID). If the header says ID,Date,... skip that column.
    const firstLine = (lines.find(l => l && l.trim()) || '').toLowerCase().replace(/["\s]/g, '');
    const colOffset = firstLine.startsWith('id,date') ? 1 : 0;
    
    
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;
        
        const parts = [];
        let currentPart = '';
        let inQuotes = false;
        
        for (let char of line) {
            if (char === '"') {
                inQuotes = !inQuotes;
            } else if (char === ',' && !inQuotes) {
                parts.push(currentPart.trim());
                currentPart = '';
            } else {
                currentPart += char;
            }
        }
        parts.push(currentPart.trim());
        
        let cleanParts = parts.map(p => {
            if (p.startsWith('"') && p.endsWith('"')) {
                return p.slice(1, -1);
            }
            return p;
        });
        
        const idCell = colOffset ? String(cleanParts[0] || '').trim() : '';
        if (colOffset) cleanParts = cleanParts.slice(colOffset);
        
        if (cleanParts.length >= 5) {
            try {
                let amount = parseFloat(String(cleanParts[4]).replace(/,/g, ''));
                if (!isNaN(amount)) {
                    // Normalise ANY common date format to DD-MM-YYYY (the app's storage format)
                    const dateValue = normalizeImportDate(cleanParts[0]);
                    if (!dateValue) {
                        window.lastImportSkippedDates.push(`Line ${i+1}: "${cleanParts[0]}"`);
                        continue;
                    }
                    
                    // ID column: the unique part only. The app adds YOUR user id itself, so a file can never touch another user's entries.
                    let idPart = '';
                    if (idCell) {
                        const myId = String(getCurrentUserId() || '');
                        const u = idCell.lastIndexOf('_');
                        if (u === -1) idPart = idCell;
                        else if (idCell.slice(u + 1) === myId) idPart = idCell.slice(0, u);      // full id of my own entry: accepted
                        else { window.lastImportForeign = (window.lastImportForeign || 0) + 1; continue; }   // someone else's id: row ignored
                        if (!/^[A-Za-z0-9]{3,40}$/.test(idPart)) { window.lastImportForeign = (window.lastImportForeign || 0) + 1; continue; }
                    }
                    
                    const entry = {
                        idPart,
                        date: dateValue,
                        desc: cleanParts[1],
                        main: cleanParts[2],
                        sub: cleanParts[3],
                        amount: amount,
                        synced: false,
                        syncRemarks: "new"
                    };
                    rowsToImport.push(entry);
                } else {
                    console.warn(`Invalid amount at line ${i+1}: ${cleanParts[4]}`);
                }
            } catch (error) {
                console.error(`Error parsing row ${i+1}:`, error);
            }
        } else if (cleanParts.length === 5 && cleanParts[0].toLowerCase() === 'date') {
            continue;
        } else {
            console.warn(`Skipping line ${i+1}: expected 5 columns, got ${cleanParts.length}`);
        }
    }
    
    return rowsToImport;
}

async function processImportRows(rowsToImport) {
    // Duplicate protection: a row that matches an existing entry (date, description, categories, amount)
    // is skipped. Identical rows inside the file are still imported (each uses up one existing match).
    const existingEntries = await new Promise(res => getAllEntries(res));
    const userId = String(getCurrentUserId() || '');
    const byId = new Map(existingEntries.map(e => [e.id, e]));
    
    // Rows WITH an ID: id not found -> create with that id | id found -> replace that entry.
    // Rows WITHOUT an ID: new entry with a generated id (identical rows already in the diary are skipped).
    const idRows = rowsToImport.filter(r => r.idPart);
    let freshRows = rowsToImport.filter(r => !r.idPart);
    
    const keyOf = e => `${normalizeImportDate(e.date) || e.date}|${(e.desc || '').trim().toLowerCase()}|${(e.main || '').trim().toLowerCase()}|${(e.sub || '').trim().toLowerCase()}|${Number(e.amount).toFixed(2)}`;
    const seen = {};
    existingEntries.filter(e => e.syncRemarks !== "deleted").forEach(e => { const k = keyOf(e); seen[k] = (seen[k] || 0) + 1; });
    let duplicatesSkipped = 0;
    freshRows = freshRows.filter(e => {
        const k = keyOf(e);
        if (seen[k] > 0) { seen[k]--; duplicatesSkipped++; return false; }
        return true;
    });
    window.lastImportDuplicates = duplicatesSkipped;
    
    let imported = 0, replaced = 0, unchanged = 0;
    let errors = 0;
    const newCategories = new Set();
    const noteCats = entry => {
        if (!entry.main) return;
        newCategories.add(entry.main);
        if (!heads[entry.main]) heads[entry.main] = [];
        if (entry.sub && !heads[entry.main].includes(entry.sub)) heads[entry.main].push(entry.sub);
    };
    
    for (const row of idRows) {
        try {
            const fullId = `${row.idPart}_${userId}`;
            const old = byId.get(fullId);
            const fields = { date: row.date, desc: row.desc, main: row.main, sub: row.sub, amount: row.amount };
            if (old) {
                const same = old.syncRemarks !== "deleted" && old.date === fields.date && (old.desc || '') === fields.desc &&
                    (old.main || '') === fields.main && (old.sub || '') === fields.sub && Number(old.amount) === Number(fields.amount);
                if (same) { unchanged++; continue; }
                const stillNew = old.syncRemarks === "new" && !old.synced;
                await saveEntry({ ...old, ...fields, synced: false, syncRemarks: stillNew ? "new" : "edited" });
                replaced++;
            } else {
                await saveEntry({ ...fields, id: fullId, synced: false, syncRemarks: "new" });
                imported++;
            }
            byId.set(fullId, { ...(old || {}), ...fields, id: fullId });
            noteCats(fields);
        } catch (error) {
            console.error("❌ Error saving imported row:", error);
            errors++;
        }
    }
    
    for (let i = 0; i < freshRows.length; i++) {
        try {
            const entry = freshRows[i];
            delete entry.idPart;
            entry.id = generateEntryId();
            await saveEntry(entry);
            imported++;
            noteCats(entry);
        } catch (error) {
            console.error("❌ Error saving imported row:", error);
            errors++;
        }
    }
    window.lastImportReplaced = replaced;
    window.lastImportUnchanged = unchanged;
    
    if (newCategories.size > 0) {
        await saveUserHeads();
        updateAllDropdowns();
    }
    
    setTimeout(() => {
        loadSaved();
        calcTotal();
        const skipped = window.lastImportSkippedDates || [];
        const dupCount = window.lastImportDuplicates || 0;
        let msg = `✅ ${imported} created, ${window.lastImportReplaced || 0} replaced, ${window.lastImportUnchanged || 0} unchanged, ${errors} errors`;
        if (window.lastImportForeign > 0) msg += `\n🔒 ${window.lastImportForeign} row(s) ignored: the ID does not belong to this account`;
        if (dupCount > 0) msg += `\n♻️ ${dupCount} duplicate row(s) skipped (already in your diary)`;
        if (skipped.length > 0) {
            msg += `\n\n⚠️ ${skipped.length} row(s) skipped - unreadable date:\n` +
                   skipped.slice(0, 10).join("\n") + (skipped.length > 10 ? "\n..." : "");
        }
        alert(msg);
    }, 100);
    
    return { imported, errors };
}

// ==================== SYNC FROM CLOUD ====================
async function syncFromCloud() {
    const userId = getCurrentUserId();
    if (!authToken || !userId) {
        alert("Please login first");
        return;
    }
    
    const syncBtn = document.getElementById("syncFromCloudBtn");
    const originalText = syncBtn ? syncBtn.textContent : "⬇️ Sync FROM Cloud";
    
    if (syncBtn) {
        syncBtn.textContent = "⬇️ Syncing...";
        syncBtn.disabled = true;
    }
    
    try {
        const response = await authFetch("/api/expenses", {
            headers: {
                "Authorization": `Bearer ${authToken}`
            }
        });
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${await response.text()}`);
        }
        
        const data = await response.json();
        
        if (data.success && data.expenses && data.expenses.length > 0) {
            console.log(`☁️ Found ${data.expenses.length} expenses in cloud for user ${userId}`);
            
            let importedCount = 0;
            
            for (const expense of data.expenses) {
                try {
                    const entryData = {
                        id: expense.id,
                        date: expense.date,
                        desc: expense.description,
                        amount: parseFloat(expense.amount),
                        main: expense.main_category,
                        sub: expense.sub_category,
                        proof: expense.proof_key || "",
                        synced: true,
                        syncRemarks: "synced",
                        created_at: expense.created_at || new Date().toISOString(),
                        updated_at: expense.updated_at || new Date().toISOString()
                    };
                    
                    await saveEntry(entryData);
                    importedCount++;
                    
                    if (entryData.main && !heads[entryData.main]) {
                        heads[entryData.main] = [];
                    }
                    if (entryData.main && entryData.sub && heads[entryData.main]) {
                        if (!heads[entryData.main].includes(entryData.sub)) {
                            heads[entryData.main].push(entryData.sub);
                        }
                    }
                } catch (saveError) {
                    console.error("❌ Error saving expense:", saveError);
                }
            }
            
            saveUserHeads();
            updateAllDropdowns();
            
            console.log(`✅ Sync from cloud complete for user ${userId}: ${importedCount} imported`);
            
            let message = `✅ Sync FROM Cloud Complete!\n`;
            if (importedCount > 0) message += `• ${importedCount} entries imported\n`;
            
            alert(message);
            
            loadSaved();
            calcTotal();
            updateSyncStatus();
            
        } else {
            alert("✅ No data found in cloud or cloud is empty.");
        }
        
    } catch (error) {
        console.error("❌ Sync from cloud error:", error);
        alert(`❌ Sync FROM Cloud failed: ${error.message}`);
    } finally {
        if (syncBtn) {
            syncBtn.textContent = originalText;
            syncBtn.disabled = false;
        }
    }
}

// ==================== SYNC TO CLOUD ====================
async function syncWithCloud() {
    const userId = getCurrentUserId();
    if (!authToken || !userId) {
        alert("Please login first");
        return;
    }
    
    const syncBtn = document.getElementById("syncToCloudBtn");
    const originalText = syncBtn ? syncBtn.textContent : "⬆️ Sync TO Cloud";
    
    if (syncBtn) {
        syncBtn.textContent = "⬆️ Syncing...";
        syncBtn.disabled = true;
    }
    
    try {
        let userUnsyncedEntries = await getEntriesNeedingSync();
        
        // An entry whose payment photo could not be uploaded is held back until the photo is on the cloud
        const heldBack = window.getProofHeldBackIds ? window.getProofHeldBackIds() : new Set();
        const heldCount = userUnsyncedEntries.filter(e => heldBack.has(e.id) && e.syncRemarks !== "deleted").length;
        if (heldCount > 0) {
            userUnsyncedEntries = userUnsyncedEntries.filter(e => !(heldBack.has(e.id) && e.syncRemarks !== "deleted"));
        }
        
        console.log(`🔄 Found ${userUnsyncedEntries.length} unsynced entries for user ${userId}`);
        
        if (userUnsyncedEntries.length === 0) {
            alert(heldCount > 0
                ? `⚠️ ${heldCount} entr${heldCount > 1 ? "ies are" : "y is"} waiting for the payment photo upload.\nCheck your connection and try again (More > Proof status).`
                : "✅ All entries are already synced!");
            if (syncBtn) {
                syncBtn.textContent = originalText;
                syncBtn.disabled = false;
            }
            updateSyncStatus();
            return;
        }
        
        const deletedEntries = userUnsyncedEntries.filter(e => e.syncRemarks === "deleted");
        const otherEntries = userUnsyncedEntries.filter(e => e.syncRemarks !== "deleted");
        
        console.log(`📤 Syncing ${otherEntries.length} entries, deleting ${deletedEntries.length} entries for user ${userId}`);
        
        const expensesToSync = otherEntries.map(entry => ({
            id: entry.id,
            date: entry.date,
            description: entry.desc,
            amount: parseFloat(entry.amount),
            main_category: entry.main,
            sub_category: entry.sub,
            proof_key: entry.proof || "",
            syncRemarks: entry.syncRemarks
        }));
        
        let syncErrors = [];
        
        if (otherEntries.length > 0) {
            const response = await authFetch("/api/expenses", {
                method: "POST",
                headers: {
                    "Authorization": `Bearer ${authToken}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ expenses: expensesToSync })
            });
            
            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`HTTP ${response.status}: ${errorText}`);
            }
            
            const data = await response.json();
            console.log("📊 Sync response:", data);
            
            if (data.success) {
                if (data.errors && data.errors.length > 0) {
                    syncErrors = data.errors;
                    console.warn("⚠️ Some entries failed to sync:", data.errors);
                }
                
                if (data.successes && data.successes.length > 0) {
                    await markAsSynced(data.successes);
                    console.log(`✅ Marked ${data.successes.length} entries as synced for user ${userId}`);
                }
            } else {
                throw new Error(data.message || "Sync failed");
            }
        }
        
        let deletedErrors = [];
        let deletedSuccessCount = 0;
        
        if (deletedEntries.length > 0) {
            console.log(`🗑️ Deleting ${deletedEntries.length} entries from cloud for user ${userId}...`);
            
            for (const deletedEntry of deletedEntries) {
                try {
                    const deleteResponse = await authFetch(`/api/expenses?id=${deletedEntry.id}`, {
                        method: "DELETE",
                        headers: {
                            "Authorization": `Bearer ${authToken}`
                        }
                    });
                    
                    if (deleteResponse.ok) {
                        console.log(`✅ Successfully deleted entry ${deletedEntry.id} from cloud for user ${userId}`);
                        deletedSuccessCount++;
                        // Deleted on the cloud -> remove it from this phone too, otherwise it stays "pending" forever
                        try {
                            await window.dbAPI.deleteEntryPermanently(deletedEntry.id);
                        } catch (localError) {
                            console.error(`⚠️ Could not remove entry ${deletedEntry.id} locally:`, localError);
                        }
                    } else {
                        console.error(`❌ Failed to delete entry ${deletedEntry.id} from cloud for user ${userId}`);
                        deletedErrors.push({ id: deletedEntry.id, error: "Failed to delete from cloud" });
                    }
                } catch (deleteError) {
                    console.error(`❌ Error deleting entry ${deletedEntry.id} for user ${userId}:`, deleteError);
                    deletedErrors.push({ id: deletedEntry.id, error: deleteError.message });
                }
            }
        }
        
        const totalErrors = syncErrors.length + deletedErrors.length;
        
        if (totalErrors === 0) {
            alert(`✅ Sync TO Cloud Complete!\n• ${otherEntries.length} entries synced\n• ${deletedSuccessCount} entries deleted`);
        } else {
            let errorMessage = `⚠️ Sync TO Cloud Partial Success\n`;
            if (otherEntries.length > 0) errorMessage += `• ${otherEntries.length - syncErrors.length}/${otherEntries.length} entries synced\n`;
            if (deletedEntries.length > 0) errorMessage += `• ${deletedSuccessCount}/${deletedEntries.length} entries deleted\n`;
            errorMessage += `\n❌ ${totalErrors} errors occurred.`;
            
            alert(errorMessage);
        }
        
        calcTotal();
        loadSaved();
        updateSyncStatus();
        
    } catch (error) {
        console.error("❌ Sync error for user:", userId, error);
        if (error.message === "SESSION_EXPIRED") return; // re-login prompt is already showing
        alert(`❌ Sync TO Cloud failed: ${error.message}\n\nEntries will retry on next sync.`);
    } finally {
        if (syncBtn) {
            syncBtn.textContent = originalText;
            syncBtn.disabled = false;
        }
    }
}

// ==================== LOAD DATA FROM CLOUD ON LOGIN ====================
async function loadDataFromCloudOnLogin() {
    console.log("☁️ Loading data from cloud on login...");
    
    try {
        const response = await authFetch("/api/expenses", {
            headers: {
                "Authorization": `Bearer ${authToken}`
            }
        });
        
        if (!response.ok) {
            console.log("ℹ️ No data in cloud or error loading");
            return [];
        }
        
        const data = await response.json();
        
        if (data.success && data.expenses && data.expenses.length > 0) {
            console.log(`📥 Found ${data.expenses.length} expenses in cloud`);
            
            let importedCount = 0;
            
            for (const expense of data.expenses) {
                try {
                    const entryData = {
                        id: expense.id,
                        date: expense.date,
                        desc: expense.description,
                        amount: parseFloat(expense.amount),
                        main: expense.main_category,
                        sub: expense.sub_category,
                        proof: expense.proof_key || "",
                        synced: true,
                        syncRemarks: "synced",
                        created_at: expense.created_at || new Date().toISOString(),
                        updated_at: expense.updated_at || new Date().toISOString()
                    };
                    
                    await saveEntry(entryData);
                    importedCount++;
                    
                    if (entryData.main && !heads[entryData.main]) {
                        heads[entryData.main] = [];
                    }
                    if (entryData.main && entryData.sub && heads[entryData.main]) {
                        if (!heads[entryData.main].includes(entryData.sub)) {
                            heads[entryData.main].push(entryData.sub);
                        }
                    }
                } catch (saveError) {
                    console.error("❌ Error saving expense:", saveError);
                }
            }
            
            saveUserHeads();
            
            console.log(`✅ Login sync: ${importedCount} entries loaded`);
            
            if (importedCount > 0) {
                setTimeout(() => {
                    alert(`✅ Loaded ${importedCount} entries from cloud`);
                }, 500);
            }
            
            return data.expenses;
        } else {
            console.log("ℹ️ No expenses found in cloud response");
            return [];
        }
    } catch (error) {
        console.error("❌ Error loading from cloud:", error);
        return [];
    }
}

// ==================== FIX SCROLL ISSUES ====================
function setupEntryScroll() {
    const tempList = document.getElementById("tempList");
    const savedList = document.getElementById("savedEntryList");
    
    if (tempList) {
        tempList.style.overflow = "visible";
    }
    
    if (savedList) {
        savedList.style.overflow = "visible";
    }
}

// ==================== PAGE NAVIGATION ====================
function showPage(id) {
    try {
        pages.forEach(p => {
            p.classList.remove("active");
            p.style.display = "none";
        });
        
        const page = document.getElementById(id);
        if (page) {
            page.style.display = "block";
            setTimeout(() => {
                page.classList.add("active");
            }, 10);
            
            if (id === "entry") {
                setTimeout(setupEntryScroll, 100);
            }
            
            switch(id) {
                case "home":
                    loadHomeData();
                    break;
                case "entry":
                    updateEntryDropdowns();
                    loadSaved();
                    resetEntryForm();
                    break;
                case "balance":
                    calcTotal();
                    break;
                case "ledger":
                    updateLedgerCategories();
                    loadLedger();
                    break;
                case "search":
                    updateSearchCategories();
                    // Clear previous search results when opening search page
                    setTimeout(() => {
                        const searchResults = document.getElementById("searchResults");
                        if (searchResults) searchResults.innerHTML = "";
                        const searchCount = document.getElementById("searchResultsCount");
                        if (searchCount) searchCount.textContent = "🔍 Found 0 transactions";
                        const searchTotal = document.getElementById("searchTotal");
                        if (searchTotal) searchTotal.textContent = "💰 Total: PKR 0.00";
                        const searchInput = document.getElementById("searchInput");
                        if (searchInput) searchInput.value = "";
                    }, 50);
                    break;
                case "settings":
                    updateSettingsUI();
                    testAPI();
                    break;
            }
        }
    } catch (error) {
        console.error("❌ Error in showPage:", error);
    }
}

// ==================== UPDATE SETTINGS UI ====================
function updateSettingsUI() {
    renderHeads();
    
    if (currentUser) {
        const userInfo = document.getElementById("userInfo");
        if (userInfo) {
            userInfo.innerHTML = `
                <div class="status-indicator status-connected">
                    <strong>Logged in as:</strong> ${currentUser.email}
                </div>
            `;
        }
        
        const settingsUserEmail = document.getElementById("settingsUserEmail");
        if (settingsUserEmail) {
            settingsUserEmail.textContent = currentUser.email;
        }
    }
}

// ==================== CATEGORY MANAGEMENT ====================
function saveHeads() {
    saveUserHeads();
    renderHeads();
    updateAllDropdowns();
}

function renderHeads() {
    try {
        const mainForSub = document.getElementById("mainForSub");
        const entryMain = document.getElementById("entryMain");
        const headList = document.getElementById("headList");
        
        if (mainForSub) mainForSub.innerHTML = '<option value="">-- Select Main --</option>';
        if (entryMain) entryMain.innerHTML = '<option value="">-- Select Main --</option>';
        if (headList) headList.innerHTML = "";
        
        for(let main in heads) {
            if (mainForSub) {
                const option1 = document.createElement("option");
                option1.value = main;
                option1.textContent = main;
                mainForSub.appendChild(option1);
            }
            
            if (entryMain) {
                const option2 = document.createElement("option");
                option2.value = main;
                option2.textContent = main;
                entryMain.appendChild(option2);
            }
            
            if (headList) {
                const li = document.createElement("li");
                li.innerHTML = `
                    <div class="category-item">
                        <span class="main-category"><strong>${main}</strong></span>
                        <button onclick="deleteMainHead('${main}')" class="small-btn danger-btn">🗑️ Delete</button>
                        <ul class="subcategory-list">
                            ${heads[main].map(sub => `
                                <li>
                                    <span>${sub}</span>
                                    <button onclick="deleteSubHead('${main}','${sub}')" class="small-btn">❌</button>
                                </li>
                            `).join("")}
                        </ul>
                    </div>
                `;
                headList.appendChild(li);
            }
        }
    } catch (error) {
        console.error("❌ Error in renderHeads:", error);
    }
}

function updateAllDropdowns() {
    updateEntryDropdowns();
    updateLedgerCategories();
    updateSearchCategories();
}

// ==================== ENTRY PAGE ====================
function updateEntryDropdowns() {
    try {
        const entryMain = document.getElementById("entryMain");
        const entrySub = document.getElementById("entrySub");
        
        if (!entryMain || !entrySub) return;
        
        const selectedMain = entryMain.value;
        
        entryMain.innerHTML = '<option value="">-- Select Main --</option>';
        for (let main in heads) {
            const option = document.createElement("option");
            option.value = main;
            option.textContent = main;
            if (main === selectedMain) option.selected = true;
            entryMain.appendChild(option);
        }
        
        updateEntrySubheads();
    } catch (error) {
        console.error("❌ Error in updateEntryDropdowns:", error);
    }
}

function updateEntrySubheads() {
    try {
        const entryMain = document.getElementById("entryMain");
        const entrySub = document.getElementById("entrySub");
        
        if (!entryMain || !entrySub) return;
        
        const selectedMain = entryMain.value;
        entrySub.innerHTML = '<option value="">-- Select Sub --</option>';
        
        if (selectedMain && heads[selectedMain]) {
            heads[selectedMain].forEach(sub => {
                const option = document.createElement("option");
                option.value = sub;
                option.textContent = sub;
                entrySub.appendChild(option);
            });
        }
    } catch (error) {
        console.error("❌ Error in updateEntrySubheads:", error);
    }
}

// ==================== DATE FUNCTIONS ====================
function formatDate(v) {
    try {
        const d = new Date(v);
        return `${String(d.getDate()).padStart(2, "0")}-${String(d.getMonth()+1).padStart(2, "0")}-${d.getFullYear()}`;
    } catch (error) {
        const today = new Date();
        return `${String(today.getDate()).padStart(2, "0")}-${String(today.getMonth()+1).padStart(2, "0")}-${today.getFullYear()}`;
    }
}

// ==================== TEMPORARY ENTRIES ====================
function addTemp() {
    try {
        const entryMain = document.getElementById("entryMain");
        const entrySub = document.getElementById("entrySub");
        const desc = document.getElementById("desc");
        const amount = document.getElementById("amount");
        const date = document.getElementById("date");
        
        if (!entryMain || !entryMain.value) {
            alert("Please select a main category");
            return;
        }
        
        if (!entrySub || !entrySub.value) {
            alert("Please select a sub category");
            return;
        }
        
        if (!desc || !desc.value.trim()) {
            alert("Please enter a description");
            return;
        }
        
        const amountValue = parseFloat(amount.value);
        if (isNaN(amountValue)) {
            alert("Please enter a valid amount");
            return;
        }
        
        const entryDate = date.value ? formatDate(date.value) : formatDate(new Date());
        
        tempEntries.push({
            date: entryDate,
            desc: desc.value.trim(),
            amount: amountValue,
            main: entryMain.value,
            sub: entrySub.value,
            synced: false,
            syncRemarks: "new"
        });
        
        desc.value = "";
        amount.value = "";
        
        renderTemp();
    } catch (error) {
        console.error("❌ Error in addTemp:", error);
        alert("Error adding temporary entry: " + error.message);
    }
}

function editTemp(i) {
    try {
        const e = tempEntries[i];
        
        document.getElementById("date").value = e.date.split("-").reverse().join("-");
        document.getElementById("desc").value = e.desc;
        document.getElementById("amount").value = e.amount;
        
        const entryMain = document.getElementById("entryMain");
        const entrySub = document.getElementById("entrySub");
        
        if (entryMain) {
            entryMain.value = e.main;
            updateEntrySubheads();
            
            setTimeout(() => {
                if (entrySub) entrySub.value = e.sub;
            }, 100);
        }
        
        tempEntries.splice(i, 1);
        renderTemp();
    } catch (error) {
        console.error("❌ Error in editTemp:", error);
        alert("Error editing temporary entry: " + error.message);
    }
}

function deleteTemp(i) {
    if (confirm("Delete this temporary entry?")) {
        tempEntries.splice(i, 1);
        renderTemp();
    }
}

function clearTemp() {
    if (tempEntries.length > 0 && confirm("Clear all temporary entries?")) {
        tempEntries = [];
        renderTemp();
    }
}

// ==================== SAVED ENTRIES MANAGEMENT ====================
function loadSaved() {
    getUserEntries(d => {
        try {
            const savedEntryList = document.getElementById("savedEntryList");
            if (!savedEntryList) return;
            
            savedEntryList.innerHTML = "";
            
            const activeEntries = d.filter(e => e.syncRemarks !== "deleted");
            
            activeEntries.sort((a, b) => {
                return parseDateString(b.date) - parseDateString(a.date);
            });
            
            const recentEntries = activeEntries.slice(0, 20);
            
            if (recentEntries.length === 0) {
                savedEntryList.innerHTML = '<div class="no-entries">No saved entries</div>';
                return;
            }
        
            const tableContainer = document.createElement("div");
            tableContainer.className = "table-container";
            tableContainer.style.height = "300px";
            tableContainer.style.maxHeight = "300px";
            tableContainer.style.overflowY = "auto";
            tableContainer.style.overflowX = "auto";
            tableContainer.style.border = "1px solid #e0e0e0";
            tableContainer.style.borderRadius = "8px";
            tableContainer.style.backgroundColor = "white";
            
            const table = document.createElement("table");
            table.className = "fixed-table";
            table.style.minWidth = "900px";
            table.style.width = "100%";
            table.style.borderCollapse = "collapse";
            
            const thead = document.createElement("thead");
            thead.style.position = "sticky";
            thead.style.top = "0";
            thead.style.zIndex = "10";
            thead.innerHTML = `
                <tr>
                    <th style="width: 110px; min-width: 110px;">Date</th>
                    <th style="width: 130px; min-width: 130px;">Main Category</th>
                    <th style="width: 130px; min-width: 130px;">Sub Category</th>
                    <th style="min-width: 250px;">Description</th>
                    <th style="width: 130px; min-width: 130px;">Amount</th>
                    <th style="width: 80px; min-width: 80px;">Sync</th>
                    <th style="width: 110px; min-width: 110px;">Actions</th>
                </tr>
            `;
            
            table.appendChild(thead);
            
            const tbody = document.createElement("tbody");
            
            recentEntries.forEach((e, i) => {
                const row = document.createElement("tr");
                row.className = e.amount < 0 ? "expense-row" : "income-row";
                
                const syncIcon = e.synced ? "✅" : "🔄";
                
                row.innerHTML = `
                    <td>${e.date}</td>
                    <td>${e.main}</td>
                    <td>${e.sub}</td>
                    <td style="word-wrap: break-word; white-space: normal;">${e.desc}</td>
                    <td class="${e.amount < 0 ? 'amount-negative' : 'amount-positive'}">
                        ${e.amount < 0 ? "-" : "+"}PKR ${formatAmountPlain(Math.abs(e.amount))}
                    </td>
                    <td style="text-align: center;">
                        ${syncIcon}
                    </td>
                    <td style="text-align: center;">
                        <button onclick="editSavedEntryFromOtherPage('${e.id}')" class="small-btn edit-btn">✏️</button>
                        <button onclick="deleteSavedEntry('${e.id}')" class="small-btn danger-btn">🗑️</button>
                    </td>
                `;
                
                tbody.appendChild(row);
            });
            
            table.appendChild(tbody);
            tableContainer.appendChild(table);
            savedEntryList.appendChild(tableContainer);
            
        } catch (error) {
            console.error("❌ Error in loadSaved:", error);
            const savedEntryList = document.getElementById("savedEntryList");
            if (savedEntryList) {
                savedEntryList.innerHTML = '<div class="no-entries" style="color: #f44336;">Error loading saved entries</div>';
            }
        }
    });
}

// ==================== SAVE ALL ENTRIES ====================
async function saveAll() {
    try {
        if (tempEntries.length === 0 && !isEditing) {
            alert("No entries to save");
            return;
        }
        
        if (isEditing && editingEntryId) {
            getUserEntries(async d => {
                try {
                    const existingEntry = d.find(x => x.id === editingEntryId);
                    if (!existingEntry) return;
                    
                    const editedEntry = {
                        id: editingEntryId,
                        date: formatDate(document.getElementById("date").value),
                        desc: document.getElementById("desc").value.trim(),
                        amount: parseFloat(document.getElementById("amount").value),
                        main: document.getElementById("entryMain").value,
                        sub: document.getElementById("entrySub").value,
                        synced: false,  // Force re-sync to cloud
                        syncRemarks: "edited",
                        created_at: existingEntry.created_at || new Date().toISOString(),
                        updated_at: new Date().toISOString()
                    };
                    
                    if (window.applyProofToEditedEntry) await window.applyProofToEditedEntry(editedEntry, existingEntry);
                    
                    await saveEntry(editedEntry);
                    
                    cancelEdit();
                    loadSaved();
                    calcTotal();
                    loadLedger();
                    
                    alert("✅ Entry updated successfully! Will sync to cloud on next sync.");
                } catch (error) {
                    console.error("❌ Error saving edited entry:", error);
                    alert("Error updating entry: " + error.message);
                }
            });
            return;
        }
        
        if (tempEntries.length > 0) {
            if (!confirm(`Save ${tempEntries.length} entries to database?`)) {
                return;
            }
            
            const savePromises = [];
            tempEntries.forEach((e, i) => {
                e.id = generateEntryId();
                e.synced = false;
                e.syncRemarks = "new";
                // payment proof: file goes to the phone's proof store first, the entry only keeps its key
                const proofPromise = window.attachProofToEntry ? window.attachProofToEntry(e) : null;
                savePromises.push(proofPromise ? proofPromise.then(() => saveEntry(e)) : saveEntry(e));
            });
            
            Promise.all(savePromises).then(() => {
                tempEntries = [];
                renderTemp();
                
                tempEntries.forEach(entry => {
                    if (entry.main && !heads[entry.main]) {
                        heads[entry.main] = [];
                    }
                    if (entry.main && entry.sub && heads[entry.main]) {
                        if (!heads[entry.main].includes(entry.sub)) {
                            heads[entry.main].push(entry.sub);
                        }
                    }
                });
                
                saveUserHeads();
                updateAllDropdowns();
                
                loadSaved();
                calcTotal();
                
                alert(`✅ Successfully saved ${savePromises.length} entries!`);
            }).catch(error => {
                console.error("❌ Error saving entries:", error);
                alert("Error saving entries: " + error.message);
            });
        }
    } catch (error) {
        console.error("❌ Error in saveAll:", error);
        alert("Error saving entries: " + error.message);
    }
}

async function deleteSavedEntry(id) {
    if (!confirm("Delete this entry? This will mark it for deletion and sync with cloud.")) {
        return;
    }
    
    try {
        getUserEntries(async d => {
            const entry = d.find(x => x.id === id);
            if (!entry) return;
            
            // Never reached the cloud (still "new") -> nothing to delete there, remove it from the phone right away
            const neverSynced = entry.syncRemarks === "new" && !entry.synced;
            
            if (neverSynced) {
                await window.dbAPI.deleteEntryPermanently(entry.id);
            } else {
                entry.syncRemarks = "deleted";
                await saveEntry(entry);
            }
            
            loadSaved();
            calcTotal();
            loadLedger();
            updateSyncStatus();
            
            alert(neverSynced
                ? "✅ Entry deleted. It was never synced, so nothing is pending."
                : "✅ Entry marked for deletion. It will be permanently removed on next cloud sync.");
        });
    } catch (error) {
        console.error("❌ Error deleting entry:", error);
        alert("Error deleting entry: " + error.message);
    }
}

function editSavedEntry(id) {
    try {
        isEditing = true;
        editingEntryId = id;
        
        getUserEntries(d => {
            try {
                const e = d.find(x => x.id === id);
                if (!e) return;
                
                document.getElementById("date").value = e.date.split("-").reverse().join("-");
                document.getElementById("desc").value = e.desc;
                document.getElementById("amount").value = e.amount;
                
                const entryMain = document.getElementById("entryMain");
                const entrySub = document.getElementById("entrySub");
                
                if (entryMain) {
                    entryMain.value = e.main;
                    updateEntrySubheads();
                    
                    setTimeout(() => {
                        if (entrySub) entrySub.value = e.sub;
                    }, 100);
                }
                
                const cancelBtn = document.getElementById("cancelEditBtn");
                if (cancelBtn) cancelBtn.style.display = "inline-block";
                
                const saveBtn = document.querySelector('button[onclick="saveAll()"]');
                if (saveBtn) saveBtn.textContent = "💾 Update Entry";
                
                const msg = document.createElement("div");
                msg.className = "edit-message";
                msg.innerHTML = '<p style="color: #ff9800; margin: 10px 0;">✏️ Editing mode active. Make changes or click Cancel to keep original.</p>';
                
                const form = document.querySelector(".entry-form");
                if (form && !form.querySelector(".edit-message")) {
                    form.appendChild(msg);
                }
            } catch (error) {
                console.error("❌ Error in editSavedEntry:", error);
                alert("Error loading entry for editing: " + error.message);
            }
        });
    } catch (error) {
        console.error("❌ Error in editSavedEntry:", error);
        alert("Error entering edit mode: " + error.message);
    }
}

function editSavedEntryFromOtherPage(id) {
    showPage('entry');
    
    setTimeout(() => {
        editSavedEntry(id);
    }, 100);
}

function cancelEdit() {
    if (isEditing) {
        isEditing = false;
        editingEntryId = null;
        
        const cancelBtn = document.getElementById("cancelEditBtn");
        if (cancelBtn) cancelBtn.style.display = "none";
        
        const saveBtn = document.querySelector('button[onclick="saveAll()"]');
        if (saveBtn) saveBtn.textContent = "💾 Save All";
        
        const msg = document.querySelector(".edit-message");
        if (msg) msg.remove();
        
        resetEntryForm();
    }
}

function resetEntryForm() {
    try {
        const today = new Date().toISOString().split("T")[0];
        document.getElementById("date").value = today;
        document.getElementById("desc").value = "";
        document.getElementById("amount").value = "";
        document.getElementById("entryMain").value = "";
        document.getElementById("entrySub").value = "";
        
        isEditing = false;
        editingEntryId = null;
        
        const cancelBtn = document.getElementById("cancelEditBtn");
        if (cancelBtn) cancelBtn.style.display = "none";
        
        const saveBtn = document.querySelector('button[onclick="saveAll()"]');
        if (saveBtn) saveBtn.textContent = "💾 Save All";
        
        const msg = document.querySelector(".edit-message");
        if (msg) msg.remove();
    } catch (error) {
        console.error("❌ Error in resetEntryForm:", error);
    }
}

// ==================== BALANCE CALCULATION ====================
function calcTotal() {
    getUserEntries(d => {
        try {
            const activeEntries = d.filter(e => e.syncRemarks !== "deleted");
            
            const total = activeEntries.reduce((a, b) => a + b.amount, 0);
            const income = activeEntries.filter(e => e.amount > 0).reduce((a, b) => a + b.amount, 0);
            const expense = Math.abs(activeEntries.filter(e => e.amount < 0).reduce((a, b) => a + b.amount, 0));
            
            const totalBalance = document.getElementById("totalBalance");
            if (totalBalance) {
                totalBalance.innerText = `PKR ${formatAmountPlain(total)}`;
                totalBalance.style.color = total >= 0 ? "#2e7d32" : "#c62828";
            }
            
            const totalIncome = document.getElementById("totalIncome");
            const totalExpense = document.getElementById("totalExpense");
            const netBalance = document.getElementById("netBalance");
            
            if (totalIncome) totalIncome.innerText = `PKR ${formatAmountPlain(income)}`;
            if (totalExpense) totalExpense.innerText = `PKR ${formatAmountPlain(expense)}`;
            if (netBalance) {
                netBalance.innerText = `PKR ${formatAmountPlain(total)}`;
                netBalance.style.color = total >= 0 ? "#2e7d32" : "#c62828";
            }
            
            const entryCount = document.getElementById("entryCount");
            if (entryCount) entryCount.innerText = `📝 Total Entries: ${activeEntries.length}`;
            
            renderBalance(activeEntries);
            updateSyncStatus(d);          // ALL entries, so deleted-but-not-synced ones count as pending
            loadRecentEntries(activeEntries);
        } catch (error) {
            console.error("❌ Error in calcTotal:", error);
        }
    });
}

function renderBalance(d) {
    try {
        const balanceList = document.getElementById("balanceList");
        if (!balanceList) return;
        
        const esc = v => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
        const isZero = n => Math.abs(n) < 0.005;
        const fmtSub = ([sub, amount]) => `
            <li>
                <span class="sub-cat-name">${esc(sub)}</span>
                <span class="sub-cat-amount ${amount >= 0 ? "positive" : "negative"}">
                    ${isZero(amount) ? "" : (amount >= 0 ? "+" : "-")}PKR ${formatAmountPlain(Math.abs(amount))}
                </span>
            </li>`;
        
        let map = {};
        
        // Include categories that exist in Settings but have no entries yet (balance = 0)
        Object.keys(heads || {}).forEach(main => {
            map[main] = map[main] || {};
            (heads[main] || []).forEach(sub => { if (!(sub in map[main])) map[main][sub] = 0; });
        });
        
        d.forEach(e => {
            map[e.main] = map[e.main] || {};
            map[e.main][e.sub] = (map[e.main][e.sub] || 0) + e.amount;
        });
        
        balanceList.innerHTML = "";
        
        for (let main in map) {
            const li = document.createElement("li");
            li.className = "category-balance";
            
            const subs = Object.entries(map[main]);
            const mainTotal = subs.reduce((a, [, v]) => a + v, 0);
            const mainZero = isZero(mainTotal);
            
            const activeSubs = subs.filter(([, v]) => !isZero(v));
            const zeroSubs = subs.filter(([, v]) => isZero(v));
            
            const mainRow = `
                <span class="main-cat-name">${esc(main)}</span>
                <span class="main-cat-total ${mainZero ? "zero" : (mainTotal >= 0 ? "positive" : "negative")}">
                    PKR ${formatAmountPlain(Math.abs(mainTotal))}
                </span>`;
            
            const zeroSubsHtml = zeroSubs.length === 0 ? "" : `
                <details class="zero-subs">
                    <summary>▸ ${zeroSubs.length} zero-balance sub categor${zeroSubs.length === 1 ? "y" : "ies"}</summary>
                    <ul class="subcategory-balance">${zeroSubs.map(fmtSub).join("")}</ul>
                </details>`;
            
            const body = `
                <ul class="subcategory-balance">${activeSubs.map(fmtSub).join("")}</ul>
                ${zeroSubsHtml}`;
            
            if (mainZero) {
                // Main head is zero -> whole card is minimized, tap to expand
                li.classList.add("zero-main");
                li.innerHTML = `
                    <details class="zero-main-details">
                        <summary class="main-category-balance">${mainRow}</summary>
                        ${body}
                    </details>`;
            } else {
                li.innerHTML = `
                    <div class="main-category-balance">${mainRow}</div>
                    ${body}`;
            }
            
            balanceList.appendChild(li);
        }
    } catch (error) {
        console.error("❌ Error in renderBalance:", error);
        const balanceList = document.getElementById("balanceList");
        if (balanceList) {
            balanceList.innerHTML = '<div class="no-entries" style="color: #f44336;">Error calculating balance</div>';
        }
    }
}

function loadRecentEntries(entries) {
    try {
        const recentEntries = document.getElementById("recentEntries");
        if (!recentEntries) return;
        
        entries.sort((a, b) => {
            return parseDateString(b.date) - parseDateString(a.date);
        });
        
        const recent = entries.slice(0, 10);
        
        recentEntries.innerHTML = "";
        
        if (recent.length === 0) {
            recentEntries.innerHTML = '<div class="no-entries">No recent transactions</div>';
            return;
        }
        
        const tableContainer = document.createElement("div");
        tableContainer.className = "table-container";
        tableContainer.style.height = "300px";
        tableContainer.style.maxHeight = "300px";
        tableContainer.style.overflowY = "auto";
        tableContainer.style.overflowX = "auto";
        tableContainer.style.border = "1px solid #e0e0e0";
        tableContainer.style.borderRadius = "8px";
        tableContainer.style.backgroundColor = "white";
        
        const table = document.createElement("table");
        table.className = "fixed-table";
        table.style.minWidth = "800px";
        table.style.width = "100%";
        table.style.borderCollapse = "collapse";
        
        const thead = document.createElement("thead");
        thead.style.position = "sticky";
        thead.style.top = "0";
        thead.style.zIndex = "10";
        thead.innerHTML = `
            <tr>
                <th style="width: 110px; min-width: 110px;">Date</th>
                <th style="width: 130px; min-width: 130px;">Main Category</th>
                <th style="width: 130px; min-width: 130px;">Sub Category</th>
                <th style="min-width: 250px;">Description</th>
                <th style="width: 130px; min-width: 130px;">Amount</th>
                <th style="width: 80px; min-width: 80px;">Sync</th>
            </tr>
        `;
        
        table.appendChild(thead);
        
        const tbody = document.createElement("tbody");
        
        recent.forEach((e, i) => {
            const row = document.createElement("tr");
            row.className = e.amount < 0 ? "expense-row" : "income-row";
            
            const syncIcon = e.synced ? "✅" : "🔄";
            
            row.innerHTML = `
                <td>${e.date}</td>
                <td>${e.main}</td>
                <td>${e.sub}</td>
                <td style="word-wrap: break-word; white-space: normal;">${e.desc}</td>
                <td class="${e.amount < 0 ? 'amount-negative' : 'amount-positive'}">
                    ${e.amount < 0 ? "-" : "+"}PKR ${formatAmountPlain(Math.abs(e.amount))}
                </td>
                <td style="text-align: center;">
                    ${syncIcon}
                </td>
            `;
            
            tbody.appendChild(row);
        });
        
        table.appendChild(tbody);
        tableContainer.appendChild(table);
        recentEntries.appendChild(tableContainer);
    } catch (error) {
        console.error("❌ Error in loadRecentEntries:", error);
        const recentEntries = document.getElementById("recentEntries");
        if (recentEntries) {
            recentEntries.innerHTML = '<div class="no-entries" style="color: #f44336;">Error loading recent entries</div>';
        }
    }
}

function loadHomeData() {
    calcTotal();
}

// ==================== SYNC STATUS ====================
function updateSyncStatus(entries = null) {
    try {
        if (!entries) {
            getUserEntries(updateSyncStatus);
            return;
        }
        
        const pendingSync = entries.filter(e => 
            !e.synced || (e.syncRemarks && e.syncRemarks !== "synced")
        ).length;
        const deletedPending = entries.filter(e => e.syncRemarks === "deleted").length;
        const photosWaiting = typeof pendingProofIds !== "undefined" ? pendingProofIds.size : 0;
        const extra = (deletedPending ? ` (${deletedPending} deleted)` : "") + (photosWaiting ? ` · 📎 ${photosWaiting} photo${photosWaiting > 1 ? "s" : ""}` : "");
        
        const statusElement = document.getElementById("syncStatus");
        if (statusElement) {
            statusElement.innerHTML = pendingSync > 0 ? 
                `🔄 ${pendingSync} entries pending sync${extra}` : 
                "✅ All entries synced";
            statusElement.style.color = pendingSync > 0 ? "#ff9800" : "#4caf50";
        }
        
        const homeSyncStatus = document.getElementById("homeSyncStatus");
        if (homeSyncStatus) {
            homeSyncStatus.textContent = pendingSync > 0 ? 
                `${pendingSync} entries need sync${extra}` : 
                "All entries synced";
        }
    } catch (error) {
        console.error("❌ Error in updateSyncStatus:", error);
    }
}

// ==================== LEDGER FUNCTIONS ====================
function updateLedgerCategories() {
    try {
        const ledgerMain = document.getElementById("ledgerMain");
        
        if (!ledgerMain) return;
        
        ledgerMain.innerHTML = '<option value="">All Categories</option>';
        
        for (let mainCategory in heads) {
            const option = document.createElement("option");
            option.value = mainCategory;
            option.textContent = mainCategory;
            ledgerMain.appendChild(option);
        }
        
        updateLedgerSubheads();
    } catch (error) {
        console.error("❌ Error in updateLedgerCategories:", error);
    }
}

function updateLedgerSubheads() {
    try {
        const mainSelect = document.getElementById("ledgerMain");
        const subSelect = document.getElementById("ledgerSub");
        
        if (!mainSelect || !subSelect) return;
        
        const selectedMain = mainSelect.value;
        
        subSelect.innerHTML = '<option value="">All Sub-categories</option>';
        
        if (selectedMain && heads[selectedMain]) {
            heads[selectedMain].forEach(subCategory => {
                const option = document.createElement("option");
                option.value = subCategory;
                option.textContent = subCategory;
                subSelect.appendChild(option);
            });
        }
    } catch (error) {
        console.error("❌ Error in updateLedgerSubheads:", error);
    }
}

function loadLedger() {
    getUserEntries(d => {
        try {
            const activeEntries = d.filter(e => e.syncRemarks !== "deleted");
            
            const mainFilter = document.getElementById("ledgerMain")?.value || "";
            const subFilter = document.getElementById("ledgerSub")?.value || "";
            const fromDate = document.getElementById("fromDate")?.value;
            const toDate = document.getElementById("toDate")?.value;
            const typeFilter = document.getElementById("typeFilter")?.value || "all";
            const minAmount = parseFloat(document.getElementById("minAmountFilter")?.value) || -Infinity;
            const maxAmount = parseFloat(document.getElementById("maxAmountFilter")?.value) || Infinity;
            
            // Pagination: show 100 rows first, "Show more" adds 200. Totals always cover ALL filtered rows.
            const filterSig = [mainFilter, subFilter, fromDate, toDate, typeFilter, minAmount, maxAmount].join("|");
            if (window.ledgerSig !== filterSig) { window.ledgerSig = filterSig; window.ledgerLimit = 100; }
            if (!window.ledgerLimit) window.ledgerLimit = 100;
            
            const filtered = activeEntries.filter(e => {
                if (mainFilter && e.main !== mainFilter) return false;
                if (subFilter && e.sub !== subFilter) return false;
                if (typeFilter === "income" && e.amount < 0) return false;
                if (typeFilter === "expense" && e.amount > 0) return false;
                if (e.amount < minAmount || e.amount > maxAmount) return false;
                
                if (fromDate || toDate) {
                    const entryDate = parseDateString(e.date);
                    const from = fromDate ? new Date(fromDate) : null;
                    const to = toDate ? new Date(toDate + "T23:59:59") : null;
                    
                    if (from && entryDate < from) return false;
                    if (to && entryDate > to) return false;
                }
                
                return true;
            });
            
            // FIXED: Sort by date correctly - newest first using proper date parsing
            filtered.sort((a, b) => {
                return parseDateString(b.date) - parseDateString(a.date);
            });
            
            const total = filtered.reduce((sum, entry) => sum + entry.amount, 0);
            const incomeTotal = filtered.filter(e => e.amount > 0)
                                    .reduce((sum, e) => sum + e.amount, 0);
            const expenseTotal = filtered.filter(e => e.amount < 0)
                                    .reduce((sum, e) => sum + Math.abs(e.amount), 0);
            
            const statsElement = document.getElementById("ledgerStats");
            if (statsElement) {
                statsElement.innerHTML = `
                    Showing ${filtered.length} transactions | 
                    Total: <span style="color:${total >= 0 ? "#2e7d32" : "#c62828"}">PKR ${formatAmountPlain(Math.abs(total))}</span> |
                    Income: <span style="color:#2e7d32">PKR ${formatAmountPlain(incomeTotal)}</span> |
                    Expense: <span style="color:#c62828">PKR ${formatAmountPlain(expenseTotal)}</span>
                `;
            }
            
            const tbody = document.getElementById("ledgerList");
            if (!tbody) return;
            
            tbody.innerHTML = "";
            
            if (filtered.length === 0) {
                tbody.innerHTML = `
                    <tr>
                        <td colspan="6" style="text-align: center; padding: 15px;">
                            📭 No transactions found matching your filters.
                        </td>
                    </tr>
                `;
                return;
            }
            
            // Running balance (inside the current filter): newest row shows the filtered total,
            // each older row = balance before the newer rows' amounts were added.
            let running = total;
            filtered.forEach(e => { e.runBal = running; running -= e.amount; });
            window.lastLedgerRows = filtered.slice();
            
            const visibleRows = filtered.slice(0, window.ledgerLimit);
            visibleRows.forEach((e, i) => {
                const row = document.createElement("tr");
                row.className = e.amount < 0 ? "expense-row" : "income-row";
                
                row.innerHTML = `
                    <td data-label="Date">${escHtml(e.date)}</td>
                    <td data-label="Category">${escHtml(e.main)}</td>
                    <td data-label="Sub">${escHtml(e.sub)}</td>
                    <td data-label="Description" class="description-cell">${escHtml(e.desc)}</td>
                    <td data-label="Amount" class="${e.amount >= 0 ? 'amount-positive' : 'amount-negative'}">
                        ${e.amount >= 0 ? "+" : "-"}PKR ${formatAmountPlain(Math.abs(e.amount))}
                        <div class="run-bal">Bal: ${e.runBal < 0 ? "-" : ""}${formatAmountPlain(Math.abs(e.runBal))}</div>
                    </td>
                    <td data-label="Actions" style="text-align: center;" class="actions-cell">
                        <input type="checkbox" class="bulk-chk" data-id="${e.id}" aria-label="Select">
                        ${typeof proofButton === 'function' ? proofButton(e) : ''}
                        <button onclick="editSavedEntryFromOtherPage('${e.id}')" class="small-btn edit-btn">✏️</button>
                        <button onclick="deleteSavedEntry('${e.id}')" class="small-btn danger-btn">🗑️</button>
                    </td>
                `;
                
                tbody.appendChild(row);
            });
            if (filtered.length > visibleRows.length) {
                const remaining = filtered.length - visibleRows.length;
                const moreRow = document.createElement("tr");
                moreRow.className = "more-row";
                moreRow.innerHTML = `<td colspan="6" style="text-align:center;">
                    <button onclick="showMoreLedger()" class="primary-btn" style="margin:8px 0;">⬇️ Show more (${remaining} remaining)</button>
                    <div style="font-size:0.8rem;color:#78909c;">Showing ${visibleRows.length} of ${filtered.length}. Totals above include all ${filtered.length}.</div>
                </td>`;
                tbody.appendChild(moreRow);
            }
            if (typeof updateBulkCount === 'function') updateBulkCount();
        } catch (error) {
            console.error("❌ Error in loadLedger:", error);
            const tbody = document.getElementById("ledgerList");
            if (tbody) {
                tbody.innerHTML = `
                    <tr>
                        <td colspan="6" style="text-align: center; padding: 15px; color: #f44336;">
                            ❌ Error loading ledger data
                        </td>
                    </tr>
                `;
            }
        }
    });
}

function resetLedgerFilters() {
    try {
        document.getElementById("ledgerMain").value = "";
        document.getElementById("ledgerSub").value = "";
        document.getElementById("fromDate").value = "";
        document.getElementById("toDate").value = "";
        document.getElementById("typeFilter").value = "all";
        document.getElementById("minAmountFilter").value = "";
        document.getElementById("maxAmountFilter").value = "";
        
        updateLedgerSubheads();
        loadLedger();
    } catch (error) {
        console.error("❌ Error in resetLedgerFilters:", error);
    }
}

function exportLedger() {
    getUserEntries(d => {
        try {
            const mainFilter = document.getElementById("ledgerMain").value;
            const subFilter = document.getElementById("ledgerSub").value;
            
            const filtered = d.filter(e => {
                if (mainFilter && e.main !== mainFilter) return false;
                if (subFilter && e.sub !== subFilter) return false;
                return e.syncRemarks !== "deleted";
            });
            
            let csv = "ID,Date,Description,Main Category,Sub Category,Amount,Type,Sync Status\n";
            filtered.forEach(e => {
                const type = e.amount >= 0 ? "Income" : "Expense";
                const syncStatus = e.synced ? (e.syncRemarks === "edited" ? "Edited" : "Synced") : "Pending";
                csv += `"${exportId(e.id)}","${exportDate(e.date)}","${String(e.desc || "").replace(/\s*[›→]\s*/g, " to ")}","${e.main}","${e.sub}",${e.amount},"${type}","${syncStatus}"\n`;
            });
            
            const a = document.createElement("a");
            a.href = URL.createObjectURL(new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" }));
            const date = new Date().toISOString().split("T")[0];
            a.download = `ledger_export_${date}.csv`;
            a.click();
        } catch (error) {
            console.error("❌ Error in exportLedger:", error);
            alert("Error exporting ledger: " + error.message);
        }
    });
}

// ==================== SEARCH FUNCTIONS ====================
function updateSearchCategories() {
    try {
        const searchCategory = document.getElementById("searchCategory");
        if (!searchCategory) return;
        
        searchCategory.innerHTML = '<option value="">All Categories</option>';
        
        for (let mainCategory in heads) {
            const option = document.createElement("option");
            option.value = mainCategory;
            option.textContent = mainCategory;
            searchCategory.appendChild(option);
        }
    } catch (error) {
        console.error("❌ Error in updateSearchCategories:", error);
    }
}

function performSearch() {
    try {
        const searchTerm = document.getElementById("searchInput").value.toLowerCase().trim();
        const fromDate = document.getElementById("searchFromDate").value;
        const toDate = document.getElementById("searchToDate").value;
        const minAmount = parseFloat(document.getElementById("minAmount").value) || -Infinity;
        const maxAmount = parseFloat(document.getElementById("maxAmount").value) || Infinity;
        const typeFilter = document.getElementById("searchType").value;
        const categoryFilter = document.getElementById("searchCategory").value;
        
        getUserEntries(entries => {
            try {
                const activeEntries = entries.filter(e => e.syncRemarks !== "deleted");
                
                const filtered = activeEntries.filter(entry => {
                    if (searchTerm && !entry.desc.toLowerCase().includes(searchTerm)) {
                        return false;
                    }
                    
                    if (categoryFilter && entry.main !== categoryFilter) {
                        return false;
                    }
                    
                    if (fromDate || toDate) {
                        const entryDate = parseDateString(entry.date);
                        const from = fromDate ? new Date(fromDate) : null;
                        const to = toDate ? new Date(toDate + "T23:59:59") : null;
                        
                        if (from && entryDate < from) return false;
                        if (to && entryDate > to) return false;
                    }
                    
                    if (entry.amount < minAmount || entry.amount > maxAmount) {
                        return false;
                    }
                    
                    if (typeFilter === "income" && entry.amount <= 0) return false;
                    if (typeFilter === "expense" && entry.amount >= 0) return false;
                    
                    return true;
                });
                
                displaySearchResults(filtered, searchTerm);
            } catch (error) {
                console.error("❌ Error filtering search results:", error);
                alert("Error performing search: " + error.message);
            }
        });
    } catch (error) {
        console.error("❌ Error in performSearch:", error);
        alert("Error performing search: " + error.message);
    }
}

function displaySearchResults(results, searchTerm = "") {
    try {
        const resultsList = document.getElementById("searchResults");
        const countElement = document.getElementById("searchResultsCount");
        const totalElement = document.getElementById("searchTotal");
        
        if (!resultsList) return;
        
        results.sort((a, b) => {
            return parseDateString(b.date) - parseDateString(a.date);
        });
        
        const totalAmount = results.reduce((sum, entry) => sum + entry.amount, 0);
        if (countElement) {
            countElement.textContent = `🔍 Found ${results.length} transaction${results.length !== 1 ? "s" : ""}`;
        }
        
        if (totalElement) {
            totalElement.textContent = `💰 Total: PKR ${formatAmountPlain(Math.abs(totalAmount))}`;
            totalElement.style.color = totalAmount >= 0 ? "#2e7d32" : "#c62828";
        }
        
        resultsList.innerHTML = "";
        
        if (results.length === 0) {
            resultsList.innerHTML = '<div class="no-results">📭 No transactions found</div>';
            return;
        }
        
        const tableContainer = document.createElement("div");
        tableContainer.className = "table-container";
        tableContainer.style.height = "400px";
        tableContainer.style.maxHeight = "400px";
        tableContainer.style.overflowY = "auto";
        tableContainer.style.overflowX = "auto";
        tableContainer.style.border = "1px solid #e0e0e0";
        tableContainer.style.borderRadius = "8px";
        tableContainer.style.backgroundColor = "white";
        
        const table = document.createElement("table");
        table.className = "fixed-table";
        table.style.minWidth = "900px";
        table.style.width = "100%";
        table.style.borderCollapse = "collapse";
        
        const thead = document.createElement("thead");
        thead.style.position = "sticky";
        thead.style.top = "0";
        thead.style.zIndex = "10";
        thead.innerHTML = `
            <tr>
                <th style="width: 110px; min-width: 110px;">Date</th>
                <th style="width: 130px; min-width: 130px;">Main Category</th>
                <th style="width: 130px; min-width: 130px;">Sub Category</th>
                <th style="min-width: 250px;">Description</th>
                <th style="width: 130px; min-width: 130px;">Amount</th>
                <th style="width: 110px; min-width: 110px;">Actions</th>
            </tr>
        `;
        
        table.appendChild(thead);
        
        const tbody = document.createElement("tbody");
        
        results.forEach((entry, i) => {
            const row = document.createElement("tr");
            row.className = entry.amount < 0 ? "expense-row" : "income-row";
            
            let description = entry.desc;
            if (searchTerm) {
                const regex = new RegExp(`(${searchTerm})`, "gi");
                description = description.replace(regex, "<mark>$1</mark>");
            }
            
            row.innerHTML = `
                <td>${entry.date}</td>
                <td>${entry.main}</td>
                <td>${entry.sub}</td>
                <td style="word-wrap: break-word; white-space: normal;">${description}</td>
                <td class="${entry.amount >= 0 ? 'amount-positive' : 'amount-negative'}">
                    ${entry.amount >= 0 ? "+" : "-"}PKR ${formatAmountPlain(Math.abs(entry.amount))}
                </td>
                <td style="text-align: center;">
                    <button onclick="editSavedEntryFromOtherPage('${entry.id}')" class="small-btn edit-btn">✏️</button>
                    <button onclick="deleteSavedEntry('${entry.id}')" class="small-btn danger-btn">🗑️</button>
                </td>
            `;
            
            tbody.appendChild(row);
        });
        
        table.appendChild(tbody);
        tableContainer.appendChild(table);
        resultsList.appendChild(tableContainer);
    } catch (error) {
        console.error("❌ Error in displaySearchResults:", error);
        const resultsList = document.getElementById("searchResults");
        if (resultsList) {
            resultsList.innerHTML = '<div class="no-results" style="color: #f44336;">Error displaying search results</div>';
        }
    }
}

function clearSearch() {
    try {
        document.getElementById("searchInput").value = "";
        document.getElementById("searchFromDate").value = "";
        document.getElementById("searchToDate").value = "";
        document.getElementById("minAmount").value = "";
        document.getElementById("maxAmount").value = "";
        document.getElementById("searchType").value = "all";
        document.getElementById("searchCategory").value = "";
        
        document.getElementById("searchResults").innerHTML = "";
        document.getElementById("searchResultsCount").textContent = "🔍 Found 0 transactions";
        document.getElementById("searchTotal").textContent = "💰 Total: PKR 0.00";
    } catch (error) {
        console.error("❌ Error in clearSearch:", error);
    }
}

function quickSearch() {
    try {
        const term = prompt("Enter search term:");
        if (term) {
            showPage("search");
            document.getElementById("searchInput").value = term;
            setTimeout(() => performSearch(), 100);
        }
    } catch (error) {
        console.error("❌ Error in quickSearch:", error);
    }
}

// ==================== CATEGORY CRUD ====================
function addMainHead() {
    try {
        const mainHeadInput = document.getElementById("mainHeadInput");
        if (!mainHeadInput || !mainHeadInput.value.trim()) {
            alert("Please enter a main category name");
            return;
        }
        
        const mainHead = mainHeadInput.value.trim();
        
        if (heads[mainHead]) {
            alert("Main category already exists!");
            return;
        }
        
        heads[mainHead] = [];
        mainHeadInput.value = "";
        saveHeads();
        alert(`✅ Added main category: ${mainHead}`);
    } catch (error) {
        console.error("❌ Error in addMainHead:", error);
        alert("Error adding main category: " + error.message);
    }
}

function addSubHead() {
    try {
        const mainForSub = document.getElementById("mainForSub");
        const subHeadInput = document.getElementById("subHeadInput");
        
        if (!mainForSub || !mainForSub.value) {
            alert("Please select a main category first");
            return;
        }
        
        if (!subHeadInput || !subHeadInput.value.trim()) {
            alert("Please enter a sub category name");
            return;
        }
        
        const main = mainForSub.value;
        const sub = subHeadInput.value.trim();
        
        if (heads[main].includes(sub)) {
            alert("Sub category already exists!");
            return;
        }
        
        heads[main].push(sub);
        subHeadInput.value = "";
        saveHeads();
        alert(`✅ Added sub category: ${sub} under ${main}`);
    } catch (error) {
        console.error("❌ Error in addSubHead:", error);
        alert("Error adding sub category: " + error.message);
    }
}

function deleteMainHead(m) {
    if (!confirm(`Delete main category "${m}" and all its sub-categories?`)) {
        return;
    }
    
    try {
        delete heads[m];
        saveHeads();
        alert(`✅ Deleted main category: ${m}`);
    } catch (error) {
        console.error("❌ Error in deleteMainHead:", error);
        alert("Error deleting main category: " + error.message);
    }
}

function deleteSubHead(m, s) {
    if (!confirm(`Delete sub category "${s}" from "${m}"?`)) {
        return;
    }
    
    try {
        heads[m] = heads[m].filter(x => x !== s);
        saveHeads();
        alert(`✅ Deleted sub category: ${s}`);
    } catch (error) {
        console.error("❌ Error in deleteSubHead:", error);
        alert("Error deleting sub category: " + error.message);
    }
}

// ==================== GLOBAL FUNCTION EXPOSURE ====================
window.login = login;
window.register = register;
window.logout = logout;
window.checkAuth = checkAuth;
window.showPage = showPage;
window.addTemp = addTemp;
window.editTemp = editTemp;
window.deleteTemp = deleteTemp;
window.clearTemp = clearTemp;
window.saveAll = saveAll;
window.cancelEdit = cancelEdit;
window.addMainHead = addMainHead;
window.addSubHead = addSubHead;
window.deleteMainHead = deleteMainHead;
window.deleteSubHead = deleteSubHead;
window.updateEntrySubheads = updateEntrySubheads;
window.updateLedgerSubheads = updateLedgerSubheads;
window.loadLedger = loadLedger;
window.resetLedgerFilters = resetLedgerFilters;
window.exportLedger = exportLedger;
window.performSearch = performSearch;
window.clearSearch = clearSearch;
window.quickSearch = quickSearch;
window.editSavedEntryFromOtherPage = editSavedEntryFromOtherPage;
window.deleteSavedEntry = deleteSavedEntry;
window.syncWithCloud = syncWithCloud;
window.syncFromCloud = syncFromCloud;
window.exportToCSV = exportToCSV;
window.importFromCSV = importFromCSV;
window.testAPI = testAPI;
window.showPasteCSVDialog = showPasteCSVDialog;
window.closePasteCSVDialog = closePasteCSVDialog;
window.processPastedCSV = processPastedCSV;

window.Base61 = Base61;

console.log("✅ app.js COMPLETELY LOADED - All functions exposed to global scope");
