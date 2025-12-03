const express = require('express');
const router = express.Router();
const alumniController = require('../controllers/alumniController');
const { admin } = require('../config/firebase');

// Middleware to verify Firebase ID Token
const verifyToken = async (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized: No token provided' });
    }

    const idToken = authHeader.split('Bearer ')[1];
    try {
        const decodedToken = await admin.auth().verifyIdToken(idToken);
        req.user = decodedToken;
        next();
    } catch (error) {
        console.error('Error verifying token:', error);
        return res.status(403).json({ error: 'Unauthorized: Invalid token' });
    }
};

// Routes
router.post('/register', verifyToken, alumniController.registerAlumni);
router.get('/status', verifyToken, alumniController.getAlumniStatus);
router.post('/webhook', alumniController.handleWebhook);

module.exports = router;
