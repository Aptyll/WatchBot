const ping = require('ping');

class PingMonitor {
  constructor(dataStore, io) {
    this.dataStore = dataStore;
    this.io = io;
    this.interval = dataStore.config.pingInterval || 5000;
    this.intervalId = null;
    this.currentOutage = null;
    this.isRunning = false;
  }

  async ping() {
    try {
      const result = await ping.promise.probe(this.dataStore.pingTarget || '8.8.8.8', {
        timeout: 3,
        min_reply: 1
      });
      
      const latency = result.time !== 'unknown' ? parseInt(result.time) : null;
      const success = result.alive;
      const timestamp = new Date();
      
      // Store ping result in memory
      const pingResult = {
        id: this.dataStore.pingResults.length + 1,
        timestamp,
        success,
        latency,
        error_message: success ? null : 'Host unreachable'
      };
      
      this.dataStore.pingResults.push(pingResult);
      
      // Keep only last 1000 ping results to prevent memory issues
      if (this.dataStore.pingResults.length > 1000) {
        this.dataStore.pingResults.shift();
      }
      
      // Handle outage tracking
      this.handleOutageTracking(success, timestamp);
      
      // Emit real-time update via Socket.io
      this.io.emit('pingResult', {
        timestamp,
        success,
        latency,
        errorMessage: success ? null : 'Host unreachable'
      });
      
      return { success, latency, timestamp };
    } catch (error) {
      console.error('Ping error:', error);
      const timestamp = new Date();
      
      // Store failed ping
      const pingResult = {
        id: this.dataStore.pingResults.length + 1,
        timestamp,
        success: false,
        latency: null,
        error_message: error.message
      };
      
      this.dataStore.pingResults.push(pingResult);
      
      // Keep only last 1000 ping results
      if (this.dataStore.pingResults.length > 1000) {
        this.dataStore.pingResults.shift();
      }
      
      // Handle outage tracking
      this.handleOutageTracking(false, timestamp);
      
      // Emit error update
      this.io.emit('pingResult', {
        timestamp,
        success: false,
        latency: null,
        errorMessage: error.message
      });
      
      return { success: false, latency: null, timestamp };
    }
  }

  handleOutageTracking(success, timestamp) {
    if (!success && !this.currentOutage) {
      // Start new outage
      const outage = {
        id: this.dataStore.nextOutageId++,
        start_time: timestamp,
        end_time: null,
        duration_ms: null,
        resolved: false
      };
      
      this.dataStore.outages.push(outage);
      this.currentOutage = outage;
      
      // Emit outage start event
      this.io.emit('outageStart', {
        id: outage.id,
        startTime: timestamp
      });
      
    } else if (success && this.currentOutage) {
      // End current outage
      const endTime = timestamp;
      const duration = endTime - this.currentOutage.start_time;
      
      this.currentOutage.end_time = endTime;
      this.currentOutage.duration_ms = duration;
      this.currentOutage.resolved = true;
      
      // Emit outage end event
      this.io.emit('outageEnd', {
        id: this.currentOutage.id,
        startTime: this.currentOutage.start_time,
        endTime,
        duration
      });
      
      this.currentOutage = null;
    }
  }

  start() {
    if (this.isRunning) {
      return;
    }
    
    this.isRunning = true;
    // Initial ping
    this.ping();
    
    // Set up interval
    this.intervalId = setInterval(() => {
      this.ping();
    }, this.interval);
    
    console.log(`Ping monitor started with interval: ${this.interval}ms`);
  }

  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
      this.isRunning = false;
      console.log('Ping monitor stopped');
    }
  }

  updateInterval(newInterval) {
    const wasRunning = this.isRunning;
    this.stop();
    this.interval = newInterval;
    if (wasRunning) {
      this.start();
    }
  }

  getPingTarget() {
    return this.dataStore.pingTarget || '8.8.8.8';
  }

  updatePingTarget(newTarget) {
    const wasRunning = this.isRunning;
    this.stop();
    this.dataStore.pingTarget = newTarget;
    if (wasRunning) {
      this.start();
    }
  }
}

module.exports = PingMonitor;
