const VALID_TIERS = ['casual', 'engaged', 'superfan'];

function validateInfluencerId(req, res, next) {
  const { influencerId } = req.params;

  if (!influencerId || typeof influencerId !== 'string' || influencerId.trim().length === 0) {
    return res.status(400).json({
      error: 'Invalid influencer ID',
      errors: [{ field: 'influencerId', message: 'influencerId is required and must be a non-empty string' }]
    });
  }

  next();
}

function validateCreateFollower(req, res, next) {
  const errors = [];
  const { followerId } = req.body;

  if (!followerId || typeof followerId !== 'string' || followerId.trim().length === 0) {
    errors.push({
      field: 'followerId',
      message: 'followerId is required and must be a non-empty string'
    });
  }

  if (req.body.followerId && req.params.influencerId === req.body.followerId) {
    errors.push({
      field: 'followerId',
      message: 'A user cannot follow themselves'
    });
  }

  if (errors.length > 0) {
    return res.status(400).json({ error: 'Validation failed', errors });
  }

  next();
}

function validateTierFilter(req, res, next) {
  const { tier } = req.query;

  if (tier && !VALID_TIERS.includes(tier)) {
    return res.status(400).json({
      error: 'Invalid tier filter',
      errors: [{
        field: 'tier',
        message: `tier must be one of: ${VALID_TIERS.join(', ')}`
      }]
    });
  }

  next();
}

module.exports = {
  validateInfluencerId,
  validateCreateFollower,
  validateTierFilter
};
