// simple validator helpers (you can replace with express-validator / joi later)
exports.validateSignup = (body) => {
  const { email, password } = body;
  if (!email || !password) return 'email and password required';
  if (String(password).length < 6) return 'password must be at least 6 characters';
  return null;
};
