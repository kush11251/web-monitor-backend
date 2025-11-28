const Monitor = require("../models/Monitor");
const { startMonitorScheduler, stopMonitorScheduler } = require("../utils/scheduler");
const { v4: uuidv4 } = require("uuid");

/**
 * ADD WEBSITE MONITOR
 */
exports.addWebsiteMonitor = async (req, res) => {
  try {
    const userId = req.user.uuid;

    // console.log("User ID for monitor addition:", userId);

    const { name, url, refreshTime, occurances, parallelLimit } = req.body;

    // console.log("Adding website monitor:", { name, url, refreshTime, occurances, parallelLimit });

    let monitorDoc = await Monitor.findOne({ userId: userId });
    if (!monitorDoc) monitorDoc = new Monitor({ userId, monitors: [] });

    const monitorItem = {
      uuid: uuidv4(),
      name,
      url,
      type: "website",
      refreshTime,
      occurances: occurances || 0,
      parallelLimit: parallelLimit || 1,
      status: "active"
    };

    monitorDoc.monitors.push(monitorItem);
    await monitorDoc.save();

    const createdMonitor = monitorDoc.monitors[monitorDoc.monitors.length - 1];

    // Verify userId matches
    if (String(monitorDoc.userId) !== String(userId)) {
      return res.status(403).json({ success: false, message: "Unauthorized access" });
    }

    if (createdMonitor.status === "active") {
      startMonitorScheduler(userId, createdMonitor);
    }

    return res.status(201).json({
      success: true,
      message: "Website monitor added successfully",
      data: createdMonitor
    });
  } catch (err) {
    console.error("addWebsiteMonitor error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

/**
 * ADD API MONITOR
 */
exports.addApiMonitor = async (req, res) => {
  try {
    const userId = req.user.uuid;

    // console.log("User ID for API monitor addition:", userId);

    const {
      name,
      url,
      refreshTime,
      occurances,
      parallelLimit,
      apiType,
      headers,
      requestBody
    } = req.body;

    let monitorDoc = await Monitor.findOne({ userId: userId });
    if (!monitorDoc) monitorDoc = new Monitor({ userId, monitors: [] });

    const monitorItem = {
      uuid: uuidv4(),
      name,
      url,
      type: "api",
      refreshTime,
      occurances: occurances || 0,
      parallelLimit: parallelLimit || 1,
      status: "active",
      request: {
        apiType,
        headers,
        requestBody
      }
    };

    monitorDoc.monitors.push(monitorItem);
    await monitorDoc.save();

    const createdMonitor = monitorDoc.monitors[monitorDoc.monitors.length - 1];

    // Verify userId matches
    if (String(monitorDoc.userId) !== String(userId)) {
      return res.status(403).json({ success: false, message: "Unauthorized access" });
    }

    if (createdMonitor.status === "active") {
      startMonitorScheduler(userId, createdMonitor);
    }

    return res.status(201).json({
      success: true,
      message: "API monitor added successfully",
      data: createdMonitor
    });
  } catch (err) {
    console.error("addApiMonitor error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

/**
 * DELETE MONITOR
 */
exports.deleteMonitor = async (req, res) => {
  try {
    const { monitorId } = req.params;
    const userId = req.user.uuid;

    const monitorRecord = await Monitor.findOne({ userId: userId });
    if (!monitorRecord)
      return res.status(404).json({ success: false, message: "Monitor data not found" });

    // Verify userId matches
    if (String(monitorRecord.userId) !== String(userId)) {
      return res.status(403).json({ success: false, message: "Unauthorized access" });
    }

    const monitor = monitorRecord.monitors.find(m => m.uuid === monitorId);
    if (!monitor)
      return res.json({ success: false, message: "Monitor not found" });

    // STOP SCHEDULER BEFORE DELETING
    stopMonitorScheduler(monitorId);

    monitorRecord.monitors = monitorRecord.monitors.filter(
      m => m.uuid !== monitorId
    );

    await monitorRecord.save();

    return res.status(200).json({
      success: true,
      message: "Monitor deleted successfully"
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * UPDATE MONITOR + RESTART IF ACTIVE
 */
exports.updateMonitor = async (req, res) => {
  try {
    const { monitorId } = req.params;
    const userId = req.user.uuid;

    const monitorRecord = await Monitor.findOne({ userId: userId });
    if (!monitorRecord)
      return res.status(404).json({ success: false, message: "Monitor record not found" });

    // Verify userId matches
    if (String(monitorRecord.userId) !== String(userId)) {
      return res.status(403).json({ success: false, message: "Unauthorized access" });
    }

    let monitor = monitorRecord.monitors.find(m => m.uuid === monitorId);
    if (!monitor)
      return res.status(404).json({ success: false, message: "Monitor not found" });

    Object.assign(monitor, req.body);
    monitorRecord.updatedAt = new Date();
    await monitorRecord.save();

    // STOP existing scheduler before restart
    stopMonitorScheduler(monitorId);

    // Restart only if monitor is active
    if (monitor.status === "active") {
      startMonitorScheduler(userId, monitor);
    }

    return res.status(200).json({
      success: true,
      message: "Monitor updated successfully",
      data: monitor
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * PAUSE / RESUME MONITOR
 */
exports.updateMonitorStatus = async (req, res) => {
  try {
    const { monitorId } = req.params;
    const { status } = req.body;
    const userId = req.user.uuid;

    if (!["active", "disabled"].includes(status))
      return res.status(400).json({ success: false, message: "Invalid status" });

    const monitorRecord = await Monitor.findOne({ userId: userId });
    if (!monitorRecord)
      return res.status(404).json({ success: false, message: "Monitor record not found" });

    // Verify userId matches
    if (String(monitorRecord.userId) !== String(userId)) {
      return res.status(403).json({ success: false, message: "Unauthorized access" });
    }

    let monitor = monitorRecord.monitors.find(m => m.uuid === monitorId);
    if (!monitor)
      return res.status(404).json({ success: false, message: "Monitor not found" });

    monitor.status = status;
    monitorRecord.updatedAt = new Date();
    await monitorRecord.save();

    // STOP scheduler when disabled
    if (status === "disabled") {
      stopMonitorScheduler(monitorId);
    }
    // START scheduler when resumed
    else if (status === "active") {
      startMonitorScheduler(userId, monitor);
    }

    return res.status(200).json({
      success: true,
      message: `Monitor ${status === "active" ? "resumed" : "paused"}`,
      data: monitor
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * MONITOR STATS
 */
exports.getMonitorStats = async (req, res) => {
  try {
    const { monitorId } = req.params;
    const userId = req.user.uuid;

    const monitorRecord = await Monitor.findOne({ userId: userId });
    if (!monitorRecord)
      return res.status(404).json({ success: false, message: "Monitor record not found" });

    // Verify userId matches
    if (String(monitorRecord.userId) !== String(userId)) {
      return res.status(403).json({ success: false, message: "Unauthorized access" });
    }

    const monitor = monitorRecord.monitors.find(m => m.uuid === monitorId);
    if (!monitor)
      return res.json({ success: false, message: "Monitor not found" });

    const totalPings = monitor.responseLogs.length;
    const successPings = monitor.responseLogs.filter(log => log.pingStatusCode === 200).length;

    const uptime = totalPings === 0 ? 0 : ((successPings / totalPings) * 100).toFixed(2);

    return res.status(200).json({
      success: true,
      message: "Monitor stats retrieved",
      data: {
        uuid: monitor.uuid,
        name: monitor.name,
        type: monitor.type,
        url: monitor.url,
        lastCheckedAt: monitor.lastCheckedAt,
        currentStatusCode: monitor.currentStatusCode,
        averageResponseTime: monitor.averageResponseTime,
        totalPings,
        successPings,
        uptimePercent: uptime,
        lastResponse: monitor.lastResponse,
        lastError: monitor.lastError,
        lastTimeTaken: monitor.lastTimeTaken,
        responseLogs: monitor.responseLogs.slice(-200) // Return last 200 logs for historical data
      }
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * USER DASHBOARD ANALYTICS
 */
exports.getAllAnalytics = async (req, res) => {
  try {
    const userId = req.user.uuid;

    // console.log("Fetching dashboard analytics for user:", req.user);

    const monitorRecord = await Monitor.findOne({ userId: userId });
    if (!monitorRecord)
      return res.status(404).json({ success: false, message: "No monitor found" });

    // Verify userId matches
    if (String(monitorRecord.userId) !== String(userId)) {
      return res.status(403).json({ success: false, message: "Unauthorized access" });
    }

    const monitors = monitorRecord.monitors;

    let totalMonitors = monitors.length;
    let active = monitors.filter(m => m.status === "active").length;
    let paused = monitors.filter(m => m.status === "disabled").length;

    let totalUptime = 0;
    let totalResponseTime = 0;
    let count = 0;

    // Build monitor list with stats
    const monitorsList = monitors.map(m => {
      const total = m.responseLogs.length;
      const success = m.responseLogs.filter(l => l.pingStatusCode === 200).length;
      const uptime = total === 0 ? 0 : ((success / total) * 100).toFixed(2);

      totalUptime += parseFloat(uptime);
      totalResponseTime += m.averageResponseTime || 0;
      count++;

      return {
        uuid: m.uuid,
        name: m.name,
        type: m.type,
        url: m.url,
        status: m.status,
        refreshTime: m.refreshTime,
        lastCheckedAt: m.lastCheckedAt,
        currentStatusCode: m.currentStatusCode,
        averageResponseTime: m.averageResponseTime,
        lastTimeTaken: m.lastTimeTaken,
        lastError: m.lastError,
        totalPings: total,
        successPings: success,
        failurePings: total - success,
        uptimePercent: uptime,
        occurances: m.occurances,
        parallelLimit: m.parallelLimit,
        createdAt: m.createdAt
      };
    });

    return res.status(200).json({
      success: true,
      message: "Dashboard analytics loaded",
      data: {
        userId: monitorRecord.userId,
        totalMonitors,
        activeMonitors: active,
        pausedMonitors: paused,
        averageUptime: count ? (totalUptime / count).toFixed(2) : 0,
        averageResponseTime: count ? (totalResponseTime / count).toFixed(2) : 0,
        monitors: monitorsList
      }
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};
