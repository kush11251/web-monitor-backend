const jwt = require('jsonwebtoken');

// module.exports = (payload) => {
//   const secret = process.env.JWT_SECRET;
//   if (!secret) throw new Error('JWT_SECRET not set in .env');
//   const expiresIn = process.env.JWT_EXPIRES_IN || '7d';
//   return jwt.sign(payload, secret, { expiresIn });
// };

module.exports = function generateToken(user) {
  // console.log('Generating tokens for payload:', user);

  const payload = {
    uuid: user.uuid,
    email: user.email,
    role: user.role
  };

  const accessToken = jwt.sign(
    payload,
    process.env.JWT_SECRET,
    { expiresIn: "15m" }
  );

  // console.log('Access Token generated:', accessToken);

  const refreshToken = jwt.sign(
    { uuid: user.uuid },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: "7d" }
  );

  return { accessToken, refreshToken };
};
