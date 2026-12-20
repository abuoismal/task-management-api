const { validationResult } = require('express-validator');
const User = require('../models/users');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { isDemoMode, getJwtSecret } = require('../util/config');
const demo = require('../util/demo-store');

const signToken = (user) =>
  jwt.sign({ email: user.email, userId: user._id.toString() }, getJwtSecret(), {
    expiresIn: '1h',
  });

const fail = (next, message, statusCode) => {
  const err = new Error(message);
  err.statusCode = statusCode;
  next(err);
};

exports.login = async (req, res, next) => {
  const error = validationResult(req);
  if (!error.isEmpty()) {
    const err = new Error('Validation Failed');
    err.statusCode = 422;
    err.data = error.array();
    return next(err);
  }
  const { email, password, role } = req.body;
  try {
    const user = isDemoMode()
      ? demo.users.find((u) => u.email === email)
      : await User.findOne({ email });
    if (!user) return fail(next, 'A user with this email could be not found', 401);
    const matched = await bcrypt.compare(password, user.password);
    if (!matched) return fail(next, 'Wrong password', 401);
    if (role && user.role !== role) return fail(next, 'Invalid User Role', 401);
    if (user.role === 'user' && user.status !== 'Active') {
      return fail(next, 'Your Account is In-Active .. Please Contact with Adminstrator', 401);
    }
    res.status(200).json({ userId: user._id.toString(), token: signToken(user) });
  } catch (err) {
    if (!err.statusCode) err.statusCode = 500;
    next(err);
  }
};

exports.register = async (req, res, next) => {
  const error = validationResult(req);
  if (!error.isEmpty()) {
    const err = new Error('Validation Failed');
    err.statusCode = 422;
    err.data = error.array();
    return next(err);
  }
  const { email, username, password } = req.body;
  try {
    const existing = isDemoMode()
      ? demo.users.find((u) => u.email === email)
      : await User.findOne({ email });
    if (existing) return fail(next, 'A user with this email already exist', 400);
    const hash = await bcrypt.hash(password, 12);
    let user;
    if (isDemoMode()) {
      user = {
        _id: demo.nextId('demo-user'),
        username,
        email,
        password: hash,
        role: 'user',
        status: 'Active',
        assignedTasks: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      demo.users.push(user);
    } else {
      user = await new User({ email, password: hash, username }).save();
    }
    res.status(201).json({ userId: user._id.toString(), token: signToken(user) });
  } catch (err) {
    if (!err.statusCode) err.statusCode = 500;
    next(err);
  }
};

exports.getUsers = async (req, res, next) => {
  const { page, limit } = req.query;
  try {
    if (isDemoMode()) {
      const filtered = demo.users.filter(
        (u) => u._id !== req.userData.userId && demo.matchesFilter(u, res.locals.userfilter)
      );
      return res.status(200).json({
        users: demo.paginate(filtered, page, limit).map(demo.publicUser),
        totalItems: filtered.length,
      });
    }
    const query = { ...res.locals.userfilter, _id: { $ne: req.userData.userId } };
    const totalItems = await User.find(query).countDocuments();
    const users = await User.find(query)
      .select('-password')
      .sort({ updatedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit);
    res.status(200).json({ users, totalItems });
  } catch (err) {
    next(err);
  }
};

exports.deleteUser = async (req, res, next) => {
  try {
    if (isDemoMode()) {
      const index = demo.users.findIndex((u) => u._id === req.params.id);
      if (index === -1) return fail(next, 'No User Found With This ID...', 404);
      demo.users.splice(index, 1);
      return res.status(200).json({ massage: 'User Deleted Successfully' });
    }
    const user = await User.findById(req.params.id);
    if (!user) return fail(next, 'No User Found With This ID...', 404);
    await User.findByIdAndRemove(req.params.id);
    res.status(200).json({ massage: 'User Deleted Successfully' });
  } catch (err) {
    next(err);
  }
};

exports.changeUserStatus = async (req, res, next) => {
  const { id, status } = req.body;
  try {
    if (isDemoMode()) {
      const user = demo.users.find((u) => u._id === id);
      if (!user) return fail(next, 'A user with this email could be not found', 401);
      user.status = status === 'Active' ? 'In-Active' : 'Active';
      user.updatedAt = new Date().toISOString();
      return res.status(200).json({
        user: demo.publicUser(user),
        massage: 'User Status Changed Successfully',
      });
    }
    const user = await User.findById(id);
    if (!user) return fail(next, 'A user with this email could be not found', 401);
    user.status = status === 'Active' ? 'In-Active' : 'Active';
    const saved = await user.save();
    res.status(200).json({ user: saved, massage: 'User Status Changed Successfully' });
  } catch (err) {
    next(err);
  }
};
