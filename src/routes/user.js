const express = require("express");
const router = express.Router();
const authMiddleware = require("../middleware/authMiddleware");
const { getAllUsers, getSingleUser } = require("../controllers/userController");

router.get("/", authMiddleware, getAllUsers);          // GET all users
router.get("/:id", authMiddleware, getSingleUser);     // GET one user

module.exports = router;
