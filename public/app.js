const socket = io();
let latencyChart = null;
let latencyData = {
    labels: [],
    datasets: [{
        label: 'Latency (ms)',
        data: [],
        borderColor: '#4a9eff',
        backgroundColor: 'rgba(74, 158, 255, 0.1)',
        tension: 0.4,
        fill: true
    }]
};

// Initialize chart
function initChart() {
    const ctx = document.getElementById('latencyChart').getContext('2d');
    latencyChart = new Chart(ctx, {
        type: 'line',
        data: latencyData,
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                }
            },
            scales: {
                x: {
                    ticks: {
                        color: '#a0a0a0',
                        font: {
                            size: 9
                        },
                        maxRotation: 0,
                        autoSkip: true
                    },
                    grid: {
                        color: '#333333'
                    }
                },
                y: {
                    ticks: {
                        color: '#a0a0a0',
                        font: {
                            size: 9
                        }
                    },
                    grid: {
                        color: '#333333'
                    },
                    beginAtZero: true
                }
            }
        }
    });
}

// Update status indicator
function updateStatus(success, latency) {
    const indicator = document.getElementById('statusIndicator');
    const dot = indicator.querySelector('.status-dot');
    const text = document.getElementById('statusText');
    
    if (success) {
        dot.className = 'status-dot online';
        text.textContent = 'Online';
    } else {
        dot.className = 'status-dot offline';
        text.textContent = 'Offline';
    }
    
    if (latency !== null) {
        document.getElementById('currentLatency').textContent = `${latency} ms`;
    } else {
        document.getElementById('currentLatency').textContent = 'N/A';
    }
}

// Update last ping time
function updateLastPingTime(timestamp) {
    const date = new Date(timestamp);
    document.getElementById('lastPingTime').textContent = date.toLocaleTimeString();
}

// Update stats
async function updateStats() {
    try {
        const response = await fetch('/api/stats');
        const stats = await response.json();
        
        document.getElementById('totalPings').textContent = stats.totalPings.toLocaleString();
        
        const successRate = stats.totalPings > 0 
            ? ((stats.successfulPings / stats.totalPings) * 100).toFixed(1)
            : 0;
        document.getElementById('successRate').textContent = `${successRate}%`;
        
        document.getElementById('totalOutages').textContent = stats.totalOutages;
        
        if (stats.currentStatus !== null) {
            updateStatus(stats.currentStatus, null);
        }
    } catch (error) {
        console.error('Error fetching stats:', error);
    }
}

// Load outages
async function loadOutages() {
    try {
        const response = await fetch('/api/outages');
        const outages = await response.json();
        
        const outagesList = document.getElementById('outagesList');
        
        if (outages.length === 0) {
            outagesList.innerHTML = '<p class="empty-state">No outages recorded yet</p>';
            return;
        }
        
        outagesList.innerHTML = outages.map(outage => {
            const startTime = new Date(outage.start_time);
            const endTime = outage.end_time ? new Date(outage.end_time) : null;
            const duration = outage.duration_ms 
                ? formatDuration(outage.duration_ms)
                : 'Ongoing...';
            
            const isActive = !outage.resolved;
            
            return `
                <div class="outage-item ${isActive ? 'active' : ''}">
                    <div class="outage-info">
                        <div class="outage-time">
                            ${startTime.toLocaleString()}
                            ${endTime ? ` - ${endTime.toLocaleString()}` : ''}
                        </div>
                        <div class="outage-duration">Duration: ${duration}</div>
                    </div>
                </div>
            `;
        }).join('');
    } catch (error) {
        console.error('Error loading outages:', error);
        document.getElementById('outagesList').innerHTML = 
            '<p class="loading">Error loading outages</p>';
    }
}

// Format duration
function formatDuration(ms) {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    
    if (hours > 0) {
        return `${hours}h ${minutes % 60}m ${seconds % 60}s`;
    } else if (minutes > 0) {
        return `${minutes}m ${seconds % 60}s`;
    } else {
        return `${seconds}s`;
    }
}

// Load recent pings for chart
async function loadRecentPings() {
    try {
        const response = await fetch('/api/pings?limit=50');
        const pings = await response.json();
        
        latencyData.labels = pings.reverse().map(ping => {
            return new Date(ping.timestamp).toLocaleTimeString();
        });
        latencyData.datasets[0].data = pings.map(ping => ping.latency || 0);
        
        if (latencyChart) {
            latencyChart.update();
        }
    } catch (error) {
        console.error('Error loading pings:', error);
    }
}

// Load ping target
async function loadPingTarget() {
    try {
        const response = await fetch('/api/ping-target');
        const data = await response.json();
        document.getElementById('pingTarget').value = data.target;
    } catch (error) {
        console.error('Error loading ping target:', error);
        document.getElementById('pingTarget').value = 'Unknown';
    }
}

// Save ping target
async function savePingTarget(target) {
    try {
        const response = await fetch('/api/ping-target', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ target })
        });
        
        if (response.ok) {
            const data = await response.json();
            document.getElementById('pingTarget').value = data.target;
        } else {
            const error = await response.json();
            console.error('Error saving ping target:', error);
            // Revert to current value
            loadPingTarget();
        }
    } catch (error) {
        console.error('Error saving ping target:', error);
        // Revert to current value
        loadPingTarget();
    }
}

// Set up ping target input handler
function setupPingTargetInput() {
    const input = document.getElementById('pingTarget');
    
    input.addEventListener('blur', () => {
        const value = input.value.trim();
        if (value) {
            savePingTarget(value);
        } else {
            // Revert to current value if empty
            loadPingTarget();
        }
    });
    
    input.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            input.blur();
        }
    });
}

// Load config and update UI
async function loadConfig() {
    try {
        const response = await fetch('/api/config');
        const config = await response.json();
        
        // Remove active class from all options
        document.querySelectorAll('.interval-option').forEach(option => {
            option.classList.remove('active');
        });
        
        // Add active class to current interval
        const activeOption = document.querySelector(`[data-interval="${config.pingInterval}"]`);
        if (activeOption) {
            activeOption.classList.add('active');
        }
    } catch (error) {
        console.error('Error loading config:', error);
    }
}

// Save config (auto-save on click)
async function saveConfig(pingInterval) {
    try {
        const response = await fetch('/api/config', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ pingInterval })
        });
        
        if (response.ok) {
            // Update UI to show active option
            document.querySelectorAll('.interval-option').forEach(option => {
                option.classList.remove('active');
            });
            const activeOption = document.querySelector(`[data-interval="${pingInterval}"]`);
            if (activeOption) {
                activeOption.classList.add('active');
            }
        } else {
            console.error('Error saving configuration');
        }
    } catch (error) {
        console.error('Error saving config:', error);
    }
}

// Set up interval option click handlers
function setupIntervalSelectors() {
    document.querySelectorAll('.interval-option').forEach(option => {
        option.addEventListener('click', () => {
            const interval = parseInt(option.getAttribute('data-interval'));
            saveConfig(interval);
        });
    });
}

// Socket.io event listeners
socket.on('pingResult', (data) => {
    updateStatus(data.success, data.latency);
    updateLastPingTime(data.timestamp);
    
    // Update chart
    if (data.latency !== null) {
        const timeLabel = new Date(data.timestamp).toLocaleTimeString();
        latencyData.labels.push(timeLabel);
        latencyData.datasets[0].data.push(data.latency);
        
        // Keep only last 50 data points
        if (latencyData.labels.length > 50) {
            latencyData.labels.shift();
            latencyData.datasets[0].data.shift();
        }
        
        if (latencyChart) {
            latencyChart.update('none');
        }
    }
    
    // Update stats on every ping
    updateStats();
});

socket.on('outageStart', (data) => {
    console.log('Outage started:', data);
    loadOutages();
    updateStats();
});

socket.on('outageEnd', (data) => {
    console.log('Outage ended:', data);
    loadOutages();
    updateStats();
});

// Handle window resize to ensure chart fits properly
window.addEventListener('resize', () => {
    if (latencyChart) {
        latencyChart.resize();
    }
});

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    initChart();
    setupIntervalSelectors();
    setupPingTargetInput();
    loadPingTarget();
    loadConfig();
    loadRecentPings();
    loadOutages();
    updateStats();
    
    // Refresh outages and stats every 30 seconds
    setInterval(() => {
        loadOutages();
        updateStats();
    }, 30000);
    
    // Ensure chart resizes after initial load
    setTimeout(() => {
        if (latencyChart) {
            latencyChart.resize();
        }
    }, 100);
});
