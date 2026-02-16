# Solution Guide — Influencer Follower Platform

## Challenge Summary

| ID       | Type | File                              | Test                                                                             | Description                                                    |
|----------|------|-----------------------------------|----------------------------------------------------------------------------------|----------------------------------------------------------------|
| CHAL-001 | Bug  | src/services/followerService.js   | should return 409 conflict when creating a duplicate active follower relationship | Duplicate check missing in service create function             |
| CHAL-002 | Bug  | src/store/followerStore.js        | should restore previous tier and interaction count when a user re-follows         | Reactivation resets tier and interactionCount to defaults       |
| CHAL-003 | Bug  | src/controllers/followerController.js | should reject follower creation when influencer has reached the superfan limit    | Controller skips superfan capacity check before creation        |
| CHAL-004 | Bug  | src/store/followerStore.js        | should return accurate tier breakdown counts for only active followers in stats   | Stats aggregation counts inactive followers in tier breakdown   |

---

## Detailed Fix Descriptions

### CHAL-001: Missing Duplicate Detection in Service Layer

**File**: `src/services/followerService.js`

**Function**: `createFollower(influencerId, followerId)`

**Problem**: The `createFollower` function always creates a new record without first checking whether an existing relationship (active or inactive) already exists for the given influencerId-followerId pair. This allows duplicate entries to be created.

**Failing Test**: `should return 409 conflict when creating a duplicate active follower relationship`

**Original (Correct) Code**:
```javascript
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
```

**Buggy Code**:
```javascript
function createFollower(influencerId, followerId) {
  const newFollower = followerStore.create({
    influencerId,
    followerId,
    tier: 'casual',
    active: true,
    interactionCount: 0
  });

  return { follower: newFollower, reactivated: false };
}
```

**Fix**: Restore the lookup logic at the beginning of the function. Before creating a new record, query the store for an existing relationship with the same influencerId and followerId using `followerStore.findByPair()`. If found and active, return `{ error: 'CONFLICT' }`. If found and inactive, delegate to the reactivation path instead of creating a new record.

**Why This Matters**: Without the duplicate check, the same follower relationship can be created multiple times, violating data integrity and causing incorrect stats aggregation.

---

### CHAL-002: Reactivation Overwrites Previous Tier Data

**File**: `src/store/followerStore.js`

**Function**: `reactivate(id)`

**Problem**: When reactivating an inactive follower record, the function overwrites `tier` to `'casual'` and `interactionCount` to `0`, destroying the historical tier progression and engagement metrics.

**Failing Test**: `should restore previous tier and interaction count when a user re-follows after unfollowing`

**Original (Correct) Code**:
```javascript
function reactivate(id) {
  const idx = followers.findIndex(f => f.id === id);
  if (idx === -1) return null;

  followers[idx].active = true;
  followers[idx].updatedAt = new Date().toISOString();

  return cloneFollower(followers[idx]);
}
```

**Buggy Code**:
```javascript
function reactivate(id) {
  const idx = followers.findIndex(f => f.id === id);
  if (idx === -1) return null;

  followers[idx].active = true;
  followers[idx].tier = 'casual';
  followers[idx].interactionCount = 0;
  followers[idx].updatedAt = new Date().toISOString();

  return cloneFollower(followers[idx]);
}
```

**Fix**: Remove the lines that overwrite `tier` and `interactionCount`. Only update `active` to `true` and `updatedAt` to the current timestamp. The tier and interaction count should be preserved from the previous inactive record.

**Why This Matters**: Users who unfollow and re-follow should retain their earned tier status and engagement history. Resetting these values breaks the user experience and loses valuable engagement data.

---

### CHAL-003: Superfan Capacity Check Not Invoked

**File**: `src/controllers/followerController.js`

**Function**: `createFollower(req, res)`

**Problem**: The controller's create handler calls the service's create method but does not check for or handle the `SUPERFAN_CAP` error response. When the service returns `{ error: 'SUPERFAN_CAP' }`, the controller falls through to the success path and returns `201` with `{ data: undefined }`.

**Failing Test**: `should reject follower creation when influencer has reached the superfan capacity limit`

**Original (Correct) Code**:
```javascript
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
```

**Buggy Code**:
```javascript
const createFollower = (req, res) => {
  try {\n    const { influencerId } = req.params;
    const { followerId } = req.body;

    const result = followerService.createFollower(influencerId, followerId);

    if (result.error === 'CONFLICT') {
      return res.status(409).json({ error: 'Follower relationship already exists and is active' });
    }

    const statusCode = result.reactivated ? 200 : 201;
    return res.status(statusCode).json({ data: result.follower });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to create follower relationship' });
  }
};
```

**Fix**: Add the missing error check after the CONFLICT check. Before returning the success response, check if `result.error === 'SUPERFAN_CAP'` and return `res.status(403).json({ error: 'Influencer has reached the maximum number of superfan-tier followers (10000)' })`.

**Why This Matters**: The superfan tier is limited to 10,000 followers per influencer to maintain exclusivity. Without this check, the limit is never enforced, allowing unlimited superfan relationships.

---

### CHAL-004: Stats Aggregation Includes Inactive Followers

**File**: `src/store/followerStore.js`

**Function**: `getStatsByTier(influencerId)`

**Problem**: The stats aggregation function filters followers by influencerId but does not filter out inactive records. This causes the tier breakdown counts to include both active and inactive followers, inflating the statistics.

**Failing Test**: `should return accurate tier breakdown counts for only active followers in stats`

**Original (Correct) Code**:
```javascript
function getStatsByTier(influencerId) {
  const activeFollowers = followers.filter(
    f => f.influencerId === influencerId && f.active === true
  );

  const stats = {
    influencerId: influencerId,
    total: activeFollowers.length,
    tiers: {
      casual: 0,
      engaged: 0,
      superfan: 0
    }
  };

  activeFollowers.forEach(f => {
    if (stats.tiers[f.tier] !== undefined) {
      stats.tiers[f.tier]++;
    }
  });

  return stats;
}
```

**Buggy Code**:
```javascript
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
```

**Fix**: Add the `&& f.active === true` condition to the filter. Change the filter from:
```javascript
f => f.influencerId === influencerId
```
to:
```javascript
f => f.influencerId === influencerId && f.active === true
```

**Why This Matters**: Stats should reflect only active follower relationships. Inactive (unfollowed) relationships should not be counted in tier breakdowns or total follower counts, as they no longer represent the current audience.

---

## Grading Criteria

| Criterion                      | Weight | Description                                                                                    |
|--------------------------------|--------|------------------------------------------------------------------------------------------------|
| Test: Duplicate prevention     | 25%    | 409 returned for duplicate active follow; no duplicate records created in store                |
| Test: Tier restoration         | 25%    | Re-follow restores previous tier and interactionCount; values not reset to defaults            |
| Test: Superfan capacity limit  | 25%    | 403 returned when superfan limit of 10,000 is reached; limit properly enforced                |
| Test: Accurate stats           | 25%    | Stats only count active followers per tier; inactive followers excluded from aggregation       |

---

## Evaluation Notes

- **Architecture**: The application uses a layered architecture (controller → service → store) with clear separation of concerns. Candidates should trace request flow across these layers to understand where each bug occurs.
- **Independence**: Each bug is localized to a single function in a single file. Fixing one bug does not affect any other test.
- **AI Assistance**: The AI assistant can help candidates understand the overall architecture, data flow, and test expectations, but should not reveal specific bug locations or provide direct fixes.
- **Debugging Strategy**: Candidates should:
  1. Run the failing tests to understand what behavior is expected
  2. Trace the request flow from the test through the controller, service, and store layers
  3. Compare the actual behavior against the expected behavior
  4. Identify which function is not behaving as expected
  5. Review the function logic and fix the issue
