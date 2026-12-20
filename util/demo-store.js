// In-memory demo data store.
//
// Used only in demo mode (see util/config.js): no MongoDB and no secrets
// required. Data is seeded on boot and lost on restart — it exists so a
// visitor who clones this repo can log in and exercise the full API.
// Demo accounts (also documented in README.md):
//   admin@demo.local / admin1234  (role: admin)
//   user@demo.local  / user1234   (role: user)

const bcrypt = require('bcryptjs');

const now = new Date().toISOString();

const users = [
  {
    _id: 'demo-admin',
    username: 'Demo Admin',
    email: 'admin@demo.local',
    password: bcrypt.hashSync('admin1234', 10),
    role: 'admin',
    status: 'Active',
    assignedTasks: 0,
    createdAt: now,
    updatedAt: now,
  },
  {
    _id: 'demo-user',
    username: 'Demo User',
    email: 'user@demo.local',
    password: bcrypt.hashSync('user1234', 10),
    role: 'user',
    status: 'Active',
    assignedTasks: 2,
    createdAt: now,
    updatedAt: now,
  },
  {
    _id: 'demo-user-2',
    username: 'Sara Demo',
    email: 'sara@demo.local',
    password: bcrypt.hashSync('user1234', 10),
    role: 'user',
    status: 'Active',
    assignedTasks: 1,
    createdAt: now,
    updatedAt: now,
  },
];

const tasks = [
  {
    _id: 'demo-task-1',
    title: 'Prepare weekly report',
    userId: 'demo-user',
    image: '',
    description: 'Summarize this week\'s completed work for the team.',
    deadline: '2026-12-27',
    status: 'In-Progress',
    createdAt: now,
    updatedAt: now,
  },
  {
    _id: 'demo-task-2',
    title: 'Review landing page copy',
    userId: 'demo-user',
    image: '',
    description: 'Check the Arabic and English copy before publishing.',
    deadline: '2026-12-29',
    status: 'In-Progress',
    createdAt: now,
    updatedAt: now,
  },
  {
    _id: 'demo-task-3',
    title: 'Archive finished sprint board',
    userId: 'demo-user-2',
    image: '',
    description: 'Move completed cards to the archive column.',
    deadline: '2026-12-24',
    status: 'Complete',
    createdAt: now,
    updatedAt: now,
  },
];

let idCounter = 100;
const nextId = (prefix) => `${prefix}-${++idCounter}`;

// Strip the password hash before sending a user to clients.
const publicUser = (user) => {
  if (!user) return null;
  const { password, ...rest } = user;
  return rest;
};

// Mirror Mongoose populate('userId') when requested.
const publicTask = (task, populateUser) => {
  if (!populateUser) return { ...task };
  const owner = users.find((u) => u._id === task.userId);
  return { ...task, userId: publicUser(owner) || task.userId };
};

const paginate = (items, page, limit) => {
  const p = parseInt(page, 10);
  const l = parseInt(limit, 10);
  if (!p || !l) return items;
  return items.slice((p - 1) * l, p * l);
};

// Apply the filter objects built by controller/admin-filter.js and
// controller/users-filter.js ({title: {$regex}}, {deadline: {$gte,$lte}},
// {username: {$regex}}, plain equality for the rest).
const matchesFilter = (item, filter) =>
  Object.entries(filter || {}).every(([key, value]) => {
    if (value && typeof value === 'object') {
      if (value.$regex !== undefined) {
        return new RegExp(value.$regex, 'i').test(String(item[key] || ''));
      }
      if (value.$gte !== undefined && String(item[key]) < String(value.$gte)) return false;
      if (value.$lte !== undefined && String(item[key]) > String(value.$lte)) return false;
      return true;
    }
    return String(item[key]) === String(value);
  });

module.exports = { users, tasks, nextId, publicUser, publicTask, paginate, matchesFilter };
