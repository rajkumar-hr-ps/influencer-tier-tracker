const followerStore = require('../store/followerStore');

const SUPERFAN_CAP = 10000;

const TIER_THRESHOLDS = {
  engaged: 10,
  superfan: 50
};

function determineTierUpgrade(currentTier, interactionCount) {
  if (interactionCount >= TIER_THRESHOLDS.superfan) {
    return 'superfan';
  }
  if (interactionCount >= TIER_THRESHOLDS.engaged) {
    return 'engaged';
  }
  return currentTier;
}

function createFollower(influencerId, followerId) {
  const existing = followerStore.findByPair(influencerId, followerId);

  if (existing) {
    if (existing.active) {
      return { error: 'CONFLICT' };
    }

    if (existing.tier === 'superfan') {
      const superfanCount = followerStore.countSuperfans(influencerId);
      if (superfanCount >= SUPERFAN_CAP) {
        return { error: 'SUPERFAN_CAP' };
      }
    }

    const reactivated = followerStore.reactivate(existing.id);
    return { follower: reactivated, reactivated: true };
  }

  const superfanCount = followerStore.countSuperfans(influencerId);
  if (superfanCount >= SUPERFAN_CAP) {
    // New followers start as casual, so this won't block them.
    // But we still check in case of edge cases.
  }

  const newFollower = followerStore.create({
    influencerId,
    followerId,
    tier: 'casual',
    active: true,
    interactionCount: 0
  });

  return { follower: newFollower, reactivated: false };
}

function unfollowInfluencer(influencerId, followerId) {
  const existing = followerStore.findByPair(influencerId, followerId);

  if (!existing || !existing.active) {
    return { error: 'NOT_FOUND' };
  }

  followerStore.deactivate(existing.id);
  return { success: true };
}

function listFollowers(influencerId, tierFilter) {
  return followerStore.listActive(influencerId, tierFilter);
}

function getFollowerStats(influencerId) {
  return followerStore.getStatsByTier(influencerId);
}

function recordInteraction(influencerId, followerId) {
  const existing = followerStore.findByPair(influencerId, followerId);

  if (!existing || !existing.active) {
    return { error: 'NOT_FOUND' };
  }

  const newCount = existing.interactionCount + 1;
  const newTier = determineTierUpgrade(existing.tier, newCount);

  if (newTier === 'superfan' && existing.tier !== 'superfan') {
    const superfanCount = followerStore.countSuperfans(influencerId);
    if (superfanCount >= SUPERFAN_CAP) {
      const updated = followerStore.update(existing.id, {
        interactionCount: newCount
      });
      return { follower: updated };
    }
  }

  const updated = followerStore.update(existing.id, {
    interactionCount: newCount,
    tier: newTier
  });

  return { follower: updated };
}

module.exports = {
  createFollower,
  unfollowInfluencer,
  listFollowers,
  getFollowerStats,
  recordInteraction
};
