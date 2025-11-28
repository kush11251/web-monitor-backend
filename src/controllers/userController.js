const User = require("../models/User");

exports.getAllUsers = async (req, res) => {
  try {
    const users = await User.find().select("-password -refreshToken"); // hide sensitive fields
    return res.status(200).json({
      success: true,
      message: "All users fetched",
      data: users
    });
  } catch (err) {
    console.error("getAllUsers error", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

exports.getSingleUser = async (req, res) => {
  try {
    const user = await User.findOne({uuid: req.params.id}).select("-password -refreshToken");

    if (!user)
      return res.status(404).json({ success: false, message: "User not found" });

    return res.status(200).json({
      success: true,
      message: "User fetched",
      data: user
    });
  } catch (err) {
    console.error("getSingleUser error", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};
