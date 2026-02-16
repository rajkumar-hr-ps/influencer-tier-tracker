const crypto = require('crypto');

function randomId() {
  return crypto.randomBytes(8).toString('hex');
}

function randomInfluencerId() {
  return 'inf-' + randomId();
}

function randomFollowerId() {
  return 'fol-' + randomId();
}

/**
 * Record N interactions for a given influencer-follower pair.
 * Returns the response of the last interaction.
 */
async function recordInteractions(request, app, influencerId, followerId, count) {
  let lastRes;
  for (let i = 0; i < count; i++) {
    lastRes = await request(app)
      .patch(`/api/influencers/${influencerId}/followers/${followerId}/interact`);
  }
  return lastRes;
}

module.exports = {
  randomId,
  randomInfluencerId,
  randomFollowerId,
  recordInteractions
};
