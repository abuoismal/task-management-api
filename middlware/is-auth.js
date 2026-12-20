const jwt = require('jsonwebtoken');
const { getJwtSecret } = require('../util/config');

module.exports = (req, res, next) => {
    if (!req.get('Authorization')) {
        const error = new Error('Not Authenticated..');
        error.statusCode = 401;
        throw error;
    }
    const token = req.get('Authorization').split(' ')[1];
    let decodeToken;
    try {
        decodeToken = jwt.verify(token, getJwtSecret());
        req.userData = decodeToken;
    } catch (err) {
        err.statusCode = 401;
        throw err;
    }
    if (!decodeToken) {
        const error = new Error('Not Authenticated');
        error.statusCode = 401;
        throw error;
    }
    next();
};
