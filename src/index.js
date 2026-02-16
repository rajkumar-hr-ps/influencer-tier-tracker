const express = require('express');
const cors = require('cors');
const followerRoutes = require('./routes/followerRoutes');

const app = express();

app.use(cors());
app.use(express.json());

app.use('/api/influencers', followerRoutes);

app.use((err, req, res, next) => {
  console.error('Unhandled error:', err.message);
  res.status(500).json({ error: 'Internal server error' });
});

const PORT = process.env.PORT || 3000;

if (process.env.NODE_ENV !== 'test') {
  app.listen(PORT, () => {
    console.log(`Influencer platform API running on port ${PORT}`);
  });
}

module.exports = app;
