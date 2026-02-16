let followers = [];
let nextId = 1;

function resetStore() {
  followers = [];
  nextId = 1;
}

function create(data) {
  const now = new Date().toISOString();
  const follower = {
    id: nextId++,
    influencerId: data.influencerId,
    followerId: data.followerId,
    tier: data.tier || 'casual',
    active: data.active !== undefined ? data.active : true,
    interactionCount: data.interactionCount || 0,
    createdAt: now,
    updatedAt: now
  };
  followers.push(follower);
  return cloneFollower(follower);
}

function findByPair(influencerId, followerId) {
  const found = followers.find(
    f => f.influencerId === influencerId && f.followerId === followerId
  );
  return found ? cloneFollower(found) : null;
}

function findById(id) {
  const found = followers.find(f => f.id === id);
  return found ? cloneFollower(found) : null;
}

function reactivate(id) {
  const idx = followers.findIndex(f => f.id === id);
  if (idx === -1) return null;

  followers[idx].active = true;
  followers[idx].tier = 'casual';
  followers[idx].interactionCount = 0;
  followers[idx].updatedAt = new Date().toISOString();

  return cloneFollower(followers[idx]);
}

function deactivate(id) {
  const idx = followers.findIndex(f => f.id === id);
  if (idx === -1) return null;

  followers[idx].active = false;
  followers[idx].updatedAt = new Date().toISOString();

  return cloneFollower(followers[idx]);
}

function update(id, updates) {
  const idx = followers.findIndex(f => f.id === id);
  if (idx === -1) return null;

  if (updates.tier !== undefined) followers[idx].tier = updates.tier;
  if (updates.interactionCount !== undefined) followers[idx].interactionCount = updates.interactionCount;
  if (updates.active !== undefined) followers[idx].active = updates.active;
  followers[idx].updatedAt = new Date().toISOString();

  return cloneFollower(followers[idx]);
}

function listActive(influencerId, tierFilter) {
  let results = followers.filter(
    f => f.influencerId === influencerId && f.active === true
  );

  if (tierFilter) {
    results = results.filter(f => f.tier === tierFilter);
  }

  return results.map(cloneFollower);
}

function countSuperfans(influencerId) {
  return followers.filter(
    f => f.influencerId === influencerId && f.active === true && f.tier === 'superfan'
  ).length;
}

function getStatsByTier(influencerId) {
  const allFollowers = followers.filter(
    f => f.influencerId === influencerId
  );

  const stats = {
    influencerId: influencerId,
    total: allFollowers.length,
    tiers: {
      casual: 0,
      engaged: 0,
      superfan: 0
    }
  };

  allFollowers.forEach(f => {
    if (stats.tiers[f.tier] !== undefined) {
      stats.tiers[f.tier]++;
    }
  });

  return stats;
}

function cloneFollower(follower) {
  return Object.assign({}, follower);
}

module.exports = {
  create,
  findByPair,
  findById,
  reactivate,
  deactivate,
  update,
  listActive,
  countSuperfans,
  getStatsByTier,
  resetStore
};
