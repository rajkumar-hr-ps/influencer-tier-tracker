const followerService = require('../services/followerService');

const createFollower = (req, res) => {
  try {
    const { influencerId } = req.params;
    const { followerId } = req.body;

    const result = followerService.createFollower(influencerId, followerId);

    if (result.error === 'CONFLICT') {
      return res.status(409).json({ error: 'Follower relationship already exists and is active' });
    }

    if (result.error === 'SUPERFAN_CAP') {
      return res.status(403).json({ error: 'Influencer has reached the maximum number of superfan-tier followers (10000)' });
    }

    const statusCode = result.reactivated ? 200 : 201;
    return res.status(statusCode).json({ data: result.follower });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to create follower relationship' });
  }
};

const unfollowInfluencer = (req, res) => {
  try {
    const { influencerId, followerId } = req.params;
    const result = followerService.unfollowInfluencer(influencerId, followerId);

    if (result.error === 'NOT_FOUND') {
      return res.status(404).json({ error: 'Active follower relationship not found' });
    }

    return res.status(200).json({ message: 'Deleted successfully' });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to unfollow influencer' });
  }
};

const listFollowers = (req, res) => {
  try {
    const { influencerId } = req.params;
    const { tier } = req.query;
    const followers = followerService.listFollowers(influencerId, tier);
    return res.status(200).json({ data: followers });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to list followers' });
  }
};

const getFollowerStats = (req, res) => {
  try {
    const { influencerId } = req.params;
    const stats = followerService.getFollowerStats(influencerId);
    return res.status(200).json({ data: stats });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to get follower stats' });
  }
};

const recordInteraction = (req, res) => {
  try {
    const { influencerId, followerId } = req.params;
    const result = followerService.recordInteraction(influencerId, followerId);

    if (result.error === 'NOT_FOUND') {
      return res.status(404).json({ error: 'Active follower relationship not found' });
    }

    return res.status(200).json({ data: result.follower });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to record interaction' });
  }
};

module.exports = {
  createFollower,
  unfollowInfluencer,
  listFollowers,
  getFollowerStats,
  recordInteraction
};
