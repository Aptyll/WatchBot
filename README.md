# WatchBot

![WatchBot Interface](./public/Watchbot.png)

A simple, real-time uptime monitoring dashboard that continuously pings network targets and displays connectivity status, latency, and outage history.

## What It Does

WatchBot monitors internet connectivity by sending ping requests to a target (IP address or hostname) at regular intervals. It displays:

- **Real-time status**: Green dot when online, red dot when offline
- **Latency tracking**: Shows ping response times in milliseconds
- **Outage history**: Logs when and how long outages lasted
- **Visual charts**: Graph showing latency over time
- **Statistics**: Success rate, total pings, outage count

## How It Works

1. **Ping Monitoring**: The server continuously pings your chosen target (default: 8.8.8.8 - Google's DNS)
2. **Real-time Updates**: Results are sent to the web interface using WebSocket connections
3. **Data Storage**: Ping results and outages are stored in memory (resets when server restarts)
4. **Web Dashboard**: Modern dark-themed interface shows all monitoring data

## Quick Start

### Install Dependencies
```bash
npm install
```

### Start the Server
```bash
npm start
```

### Open in Browser
Navigate to `http://localhost:3000`

The dashboard will immediately start monitoring Google's DNS server (8.8.8.8) and display real-time status.

## Configuration

### Change Ping Target
- Click on the IP address in the status card (next to the status dot)
- Type any valid hostname or IP address
- Press Enter or click away to save
- The monitor will restart with the new target

### Change Ping Interval
- Use the 3-panel selector in the Config section
- Choose between 1 second, 5 seconds, or 10 seconds intervals
- Changes save automatically

## Features

- **Real-time Monitoring**: Updates every few seconds without page refresh
- **Responsive Design**: Works on desktop and mobile devices
- **Dark Theme**: Modern, easy-on-the-eyes interface
- **Outage Tracking**: Automatically detects and logs connection outages
- **Chart Visualization**: See latency trends over time
- **Statistics Dashboard**: Track uptime percentage and performance metrics

## Example Targets

You can monitor any network target that responds to ping requests:

- `8.8.8.8` - Google DNS (default)
- `google.com` - Google's website
- `1.1.1.1` - Cloudflare DNS
- `192.168.1.1` - Your router
- `localhost` - Your own computer

## Technology

- **Backend**: Node.js + Express + Socket.io
- **Frontend**: Vanilla JavaScript + Chart.js
- **Styling**: CSS with dark theme
- **Ping**: Uses the `ping` npm package for ICMP requests

## Development

For development with auto-restart:
```bash
npm run dev
```

The server runs on port 3000 by default. You can change this by setting the `PORT` environment variable.
