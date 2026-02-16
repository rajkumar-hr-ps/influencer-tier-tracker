const express = require('express');
const router = express.Router();
const followerController = require('../controllers/followerController');
const { validateCreateFollower, validateInfluencerId, validateTierFilter } = require('../middleware/validation');

router.post(
  '/:influencerId/followers',
  validateInfluencerId,
  validateCreateFollower,
  followerController.createFollower
);

router.delete(
  '/:influencerId/followers/:followerId',
  validateInfluencerId,
  followerController.unfollowInfluencer
);

router.get(
  '/:influencerId/stats',
  validateInfluencerId,
  followerController.getFollowerStats
);

router.get(
  '/:influencerId/followers',
  validateInfluencerId,
  validateTierFilter,
  followerController.listFollowers
);

router.patch(
  '/:influencerId/followers/:followerId/interact',
  validateInfluencerId,
  followerController.recordInteraction
);

module.exports = router;
