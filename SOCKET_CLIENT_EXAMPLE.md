# Socket.IO Client Integration Guide

## Installation (Frontend)
```bash
npm install socket.io-client
```

## React/Next.js Example

### 1. Create Socket Manager
```javascript
// utils/socket.js
import { io } from 'socket.io-client';

let socket = null;

export function initializeSocket(token) {
  if (socket) return socket;

  socket = io('http://localhost:3000', {
    auth: {
      token: token  // JWT token from login
    },
    transports: ['websocket', 'polling']
  });

  socket.on('connect', () => {
    // console.log('✅ Connected to WebSocket');
  });

  socket.on('disconnect', () => {
    // console.log('❌ Disconnected from WebSocket');
  });

  socket.on('connect_error', (error) => {
    console.error('Connection error:', error.message);
  });

  return socket;
}

export function getSocket() {
  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}
```

### 2. Dashboard Component Example
```javascript
// components/MonitorDashboard.jsx
import { useEffect, useState } from 'react';
import { initializeSocket, disconnectSocket, getSocket } from '../utils/socket';

export default function MonitorDashboard() {
  const [monitors, setMonitors] = useState([]);
  const [liveUpdates, setLiveUpdates] = useState([]);

  useEffect(() => {
    // Get JWT token from your auth system
    const token = localStorage.getItem('authToken');
    
    // Initialize socket connection
    const socket = initializeSocket(token);

    // Listen for monitor updates (individual monitor ping results)
    socket.on('monitor:update', (data) => {
      // console.log('📊 Monitor update:', data);
      
      // Update specific monitor in state
      setMonitors(prev => 
        prev.map(m => 
          m.uuid === data.monitor.uuid ? { ...m, ...data.monitor } : m
        )
      );

      // Add to live updates feed for graph
      setLiveUpdates(prev => [
        {
          monitorId: data.monitor.uuid,
          monitorName: data.monitor.name,
          statusCode: data.monitor.lastPing.statusCode,
          timeTaken: data.monitor.lastPing.timeTaken,
          timestamp: data.monitor.lastPing.timestamp,
          error: data.monitor.lastPing.error
        },
        ...prev.slice(0, 99) // Keep last 100 updates
      ]);
    });

    // Listen for complete analytics updates
    socket.on('analytics:update', (data) => {
      // console.log('📈 Analytics update:', data);
      // Update your analytics state
    });

    // Listen for status changes
    socket.on('monitor:status', (data) => {
      // console.log('🔄 Status change:', data);
      // Handle monitor status change
    });

    // Cleanup on unmount
    return () => {
      socket.off('monitor:update');
      socket.off('analytics:update');
      socket.off('monitor:status');
      disconnectSocket();
    };
  }, []);

  return (
    <div>
      <h1>Live Monitor Dashboard</h1>
      
      {/* Monitors List */}
      <div className="monitors-grid">
        {monitors.map(monitor => (
          <div key={monitor.uuid} className="monitor-card">
            <h3>{monitor.name}</h3>
            <p>Status: {monitor.currentStatusCode}</p>
            <p>Response Time: {monitor.lastTimeTaken}ms</p>
            <p>Uptime: {monitor.uptimePercent}%</p>
            {monitor.lastError && <p className="error">{monitor.lastError}</p>}
          </div>
        ))}
      </div>

      {/* Live Updates Feed */}
      <div className="live-feed">
        <h2>Live Updates</h2>
        {liveUpdates.map((update, idx) => (
          <div key={idx} className="update-item">
            <span>{new Date(update.timestamp).toLocaleTimeString()}</span>
            <span>{update.monitorName}</span>
            <span className={update.statusCode === 200 ? 'success' : 'error'}>
              {update.statusCode}
            </span>
            <span>{update.timeTaken}ms</span>
          </div>
        ))}
      </div>
    </div>
  );
}
```

### 3. Graph Component Example (Chart.js/Recharts)
```javascript
// components/LiveResponseTimeGraph.jsx
import { useEffect, useState } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts';
import { getSocket } from '../utils/socket';

export default function LiveResponseTimeGraph({ monitorId }) {
  const [graphData, setGraphData] = useState([]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    socket.on('monitor:update', (data) => {
      // Only add data for this specific monitor
      if (data.monitor.uuid === monitorId) {
        setGraphData(prev => [
          ...prev,
          {
            time: new Date(data.monitor.lastPing.timestamp).toLocaleTimeString(),
            responseTime: data.monitor.lastPing.timeTaken,
            statusCode: data.monitor.lastPing.statusCode,
            timestamp: data.monitor.lastPing.timestamp
          }
        ].slice(-50)); // Keep last 50 data points
      }
    });

    return () => {
      socket.off('monitor:update');
    };
  }, [monitorId]);

  return (
    <div>
      <h3>Live Response Time</h3>
      <LineChart width={800} height={400} data={graphData}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="time" />
        <YAxis label={{ value: 'Response Time (ms)', angle: -90, position: 'insideLeft' }} />
        <Tooltip />
        <Legend />
        <Line 
          type="monotone" 
          dataKey="responseTime" 
          stroke="#8884d8" 
          strokeWidth={2}
          dot={{ fill: '#8884d8' }}
          animationDuration={300}
        />
      </LineChart>
    </div>
  );
}
```

### 4. Vanilla JavaScript Example
```javascript
// For non-React apps
import { io } from 'socket.io-client';

const token = 'your-jwt-token';

const socket = io('http://localhost:3000', {
  auth: { token }
});

socket.on('connect', () => {
  // console.log('Connected!');
});

socket.on('monitor:update', (data) => {
  // console.log('Monitor update:', data);
  
  // Update your UI
  updateMonitorCard(data.monitor);
  updateGraph(data.monitor.lastPing);
});

function updateMonitorCard(monitor) {
  document.getElementById(monitor.uuid).innerHTML = `
    <h3>${monitor.name}</h3>
    <p>Status: ${monitor.currentStatusCode}</p>
    <p>Response: ${monitor.lastTimeTaken}ms</p>
    <p>Uptime: ${monitor.uptimePercent}%</p>
  `;
}

function updateGraph(pingData) {
  // Add to your chart library (Chart.js, D3, etc.)
  myChart.data.labels.push(new Date(pingData.timestamp).toLocaleTimeString());
  myChart.data.datasets[0].data.push(pingData.timeTaken);
  myChart.update();
}
```

## Socket Events Reference

### Events from Server → Client

| Event | Description | Data Structure |
|-------|-------------|----------------|
| `monitor:update` | Real-time update after each monitor ping | `{ timestamp, monitor: {...} }` |
| `analytics:update` | Complete analytics update | `{ timestamp, data: {...} }` |
| `monitor:status` | Monitor status changed | `{ timestamp, monitorId, status }` |

### Events from Client → Server

| Event | Description | Data |
|-------|-------------|------|
| `request:analytics` | Request current analytics | None |

## Environment Variables

Add to your `.env` file:
```env
FRONTEND_URL=http://localhost:3000
```

## CORS Configuration

If your frontend is on a different domain, update the CORS origin in `src/socket/socketManager.js`:
```javascript
cors: {
  origin: "https://your-frontend-domain.com",
  methods: ["GET", "POST"],
  credentials: true
}
```

## Testing Connection

Use this HTML file to test your WebSocket connection:
```html
<!DOCTYPE html>
<html>
<head>
  <title>Socket Test</title>
  <script src="https://cdn.socket.io/4.5.4/socket.io.min.js"></script>
</head>
<body>
  <h1>Socket.IO Test</h1>
  <div id="status">Disconnected</div>
  <div id="updates"></div>

  <script>
    const token = prompt('Enter your JWT token:');
    
    const socket = io('http://localhost:3000', {
      auth: { token }
    });

    socket.on('connect', () => {
      document.getElementById('status').innerHTML = '✅ Connected';
    });

    socket.on('monitor:update', (data) => {
      const div = document.createElement('div');
      div.innerHTML = `
        <strong>${data.monitor.name}</strong>: 
        ${data.monitor.lastPing.statusCode} - 
        ${data.monitor.lastPing.timeTaken}ms
      `;
      document.getElementById('updates').prepend(div);
    });
  </script>
</body>
</html>
```

## Notes

- Socket connection is authenticated using JWT token
- Each user only receives updates for their own monitors
- Updates are emitted in real-time after each monitor ping
- Connection automatically reconnects on network issues
