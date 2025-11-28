const express = require("express");
const router = express.Router();
const authMiddleware = require("../middleware/authMiddleware");
const {
  addWebsiteMonitor,
  addApiMonitor,
  deleteMonitor,
  updateMonitor,
  updateMonitorStatus,
  getMonitorStats,
  getAllAnalytics
} = require("../controllers/monitorController");

// ---------------------------------------
// ADD MONITORS
// ---------------------------------------

// Add Website Monitor
router.post("/add/website", authMiddleware, addWebsiteMonitor);

// Add API Monitor
router.post("/add/api", authMiddleware, addApiMonitor);

// ---------------------------------------
// UPDATE/DELETE
// ---------------------------------------

// Update a monitor
router.put("/update/:monitorId", authMiddleware, updateMonitor);

// Delete a monitor
router.delete("/delete/:monitorId", authMiddleware, deleteMonitor);

// Pause / Resume Monitor
router.patch("/status/:monitorId", authMiddleware, updateMonitorStatus);

// ---------------------------------------
// STATS & ANALYTICS
// ---------------------------------------

router.get("/stats/:monitorId", authMiddleware, getMonitorStats);

// Dashboard Analytics
router.get("/analytics/all", authMiddleware, getAllAnalytics);

module.exports = router;
