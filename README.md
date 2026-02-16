# Influencer Follower Platform

Fix the bugs in an Express.js REST API that manages follower relationships for an influencer platform with tiered status levels.

## Context

You are working on an enterprise influencer platform that tracks follower relationships with tiered status levels: **casual**, **engaged**, and **superfan**. Tiers automatically upgrade based on interaction frequency. The API allows users to follow/unfollow influencers, record interactions, and view follower statistics.

The development team has reported several issues with the follower management endpoints. The application starts and runs without errors, but multiple business rules are not functioning correctly. Your task is to identify and fix the bugs so that all tests pass.

## Functionality Requirements

1. **Duplicate Prevention**: When a user attempts to follow an influencer they are already actively following, the system should return a `409 Conflict` error. No duplicate follower records should be created for the same influencer-follower pair.

2. **Tier Restoration on Re-follow**: When a user who previously unfollowed an influencer decides to re-follow, the system should reactivate the existing relationship and **restore the previous tier and interaction count** — not reset them to defaults.

3. **Superfan Capacity Limit**: An influencer cannot have more than **10,000** active superfan-tier followers at any given time. If a follow or re-follow would result in exceeding this limit, the request should be rejected with a `403 Forbidden` status.

4. **Accurate Stats Aggregation**: The stats endpoint must return follower counts broken down by tier, counting **only active followers** (excluding those who have unfollowed).

## Data Model

| Field            | Type    | Description                                              |
|------------------|---------|----------------------------------------------------------|
| id               | integer | Auto-incrementing unique identifier                      |
| influencerId     | string  | Unique identifier of the influencer being followed       |
| followerId       | string  | Unique identifier of the user who is following           |
| tier             | string  | Current tier: `casual`, `engaged`, or `superfan`         |
| active           | boolean | Whether the relationship is currently active             |
| interactionCount | integer | Number of interactions for tier upgrade tracking         |
| createdAt        | string  | ISO 8601 timestamp of initial creation                   |
| updatedAt        | string  | ISO 8601 timestamp of last modification                  |

### Tier Upgrade Thresholds

- **casual** → **engaged**: 10 or more interactions
- **engaged** → **superfan**: 50 or more interactions

## API Endpoints

### POST /api/influencers/:influencerId/followers
Create a new follower relationship.

```
POST /api/influencers/inf-123/followers
Body: { "followerId": "user-456" }

Response (201):
{
  "data": {
    "id": 1,
    "influencerId": "inf-123",
    "followerId": "user-456",
    "tier": "casual",
    "active": true,
    "interactionCount": 0,
    "createdAt": "2024-01-15T10:30:00.000Z",
    "updatedAt": "2024-01-15T10:30:00.000Z"
  }
}
```

```
POST /api/influencers/inf-123/followers
Body: { "followerId": "user-456" }

Response (409):
{ "error": "Follower relationship already exists" }
```

### DELETE /api/influencers/:influencerId/followers/:followerId
Unfollow (soft delete — sets active to false).

```
DELETE /api/influencers/inf-123/followers/user-456

Response (200):
{ "data": { "message": "Successfully unfollowed" } }
```

### GET /api/influencers/:influencerId/followers
List active followers with optional `?tier=casual` filter.

```
GET /api/influencers/inf-123/followers?tier=engaged

Response (200):
{
  "data": [ ... ],
  "total": 3
}
```

### GET /api/influencers/:influencerId/stats
Get real-time follower counts by tier.

```
GET /api/influencers/inf-123/stats

Response (200):
{
  "data": {
    "influencerId": "inf-123",
    "totalActive": 150,
    "tiers": {
      "casual": 100,
      "engaged": 40,
      "superfan": 10
    }
  }
}
```

### PATCH /api/influencers/:influencerId/followers/:followerId/interact
Record an interaction (increments count, may upgrade tier).

```
PATCH /api/influencers/inf-123/followers/user-456/interact

Response (200):
{
  "data": {
    "id": 1,
    "influencerId": "inf-123",
    "followerId": "user-456",
    "tier": "engaged",
    "active": true,
    "interactionCount": 10,
    "updatedAt": "2024-01-15T11:00:00.000Z"
  }
}
```

## Setup

```
npm install && npm test
```

## Notes

- Handle all edge test cases written in `tests/*.test.js`
- All data is stored in-memory — no database is required
- The application should not crash; all endpoints should remain functional
- Focus on understanding the data flow between layers to locate the issues
