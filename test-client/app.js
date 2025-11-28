let socket = null;
const monitors = new Map();
let updateCount = 0;

// DOM elements
const statusIndicator = document.getElementById('statusIndicator');
const statusText = document.getElementById('statusText');
const tokenInput = document.getElementById('tokenInput');
const connectBtn = document.getElementById('connectBtn');
const disconnectBtn = document.getElementById('disconnectBtn');
const errorMessage = document.getElementById('errorMessage');
const monitorsContainer = document.getElementById('monitorsContainer');
const statsContainer = document.getElementById('statsContainer');
const updatesContainer = document.getElementById('updatesContainer');

/**
 * Connect to WebSocket server
 */
function connectSocket() {
    const token = tokenInput.value.trim();
    
    if (!token) {
        showError('Please enter a JWT token');
        return;
    }

    clearError();
    updateStatus('connecting', 'Connecting...');
    
    try {
        socket = io('http://localhost:3000', {
            auth: {
                token: token
            },
            transports: ['websocket', 'polling']
        });

        socket.on('connect', () => {
            // console.log('✅ Connected to WebSocket server');
            updateStatus('connected', 'Connected');
            connectBtn.disabled = true;
            disconnectBtn.disabled = false;
            tokenInput.disabled = true;
            clearError();
        });

        socket.on('disconnect', () => {
            // console.log('❌ Disconnected from WebSocket server');
            updateStatus('disconnected', 'Disconnected');
            connectBtn.disabled = false;
            disconnectBtn.disabled = true;
            tokenInput.disabled = false;
        });

        socket.on('connect_error', (error) => {
            console.error('Connection error:', error.message);
            showError(`Connection failed: ${error.message}`);
            updateStatus('disconnected', 'Connection Failed');
            connectBtn.disabled = false;
            disconnectBtn.disabled = true;
            tokenInput.disabled = false;
        });

        // Listen for monitor updates
        socket.on('monitor:update', (data) => {
            // console.log('📊 Monitor update received:', data);
            handleMonitorUpdate(data);
        });

        // Listen for analytics updates
        socket.on('analytics:update', (data) => {
            // console.log('📈 Analytics update received:', data);
            handleAnalyticsUpdate(data);
        });

        // Listen for status changes
        socket.on('monitor:status', (data) => {
            // console.log('🔄 Status change received:', data);
            handleStatusChange(data);
        });

    } catch (error) {
        console.error('Error connecting:', error);
        showError(`Error: ${error.message}`);
    }
}

/**
 * Disconnect from WebSocket server
 */
function disconnectSocket() {
    if (socket) {
        socket.disconnect();
        socket = null;
        monitors.clear();
        updateCount = 0;
        monitorsContainer.innerHTML = '<div class="empty-state">No monitors connected yet</div>';
        statsContainer.innerHTML = '<div class="empty-state">Waiting for data...</div>';
        updatesContainer.innerHTML = '<div class="empty-state">Waiting for updates...</div>';
    }
}

/**
 * Update connection status
 */
function updateStatus(status, text) {
    statusText.textContent = text;
    
    if (status === 'connected') {
        statusIndicator.classList.add('connected');
    } else {
        statusIndicator.classList.remove('connected');
    }
}

/**
 * Show error message
 */
function showError(message) {
    errorMessage.innerHTML = `<div class="error-message">${message}</div>`;
}

/**
 * Clear error message
 */
function clearError() {
    errorMessage.innerHTML = '';
}

/**
 * Handle monitor update event
 */
function handleMonitorUpdate(data) {
    const monitor = data.monitor;
    
    // Store/update monitor data
    monitors.set(monitor.uuid, monitor);
    
    // Update monitors display
    renderMonitors();
    
    // Update statistics
    renderStatistics();
    
    // Add to live feed
    addToLiveFeed(monitor);
}

/**
 * Handle analytics update event
 */
function handleAnalyticsUpdate(data) {
    // console.log('Analytics data:', data);
    // You can add custom handling for analytics updates here
}

/**
 * Handle status change event
 */
function handleStatusChange(data) {
    // console.log('Status changed:', data);
    // Update the monitor status in the UI
    if (monitors.has(data.monitorId)) {
        const monitor = monitors.get(data.monitorId);
        monitor.status = data.status;
        renderMonitors();
    }
}

/**
 * Render monitors list
 */
function renderMonitors() {
    if (monitors.size === 0) {
        monitorsContainer.innerHTML = '<div class="empty-state">No monitors yet</div>';
        return;
    }

    let html = '';
    monitors.forEach((monitor) => {
        const statusClass = monitor.currentStatusCode === 200 ? 'success' : 'error';
        html += `
            <div class="monitor-item">
                <div class="monitor-name">${monitor.name}</div>
                <div class="monitor-stats">
                    <div class="stat">
                        <span class="stat-label">Status</span>
                        <span class="stat-value ${statusClass}">${monitor.currentStatusCode || 'N/A'}</span>
                    </div>
                    <div class="stat">
                        <span class="stat-label">Response Time</span>
                        <span class="stat-value">${monitor.lastTimeTaken || 0}ms</span>
                    </div>
                    <div class="stat">
                        <span class="stat-label">Uptime</span>
                        <span class="stat-value">${monitor.uptimePercent || 0}%</span>
                    </div>
                    <div class="stat">
                        <span class="stat-label">Total Pings</span>
                        <span class="stat-value">${monitor.totalPings || 0}</span>
                    </div>
                </div>
                ${monitor.lastError ? `<div class="error" style="margin-top: 8px; font-size: 12px;">Error: ${monitor.lastError}</div>` : ''}
            </div>
        `;
    });

    monitorsContainer.innerHTML = html;
}

/**
 * Render statistics
 */
function renderStatistics() {
    let totalMonitors = monitors.size;
    let activeMonitors = 0;
    let totalUptime = 0;
    let totalResponseTime = 0;

    monitors.forEach((monitor) => {
        if (monitor.status === 'active') activeMonitors++;
        totalUptime += parseFloat(monitor.uptimePercent || 0);
        totalResponseTime += parseFloat(monitor.lastTimeTaken || 0);
    });

    const avgUptime = totalMonitors > 0 ? (totalUptime / totalMonitors).toFixed(2) : 0;
    const avgResponseTime = totalMonitors > 0 ? (totalResponseTime / totalMonitors).toFixed(2) : 0;

    statsContainer.innerHTML = `
        <div class="monitor-stats" style="grid-template-columns: repeat(2, 1fr);">
            <div class="stat">
                <span class="stat-label">Total Monitors</span>
                <span class="stat-value">${totalMonitors}</span>
            </div>
            <div class="stat">
                <span class="stat-label">Active</span>
                <span class="stat-value success">${activeMonitors}</span>
            </div>
            <div class="stat">
                <span class="stat-label">Avg Uptime</span>
                <span class="stat-value">${avgUptime}%</span>
            </div>
            <div class="stat">
                <span class="stat-label">Avg Response</span>
                <span class="stat-value">${avgResponseTime}ms</span>
            </div>
            <div class="stat">
                <span class="stat-label">Updates Received</span>
                <span class="stat-value">${updateCount}</span>
            </div>
        </div>
    `;
}

/**
 * Add monitor update to live feed
 */
function addToLiveFeed(monitor) {
    updateCount++;

    if (!monitor.lastPing) return;

    const timestamp = new Date(monitor.lastPing.timestamp);
    const timeStr = timestamp.toLocaleTimeString();
    const statusClass = monitor.lastPing.statusCode === 200 ? 'success' : 'error';

    const updateItem = document.createElement('div');
    updateItem.className = 'update-item';
    updateItem.innerHTML = `
        <div class="update-time">${timeStr}</div>
        <div class="update-monitor">${monitor.name}</div>
        <div class="update-status ${statusClass}">${monitor.lastPing.statusCode}</div>
        <div class="update-time-taken">${monitor.lastPing.timeTaken}ms</div>
    `;

    // Clear empty state if present
    if (updatesContainer.querySelector('.empty-state')) {
        updatesContainer.innerHTML = '';
    }

    // Add to top of feed
    updatesContainer.insertBefore(updateItem, updatesContainer.firstChild);

    // Keep only last 100 updates
    while (updatesContainer.children.length > 100) {
        updatesContainer.removeChild(updatesContainer.lastChild);
    }
}

// Check for saved token on page load
window.addEventListener('DOMContentLoaded', () => {
    const savedToken = localStorage.getItem('monitor_jwt_token');
    if (savedToken) {
        tokenInput.value = savedToken;
    }

    // Save token when it changes
    tokenInput.addEventListener('input', () => {
        localStorage.setItem('monitor_jwt_token', tokenInput.value);
    });
});
