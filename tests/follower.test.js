const request = require('supertest');
const { expect } = require('chai');
const app = require('../src/index');
const followerStore = require('../src/store/followerStore');
const { randomInfluencerId, randomFollowerId, recordInteractions } = require('./helpers/testUtils');

describe('Influencer Follower Platform', function () {
  this.timeout(30000);

  beforeEach(function () {
    followerStore.resetStore();
  });

  it('should return 409 conflict when creating a duplicate active follower relationship', async function () {
    const influencerId = randomInfluencerId();
    const followerId = randomFollowerId();

    // Create the follower relationship
    const createRes = await request(app)
      .post(`/api/influencers/${influencerId}/followers`)
      .send({ followerId });
    expect(createRes.status).to.equal(201);
    expect(createRes.body.data).to.have.property('influencerId', influencerId);
    expect(createRes.body.data).to.have.property('followerId', followerId);
    expect(createRes.body.data).to.have.property('active', true);

    // Attempt to create the same relationship again
    const duplicateRes = await request(app)
      .post(`/api/influencers/${influencerId}/followers`)
      .send({ followerId });
    expect(duplicateRes.status).to.equal(409);
    expect(duplicateRes.body).to.have.property('error');
    expect(duplicateRes.body.error.toLowerCase()).to.include('already exists');

    // Verify no duplicate was created — list should have exactly 1 active follower
    const listRes = await request(app)
      .get(`/api/influencers/${influencerId}/followers`);
    expect(listRes.status).to.equal(200);
    const activeFollowers = listRes.body.data.filter(
      f => f.followerId === followerId && f.active === true
    );
    expect(activeFollowers).to.have.lengthOf(1);
  });

  it('should restore previous tier and interaction count when a user re-follows after unfollowing', async function () {
    const influencerId = randomInfluencerId();
    const followerId = randomFollowerId();

    // Step 1: Create follower
    const createRes = await request(app)
      .post(`/api/influencers/${influencerId}/followers`)
      .send({ followerId });
    expect(createRes.status).to.equal(201);
    expect(createRes.body.data.tier).to.equal('casual');
    expect(createRes.body.data.interactionCount).to.equal(0);

    // Step 2: Record enough interactions to upgrade to 'engaged' tier (threshold is 10)
    const interactionsToEngaged = 10;
    await recordInteractions(request, app, influencerId, followerId, interactionsToEngaged);

    // Verify tier upgraded to engaged
    const listAfterInteract = await request(app)
      .get(`/api/influencers/${influencerId}/followers`);
    const followerAfterInteract = listAfterInteract.body.data.find(
      f => f.followerId === followerId
    );
    expect(followerAfterInteract.tier).to.equal('engaged');
    expect(followerAfterInteract.interactionCount).to.equal(interactionsToEngaged);

    // Step 3: Unfollow
    const unfollowRes = await request(app)
      .delete(`/api/influencers/${influencerId}/followers/${followerId}`);
    expect(unfollowRes.status).to.equal(200);

    // Step 4: Re-follow
    const refollowRes = await request(app)
      .post(`/api/influencers/${influencerId}/followers`)
      .send({ followerId });
    expect(refollowRes.status).to.equal(200);

    // Assert: tier and interactionCount are restored, not reset
    const restoredFollower = refollowRes.body.data;
    expect(restoredFollower.tier).to.equal('engaged');
    expect(restoredFollower.interactionCount).to.equal(interactionsToEngaged);
    expect(restoredFollower.active).to.equal(true);
  });

  it('should reject follower creation when influencer has reached the superfan capacity limit', async function () {
    const influencerId = randomInfluencerId();
    const SUPERFAN_CAP = 10000;

    // Directly seed the store with 10,000 active superfan followers
    for (let i = 0; i < SUPERFAN_CAP; i++) {
      followerStore.create({
        influencerId: influencerId,
        followerId: `seeded-superfan-${i}`,
        tier: 'superfan',
        active: true,
        interactionCount: 50
      });
    }

    // Verify we have exactly SUPERFAN_CAP superfans
    const superfanCount = followerStore.countSuperfans(influencerId);
    expect(superfanCount).to.equal(SUPERFAN_CAP);

    // Now create a new follower that was previously a superfan and unfollowed
    const returningFollowerId = randomFollowerId();
    // Seed an inactive superfan record for this follower
    followerStore.create({
      influencerId: influencerId,
      followerId: returningFollowerId,
      tier: 'superfan',
      active: false,
      interactionCount: 55
    });

    // Attempt to reactivate — should be rejected because superfan cap is reached
    const reactivateRes = await request(app)
      .post(`/api/influencers/${influencerId}/followers`)
      .send({ followerId: returningFollowerId });

    expect(reactivateRes.status).to.equal(403);
    expect(reactivateRes.body).to.have.property('error');
    expect(reactivateRes.body.error.toLowerCase()).to.include('superfan');
    expect(reactivateRes.body.error).to.include('10000');
  });

  it('should return accurate tier breakdown counts for only active followers in stats', async function () {
    const influencerId = randomInfluencerId();

    // Create several followers with random IDs
    const followerIds = [];
    const numFollowers = 5;
    for (let i = 0; i < numFollowers; i++) {
      followerIds.push(randomFollowerId());
    }

    // Create all followers
    for (const fid of followerIds) {
      const res = await request(app)
        .post(`/api/influencers/${influencerId}/followers`)
        .send({ followerId: fid });
      expect(res.status).to.equal(201);
    }

    // Upgrade followerIds[0] to engaged (10 interactions)
    await recordInteractions(request, app, influencerId, followerIds[0], 10);

    // Upgrade followerIds[1] to superfan (50 interactions)
    await recordInteractions(request, app, influencerId, followerIds[1], 50);

    // Upgrade followerIds[2] to engaged (15 interactions)
    await recordInteractions(request, app, influencerId, followerIds[2], 15);

    // Unfollow followerIds[2] (engaged, now inactive — should NOT count)
    const unfollowRes = await request(app)
      .delete(`/api/influencers/${influencerId}/followers/${followerIds[2]}`);
    expect(unfollowRes.status).to.equal(200);

    // Unfollow followerIds[3] (casual, now inactive — should NOT count)
    const unfollowRes2 = await request(app)
      .delete(`/api/influencers/${influencerId}/followers/${followerIds[3]}`);
    expect(unfollowRes2.status).to.equal(200);

    // Expected active breakdown:
    // followerIds[0]: engaged (active)
    // followerIds[1]: superfan (active)
    // followerIds[2]: engaged (INACTIVE)
    // followerIds[3]: casual (INACTIVE)
    // followerIds[4]: casual (active)
    const expectedCasual = 1;   // followerIds[4]
    const expectedEngaged = 1;  // followerIds[0]
    const expectedSuperfan = 1; // followerIds[1]
    const expectedTotal = expectedCasual + expectedEngaged + expectedSuperfan;

    const statsRes = await request(app)
      .get(`/api/influencers/${influencerId}/stats`);
    expect(statsRes.status).to.equal(200);

    const stats = statsRes.body.data;
    expect(stats).to.have.property('influencerId', influencerId);
    expect(stats.total).to.equal(expectedTotal);
    expect(stats.tiers.casual).to.equal(expectedCasual);
    expect(stats.tiers.engaged).to.equal(expectedEngaged);
    expect(stats.tiers.superfan).to.equal(expectedSuperfan);
  });
});
