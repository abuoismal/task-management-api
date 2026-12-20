const express = require('express');
const cors = require('cors'); // 👈

const tasksRoute = require("./routes/admin")
const authRoute = require("./routes/auth")
const app = express()
const bodyParser = require("body-parser")
const { connectDB, isDBConnected, dbState } = require('./util/database')
const { isDemoMode } = require('./util/config')
const multer = require('multer')
const path = require("path")
const swaggerUi = require('swagger-ui-express');
const swaggerJsDoc = require("swagger-jsdoc");
const swaggerDocument = require('./swagger.json');
require("dotenv").config();
const port = process.env.PORT || 3000;

app.use(cors({
  origin: '*',
  methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.options('*', cors());


const fileStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'images');
  },
  filename: (req, file, cb) => {
    cb(null, file.originalname);
  }
});

const fileFilter = (req, file, cb) => {
  if (
    file.mimetype === 'image/png' ||
    file.mimetype === 'image/jpg' ||
    file.mimetype === 'image/jpeg'
  ) {
    cb(null, true);
  } else {
    cb(null, false);
  }
};

app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerDocument));
app.use(bodyParser.json()); // application/json
app.use(
  multer({ storage: fileStorage, fileFilter: fileFilter }).single('image')
);
app.use('/images', express.static(path.join(__dirname, 'images')));

// Liveness: the process is up. Always 200 while the server runs.
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    mode: isDemoMode() ? 'demo' : 'mongo',
    db: isDemoMode() ? 'demo-in-memory' : dbState(),
  });
});

// Readiness: 200 only when MongoDB is connected, 503 otherwise.
// Point the platform health check (e.g. Render) at this path.
app.get('/health/ready', (req, res) => {
  if (isDemoMode()) {
    return res.status(200).json({ status: 'ready', mode: 'demo', db: 'demo-in-memory' });
  }
  if (isDBConnected()) {
    return res.status(200).json({ status: 'ready', db: dbState() });
  }
  return res.status(503).json({ status: 'not-ready', db: dbState() });
});

// Fail fast with a clear 503 instead of hanging when the DB is down.
const requireDB = (req, res, next) => {
  if (isDemoMode()) return next();
  if (!isDBConnected()) {
    return res.status(503).json({ message: 'Database unavailable' });
  }
  next();
};

app.use('/tasks', requireDB, tasksRoute)
app.use('/auth', requireDB, authRoute)

app.use((error, req, res, next) => {
  const status = error.statusCode || 500;
  const message = error.message;
  res.status(status).json({ message: message });
});

// Listen immediately so /health responds even if MongoDB is unreachable;
// connect in parallel with retries instead of blocking startup on the DB.
app.listen(port, () => {
  console.log(`Server listening on port ${port}`);
});
if (isDemoMode()) {
  console.log('Demo mode: in-memory data, seeded demo accounts (see README). Data resets on restart.');
} else {
  connectDB();
}
