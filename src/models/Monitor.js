const mongoose = require("mongoose");
const { v4: uuidv4 } = require("uuid");

const responseLogSchema = new mongoose.Schema(
  {
    pingTime: { type: Date, default: Date.now },
    pingStatusCode: { type: Number }, // 200 success, others failure
    pingTimeTaken: { type: Number }, // ms
    pingResponse: { type: mongoose.Schema.Types.Mixed }, // response data or error message
    pingError: { type: String, default: null }, // error message if request failed
  },
  { _id: false }
);

const requestSchema = new mongoose.Schema(
  {
    apiType: { type: String, enum: ["GET", "POST", "PUT", "DELETE"], default: "GET" },
    requestBody: { type: mongoose.Schema.Types.Mixed, default: {} },
    headers: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { _id: false }
);

const monitorItemSchema = new mongoose.Schema(
  {
    uuid: { type: String, required: true, unique: true },

    name: { type: String, required: true },
    url: { type: String, required: true },

    type: {
      type: String,
      enum: ["website", "api"],
      required: true
    },

    refreshTime: { type: Number, default: 5 }, // in seconds

    status: {
      type: String,
      enum: ["active", "disabled", "blocked"],
      default: "active"
    },

    currentStatusCode: { type: Number, default: null },  // last statusCode
    lastCheckedAt: { type: Date, default: null },        // last monitoring time
    averageResponseTime: { type: Number, default: 0 },   // avg of last X pings
    lastResponse: { type: mongoose.Schema.Types.Mixed }, // full last response (optional)
    lastError: { type: String, default: null },          // last error message if failed

    occurances: { type: Number, default: 0 }, // number of times monitor was pinged
    simultaniousOccurances: { type: Number, default: 0 }, // number of times monitor was pinged without waiting for response
    parallelLimit: { type: Number, default: 0 }, // max parallel pings
    
    successCount: { type: Number, default: 0 }, // successful pings count
    failureCount: { type: Number, default: 0 }, // failed pings count
    lastTimeTaken: { type: Number, default: 0 }, // last ping response time

    request: requestSchema, // only for type = api

    responseLogs: [responseLogSchema], // ping history logs

    createdAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const monitorSchema = new mongoose.Schema(
  {
    userId: { type: String, ref: "User", required: true },

    monitors: [monitorItemSchema],

    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Monitor", monitorSchema);
