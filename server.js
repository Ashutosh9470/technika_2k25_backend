const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const dotenv = require('dotenv');
const alumniRoutes = require('./src/routes/alumniRoutes');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(bodyParser.json());

// Routes
app.use('/alumni', alumniRoutes);
// Also support the specific path requested if needed, or just map it in routes
// Requested: POST /payments/tiqr/webhook
// My route is /alumni/webhook. I'll add a specific alias for the webhook if strict path is needed.
app.post('/payments/tiqr/webhook', alumniRoutes.stack.find(r => r.route.path === '/webhook').route.stack[0].handle);
// Actually, cleaner to just mount it:
const alumniController = require('./src/controllers/alumniController');
app.post('/payments/tiqr/webhook', alumniController.handleWebhook);

// Basic health check
app.get('/', (req, res) => {
    res.send('Technika 2k25 Alumni Backend is running');
});

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
