const { validationResult } = require('express-validator');
const taskSchema = require('../models/admin');
const userSchema = require('../models/users');
const path = require('path');
const fs = require('fs');
const { isDemoMode } = require('../util/config');
const demo = require('../util/demo-store');

const fail = (next, message, statusCode) => {
  const err = new Error(message);
  err.statusCode = statusCode;
  next(err);
};

const invalidTitle = (req, res) => {
  const err = validationResult(req);
  if (!err.isEmpty()) {
    res.status(400).json({ massage: 'title invalid', errors: err.array() });
    return true;
  }
  return false;
};

exports.getTasks = async (req, res, next) => {
  const { page, limit } = req.query;
  try {
    if (isDemoMode()) {
      const filtered = demo.tasks.filter((t) => demo.matchesFilter(t, res.locals.filter));
      return res.status(200).json({
        tasks: demo.paginate(filtered, page, limit).map((t) => demo.publicTask(t, true)),
        totalItems: filtered.length,
      });
    }
    const totalItems = await taskSchema.find(res.locals.filter).countDocuments();
    const tasks = await taskSchema
      .find(res.locals.filter)
      .populate('userId')
      .skip((page - 1) * limit)
      .limit(limit)
      .sort({ updatedAt: -1 });
    res.status(200).json({ tasks, totalItems });
  } catch (err) {
    next(err);
  }
};

exports.createTask = async (req, res, next) => {
  if (invalidTitle(req, res)) return;
  try {
    const imageUrl = req.file ? req.file.path : req.body.image || '';
    if (isDemoMode()) {
      const task = {
        _id: demo.nextId('demo-task'),
        title: req.body.title,
        userId: req.body.userId,
        image: imageUrl,
        description: req.body.description,
        deadline: req.body.deadline,
        status: 'In-Progress',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      demo.tasks.push(task);
      const owner = demo.users.find((u) => u._id === task.userId);
      if (owner) owner.assignedTasks += 1;
      return res.status(201).json({ massage: 'Task Created Successfully', task: demo.publicTask(task) });
    }
    const postTask = new taskSchema({
      title: req.body.title,
      userId: req.body.userId,
      image: imageUrl,
      description: req.body.description,
      deadline: req.body.deadline,
    });
    await postTask.save();
    const user = await userSchema.findById(req.body.userId);
    if (user) {
      user.assignedTasks += 1;
      await user.save();
    }
    res.status(201).json({ massage: 'Task Created Successfully' });
  } catch (err) {
    next(err);
  }
};

exports.editTask = async (req, res, next) => {
  if (invalidTitle(req, res)) return;
  const { title, description, deadline, userId } = req.body;
  let image = req.body.image;
  if (req.file) image = req.file.path;
  try {
    if (isDemoMode()) {
      const task = demo.tasks.find((t) => t._id === req.params.id);
      if (!task) return fail(next, 'No Task Found With This ID...', 404);
      task.title = title;
      task.description = description;
      task.deadline = deadline;
      task.userId = userId;
      if (image) task.image = image;
      task.updatedAt = new Date().toISOString();
      return res.status(200).json({ massage: 'Task Updated Successfully' });
    }
    if (!image) return fail(next, 'No Image Uploaded', 422);
    const task = await taskSchema.findById(req.params.id);
    if (!task) return fail(next, 'No Task Found With This ID...', 404);
    if (image !== task.image) clearImage(task.image);
    task.title = title;
    task.description = description;
    task.deadline = deadline;
    task.userId = userId;
    task.image = image;
    await task.save();
    res.status(200).json({ massage: 'Task Updated Successfully' });
  } catch (err) {
    next(err);
  }
};

exports.deleteTask = async (req, res, next) => {
  try {
    if (isDemoMode()) {
      const index = demo.tasks.findIndex((t) => t._id === req.params.id);
      if (index === -1) return fail(next, 'No Task Found With This ID...', 404);
      const [removed] = demo.tasks.splice(index, 1);
      const owner = demo.users.find((u) => u._id === removed.userId);
      if (owner && owner.assignedTasks > 0) owner.assignedTasks -= 1;
      return res.status(200).json({ massage: 'Task Deleted Successfully' });
    }
    const task = await taskSchema.findById(req.params.id);
    if (!task) return fail(next, 'No Task Found With This ID...', 404);
    clearImage(task.image);
    await taskSchema.findByIdAndRemove(req.params.id);
    const user = await userSchema.findById(task.userId);
    if (user) {
      user.assignedTasks -= 1;
      await user.save();
    }
    res.status(200).json({ massage: 'Task Deleted Successfully' });
  } catch (err) {
    next(err);
  }
};

exports.getUserTasks = async (req, res, next) => {
  const { page, limit, status } = req.query;
  try {
    if (isDemoMode()) {
      const filtered = demo.tasks.filter(
        (t) => t.userId === req.userData.userId && (!status || t.status === status)
      );
      return res.status(200).json({
        tasks: demo.paginate(filtered, page, limit).map((t) => demo.publicTask(t)),
        totalItems: filtered.length,
      });
    }
    const query = { userId: req.userData.userId, status };
    const totalItems = await taskSchema.find(query).countDocuments();
    const tasks = await taskSchema
      .find(query)
      .skip((page - 1) * limit)
      .limit(limit)
      .sort({ updatedAt: -1 });
    res.status(200).json({ tasks, totalItems });
  } catch (err) {
    next(err);
  }
};

exports.taskDetails = async (req, res, next) => {
  try {
    if (isDemoMode()) {
      const task = demo.tasks.find((t) => t._id === req.params.id);
      if (!task) return fail(next, 'No Task Found With This ID...', 404);
      return res.status(200).json({ tasks: demo.publicTask(task) });
    }
    const task = await taskSchema.findById(req.params.id);
    if (!task) return fail(next, 'No Task Found With This ID...', 404);
    res.status(200).json({ tasks: task });
  } catch (err) {
    next(err);
  }
};

exports.completeTask = async (req, res, next) => {
  try {
    if (isDemoMode()) {
      const task = demo.tasks.find((t) => t._id === req.body.id);
      if (!task) return fail(next, 'No Task Found With This ID...', 404);
      if (task.status !== 'Complete') {
        task.status = 'Complete';
        task.updatedAt = new Date().toISOString();
        const owner = demo.users.find((u) => u._id === task.userId);
        if (owner && owner.assignedTasks > 0) owner.assignedTasks -= 1;
      }
      return res.status(200).json({ massage: 'Task Complete Successfully' });
    }
    const task = await taskSchema.findById(req.body.id);
    if (!task) return fail(next, 'No Task Found With This ID...', 404);
    task.status = 'Complete';
    await task.save();
    const user = await userSchema.findById(task.userId);
    if (user) {
      user.assignedTasks -= 1;
      await user.save();
    }
    res.status(200).json({ massage: 'Task Complete Successfully' });
  } catch (err) {
    next(err);
  }
};

const clearImage = (filePath) => {
  if (!filePath) return;
  fs.unlink(path.join(__dirname, '..', filePath), (err) => {
    if (err) console.log(err.message);
  });
};
