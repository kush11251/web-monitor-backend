const cron = require("node-cron");
const Monitor = require("../models/Monitor");
const { pingWebsite, pingApi } = require("./pingService");
const { emitMonitorUpdate, isUserConnected } = require("../socket/socketManager");

const activeCronJobs = {}; // Store cron jobs per monitor UUID

/**
 * INITIALIZE ALL ACTIVE MONITORS ON SERVER START
 */
async function initializeMonitors() {
  try {
    // console.log("🚀 Initializing active monitors...");
    const allMonitorDocs = await Monitor.find({});
    
    let totalInitialized = 0;
    for (const doc of allMonitorDocs) {
      for (const monitor of doc.monitors) {
        if (monitor.status === "active") {
          await startMonitorScheduler(doc.userId, monitor);
          totalInitialized++;
        }
      }
    }
    
    // console.log(`✅ Initialized ${totalInitialized} active monitor(s)`);
  } catch (err) {
    console.error("❌ Error initializing monitors:", err);
  }
}

/**
 * START SCHEDULER FOR A SPECIFIC USER + MONITOR
 */
async function startMonitorScheduler(userId, monitor) {
  try {
    const seconds = monitor.refreshTime || 5;
    const uuid = monitor.uuid;

    if (!uuid) {
      // console.log("❌ Monitor has no UUID. Cannot create scheduler.");
      return;
    }

    // Stop old cron if already running
    if (activeCronJobs[uuid]) {
      activeCronJobs[uuid].stop();
      delete activeCronJobs[uuid];
    }

    // If monitor is disabled, do not schedule
    if (monitor.status === "disabled") {
      // console.log(`⏸️ Monitor disabled - Scheduler not started for: ${monitor.name}`);
      return;
    }

    const schedule = `*/${seconds} * * * * *`;

    // console.log(`⏳ Scheduler started for ${monitor.name} every ${seconds} seconds`);

    const job = cron.schedule(schedule, async () => {
      // console.log(`🔁 Running scheduled check for ${monitor.name}`);

      const monDoc = await Monitor.findOne({ userId });
      if (!monDoc) return;

      const monItem = monDoc.monitors.find(m => m.uuid === uuid);
      if (!monItem || monItem.status === "disabled") return;

      // Parallel Load Simulation
      const parallel = monItem.parallelLimit || 1;
      const pingPromises = [];
      for (let i = 0; i < parallel; i++) {
        pingPromises.push(runPing(userId, monItem));
      }
      // Wait for all parallel pings to complete (but don't block the cron job)
      Promise.all(pingPromises).catch(err => {
        console.error(`Error in parallel ping execution for ${monItem.name}:`, err);
      });
    });

    activeCronJobs[uuid] = job;
    job.start();
  } catch (err) {
    console.error("Scheduler Error:", err);
  }
}

/**
 * EXECUTE PING OPERATION
 */
async function runPing(userId, monitor) {
  try {
    const { type, url, uuid } = monitor;

    let pingResult;

    if (type === "website") {
      pingResult = await pingWebsite(url);
    } else {
      pingResult = await pingApi(
        url,
        monitor.request.apiType,
        monitor.request.headers,
        monitor.request.requestBody
      );
    }

    const doc = await Monitor.findOne({ userId });
    if (!doc) return;

    const item = doc.monitors.find(m => m.uuid === uuid);
    if (!item) return;

    item.occurances += 1;
    item.lastCheckedAt = new Date();
    item.currentStatusCode = pingResult.statusCode;
    item.lastResponse = pingResult.response || null;
    item.lastError = pingResult.error || null;
    item.lastTimeTaken = pingResult.timeTaken || 0;

    // Add to logs with response data
    item.responseLogs.push({
      pingStatusCode: pingResult.statusCode,
      pingTimeTaken: pingResult.timeTaken,
      pingTime: new Date(),
      pingResponse: pingResult.response || null,
      pingError: pingResult.error || null
    });

    // Keep logs manageable
    if (item.responseLogs.length > 1000) {
      item.responseLogs.shift();
    }

    // Count uptime%
    if (pingResult.statusCode === 200) item.successCount += 1;
    else item.failureCount += 1;
    
    // Calculate average response time from recent logs
    const recentLogs = item.responseLogs.slice(-100); // Last 100 pings
    if (recentLogs.length > 0) {
      const avgTime = recentLogs.reduce((sum, log) => sum + (log.pingTimeTaken || 0), 0) / recentLogs.length;
      item.averageResponseTime = Math.round(avgTime);
    } else {
      item.averageResponseTime = 0;
    }

    await doc.save();

    // console.log(`📡 Ping done for ${monitor.name} | ${pingResult.statusCode}`);
    
    // Emit real-time update to connected user

    // console.log("Checking if user is connected for monitor update:", String(userId));

    if (isUserConnected(String(userId))) {
        // console.log(`Emitting monitor update to user: ${userId}`);

      const total = item.responseLogs.length;
      const success = item.responseLogs.filter(l => l.pingStatusCode === 200).length;
      const uptime = total === 0 ? 0 : ((success / total) * 100).toFixed(2);
      
      emitMonitorUpdate(String(userId), {
        uuid: item.uuid,
        name: item.name,
        type: item.type,
        url: item.url,
        status: item.status,
        lastCheckedAt: item.lastCheckedAt,
        currentStatusCode: item.currentStatusCode,
        lastTimeTaken: item.lastTimeTaken,
        lastError: item.lastError,
        averageResponseTime: item.averageResponseTime,
        totalPings: total,
        successPings: success,
        failurePings: total - success,
        uptimePercent: uptime,
        occurances: item.occurances,
        // Include last ping details for graph
        lastPing: {
          statusCode: pingResult.statusCode,
          timeTaken: pingResult.timeTaken,
          timestamp: new Date(),
          error: pingResult.error
        }
      });
    }
  } catch (err) {
    console.error("Ping Error:", err);
  }
}

/**
 * STOP SCHEDULER FOR A MONITOR
 */
function stopMonitorScheduler(uuid) {
  if (activeCronJobs[uuid]) {
    activeCronJobs[uuid].stop();
    delete activeCronJobs[uuid];
    // console.log(`🛑 Scheduler stopped for monitor UUID: ${uuid}`);
  }
}

module.exports = {
  startMonitorScheduler,
  stopMonitorScheduler,
  initializeMonitors,
};
