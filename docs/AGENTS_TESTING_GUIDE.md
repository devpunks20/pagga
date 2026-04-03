# Partners & Agents Marketplace - Testing Guide

## Step-by-Step Testing Instructions

### Step 1: Database Migration

First, run migrations to create the new tables:

```go
// Option A: Add to your migration file or run in Go
package main

import (
    "pagga_backend/app/internal/models"
    "pagga_backend/app/internal/db"
)

func main() {
    db := database.NewPostgresDB(cfg, &log)

    // Run auto-migration
    db.AutoMigrate(
        &models.Partner{},
        &models.AIAgent{},
        &models.PartnerAgent{},
        &models.AgentTask{},
        &models.AgentWebhook{},
    )
}
```

**Option B: Direct SQL (if you prefer)**

```sql
-- This will be auto-created by GORM, but you can run it manually:
CREATE TABLE partners (
    id SERIAL PRIMARY KEY,
    external_id VARCHAR(255) UNIQUE NOT NULL,
    user_id VARCHAR(255) NOT NULL,
    legal_name VARCHAR(255) NOT NULL,
    -- ... (see full schema in PARTNERS_AGENTS_SETUP.md)
);

CREATE TABLE ai_agents (
    id SERIAL PRIMARY KEY,
    external_id VARCHAR(255) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    -- ... (see full schema)
);

-- etc.
```

### Step 2: Start the Backend

```bash
cd pagga_backend
go run app/cmd/main/main.go
```

**Expected output:**
```
[INFO] logger initialized
[INFO] config initialized
[INFO] database connected successfully
[INFO] storage initialized
[INFO] services container initialized
[INFO] starting HTTP server on port 8080
```

The marketplace will auto-initialize with 6 agents on startup!

### Step 3: Get Authentication Token

You'll need a JWT token. If you have Privy auth set up:

```bash
# Login via Privy or get token from your frontend
export TOKEN="your_jwt_token_here"
```

Or for testing, you can temporarily bypass auth (NOT for production):

```go
// In middleware/auth.go - ONLY FOR TESTING
func JWTAuthMiddleware(cfg *config.Config) gin.HandlerFunc {
    return func(c *gin.Context) {
        // TEMPORARY: Set a test user ID
        c.Set("user_id", "test_user_123")
        c.Next()
    }
}
```

### Step 4: Test Agents Marketplace

#### 4.1 List All Available Agents

```bash
curl http://localhost:8080/api/v1/agents \
  -H "Authorization: Bearer $TOKEN"
```

**Expected Response:**
```json
{
  "agents": [
    {
      "id": 1,
      "externalId": "agt_...",
      "name": "Contract Generator",
      "slug": "contract-generator",
      "category": "Legal",
      "capabilities": [
        "Generate contracts from templates",
        "Custom clause suggestions",
        "Multi-party contract support"
      ],
      "pricingModel": "usage",
      "priceAmount": 5.00,
      "status": "active",
      "isFeatured": true,
      "totalPartners": 1243,
      "totalTasksCompleted": 15678
    },
    // ... 5 more agents
  ],
  "total": 6
}
```

✅ **Success Check:** You should see 6 agents

#### 4.2 Filter Agents by Category

```bash
# Legal agents only
curl "http://localhost:8080/api/v1/agents?category=Legal" \
  -H "Authorization: Bearer $TOKEN"

# Free agents only
curl "http://localhost:8080/api/v1/agents?pricingModel=free" \
  -H "Authorization: Bearer $TOKEN"
```

✅ **Success Check:**
- Legal category: 2 agents (Contract Generator, Compliance Monitor)
- Free pricing: 1 agent (Intelligence Dashboard)

#### 4.3 Get Agent Details

```bash
curl http://localhost:8080/api/v1/agents/1 \
  -H "Authorization: Bearer $TOKEN"
```

**Expected Response:**
```json
{
  "id": 1,
  "name": "Contract Generator",
  "configSchema": {
    "type": "object",
    "properties": {
      "autoGenerate": {
        "type": "boolean",
        "description": "Auto-generate contracts when triggered"
      }
    }
  },
  "defaultConfig": {
    "autoGenerate": false,
    "defaultTemplate": "template-nda-001"
  }
}
```

✅ **Success Check:** See full agent configuration schema

### Step 5: Test Partner Management

#### 5.1 Create Partner from Questionnaire

```bash
curl -X POST http://localhost:8080/api/v1/partners \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "legalName": "Test Company Inc",
    "dba": "TestCo",
    "industry": "Technology",
    "businessType": "LLC",
    "website": "https://testco.com",
    "country": "United States",
    "state": "California",
    "city": "San Francisco",
    "isWeb3Native": true,
    "blockchains": ["Ethereum", "Polygon"],
    "acceptsCrypto": true,
    "primaryWallet": "0x742d35Cc6634C0532925a3b844Bc9e7523a3A4F",
    "companySize": "1-10",
    "primaryGoal": "Automate legal operations",
    "challenges": ["Contract management", "Compliance tracking"],
    "desiredAgents": ["Contract Generator", "Compliance Monitor"],
    "primaryContactName": "Jane Doe",
    "primaryContactEmail": "jane@testco.com",
    "primaryContactRole": "CEO",
    "profileCompletionMethod": "questionnaire"
  }'
```

**Expected Response:**
```json
{
  "id": 1,
  "externalId": "ptr_abc123...",
  "legalName": "Test Company Inc",
  "industry": "Technology",
  "status": "active",
  "profileCompletedAt": "2026-02-13T...",
  "createdAt": "2026-02-13T..."
}
```

✅ **Success Check:** Partner created with ID 1

**Save the partner ID for next steps!**

#### 5.2 Test File Upload - JSON

Create a test file:

```bash
cat > test_partner.json << 'EOF'
{
  "legalName": "Beta Corp",
  "industry": "FinTech",
  "businessType": "C-Corp",
  "email": "ceo@betacorp.com",
  "website": "https://beta.com",
  "blockchains": ["Solana", "Arbitrum"],
  "isWeb3Native": true,
  "companySize": "11-50"
}
EOF
```

Upload it:

```bash
curl -X POST http://localhost:8080/api/v1/partners/import \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@test_partner.json"
```

**Expected Response:**
```json
{
  "partner": {
    "id": 2,
    "externalId": "ptr_def456...",
    "legalName": "Beta Corp",
    "industry": "FinTech",
    "status": "active",
    "profileCompletionMethod": "upload"
  },
  "warnings": [
    "Missing field: primaryContactRole - defaulted to 'Other'"
  ]
}
```

✅ **Success Check:** Partner created from file with warnings

#### 5.3 Test File Upload - CSV

Create a CSV file:

```bash
cat > test_partners.csv << 'EOF'
legal_name,industry,business_type,email,blockchains
"Gamma LLC",Healthcare,LLC,admin@gamma.com,"Ethereum,Polygon"
EOF
```

Upload it:

```bash
curl -X POST http://localhost:8080/api/v1/partners/import \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@test_partners.csv"
```

✅ **Success Check:** Partner created from CSV

#### 5.4 List Partners

```bash
curl "http://localhost:8080/api/v1/partners?limit=10" \
  -H "Authorization: Bearer $TOKEN"
```

**Expected Response:**
```json
{
  "partners": [
    {
      "id": 1,
      "legalName": "Test Company Inc",
      "industry": "Technology",
      "status": "active",
      "connectedAgentsCount": 0
    },
    {
      "id": 2,
      "legalName": "Beta Corp",
      "industry": "FinTech"
    }
  ],
  "pagination": {
    "total": 3,
    "limit": 10,
    "offset": 0,
    "hasMore": false
  }
}
```

✅ **Success Check:** See all 3 partners created

#### 5.5 Get Partner Details

```bash
curl http://localhost:8080/api/v1/partners/1 \
  -H "Authorization: Bearer $TOKEN"
```

✅ **Success Check:** See full partner profile with all fields

### Step 6: Test Agent Connections

#### 6.1 Connect Contract Generator to Partner

```bash
curl -X POST http://localhost:8080/api/v1/partners/1/agents \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "agentId": 1,
    "config": {
      "autoGenerate": true,
      "defaultTemplate": "template-nda-001",
      "notifyOnCompletion": true
    },
    "triggers": [
      {
        "event": "invoice.created",
        "condition": "amount > 1000"
      }
    ],
    "constraints": {
      "maxCostPerDay": 100,
      "maxTasksPerHour": 10
    }
  }'
```

**Expected Response:**
```json
{
  "id": 1,
  "externalId": "pag_abc123...",
  "partnerId": 1,
  "agentId": 1,
  "agent": {
    "name": "Contract Generator",
    "category": "Legal"
  },
  "config": {
    "autoGenerate": true,
    "defaultTemplate": "template-nda-001",
    "notifyOnCompletion": true
  },
  "status": "active",
  "tasksCompleted": 0,
  "tasksFailed": 0,
  "connectedAt": "2026-02-13T..."
}
```

✅ **Success Check:** Agent connected successfully

#### 6.2 Connect Invoice Automation

```bash
curl -X POST http://localhost:8080/api/v1/partners/1/agents \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "agentId": 2,
    "config": {
      "autoSend": true,
      "reminderDays": 7
    }
  }'
```

✅ **Success Check:** Second agent connected

#### 6.3 List Partner's Connected Agents

```bash
curl http://localhost:8080/api/v1/partners/1/agents \
  -H "Authorization: Bearer $TOKEN"
```

**Expected Response:**
```json
{
  "agents": [
    {
      "id": 1,
      "agentId": 1,
      "agentName": "Contract Generator",
      "agentCategory": "Legal",
      "status": "active",
      "tasksCompleted": 0,
      "tasksFailed": 0,
      "connectedAt": "2026-02-13T..."
    },
    {
      "id": 2,
      "agentId": 2,
      "agentName": "Invoice Automation",
      "agentCategory": "Financial"
    }
  ],
  "total": 2
}
```

✅ **Success Check:** See 2 connected agents

#### 6.4 Update Agent Configuration

```bash
curl -X PATCH http://localhost:8080/api/v1/partners/1/agents/1 \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "config": {
      "autoGenerate": false,
      "notifyOnCompletion": false
    },
    "status": "paused"
  }'
```

✅ **Success Check:** Configuration updated, status changed to "paused"

### Step 7: Test Agent Task Execution

#### 7.1 Trigger Contract Generation Task

```bash
curl -X POST http://localhost:8080/api/v1/partners/1/agents/1/trigger \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "taskType": "generate_contract",
    "input": {
      "templateId": "template-nda-001",
      "parties": [
        {
          "name": "Test Company Inc",
          "email": "legal@testco.com",
          "role": "COMPANY"
        },
        {
          "name": "Beta Corp",
          "email": "ceo@betacorp.com",
          "role": "COUNTERPARTY"
        }
      ],
      "parameters": {
        "effectiveDate": "2026-02-15",
        "duration": "2 years",
        "confidentialityPeriod": "5 years"
      }
    }
  }'
```

**Expected Response:**
```json
{
  "id": 1,
  "externalId": "tsk_abc123...",
  "taskType": "generate_contract",
  "status": "pending",
  "createdAt": "2026-02-13T15:00:00Z"
}
```

✅ **Success Check:** Task created with status "pending"

**Important:** The task executes asynchronously via goroutine. It will:
1. Change status: pending → running
2. Execute the contract generation
3. Change status: running → completed
4. Store output and update stats

This happens in milliseconds, so by the time you check...

#### 7.2 Check Task Status

Wait 1-2 seconds, then:

```bash
curl http://localhost:8080/api/v1/partners/1/agents/1/tasks \
  -H "Authorization: Bearer $TOKEN"
```

**Expected Response:**
```json
{
  "tasks": [
    {
      "id": 1,
      "externalId": "tsk_abc123...",
      "taskType": "generate_contract",
      "status": "completed",
      "taskInput": {
        "templateId": "template-nda-001",
        "parties": [...]
      },
      "taskOutput": {
        "contractId": "ctr_xyz789",
        "contractExternalId": "ctr_abc12345",
        "contractUrl": "/dashboard/legal/contracts/...",
        "generatedAt": "2026-02-13T15:00:05Z",
        "templateUsed": "template-nda-001",
        "partyCount": 2
      },
      "startedAt": "2026-02-13T15:00:00Z",
      "completedAt": "2026-02-13T15:00:05Z",
      "durationMs": 5000,
      "costAmount": 5.00,
      "costCurrency": "USD",
      "status": "completed"
    }
  ],
  "pagination": {
    "total": 1
  }
}
```

✅ **Success Check:** Task completed with output

#### 7.3 Trigger Multiple Tasks

```bash
# Task 2: Invoice Automation
curl -X POST http://localhost:8080/api/v1/partners/1/agents/2/trigger \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "taskType": "generate_invoice",
    "input": {
      "clientName": "Beta Corp",
      "amount": 5000,
      "dueDate": "2026-03-15"
    }
  }'

# Task 3: Another contract
curl -X POST http://localhost:8080/api/v1/partners/1/agents/1/trigger \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "taskType": "generate_contract",
    "input": {
      "templateId": "template-service-001",
      "parties": [...]
    }
  }'
```

#### 7.4 Filter Task History

```bash
# Only completed tasks
curl "http://localhost:8080/api/v1/partners/1/agents/1/tasks?status=completed" \
  -H "Authorization: Bearer $TOKEN"

# Tasks from last 24 hours
curl "http://localhost:8080/api/v1/partners/1/agents/1/tasks?startDate=2026-02-12T00:00:00Z" \
  -H "Authorization: Bearer $TOKEN"
```

✅ **Success Check:** Filtered results

### Step 8: Verify Stats Updates

#### 8.1 Check Partner-Agent Stats

```bash
curl http://localhost:8080/api/v1/partners/1/agents \
  -H "Authorization: Bearer $TOKEN"
```

**Expected Response:**
```json
{
  "agents": [
    {
      "agentId": 1,
      "agentName": "Contract Generator",
      "status": "active",
      "tasksCompleted": 2,  // ← Updated!
      "tasksFailed": 0,
      "totalSavings": "$0",
      "totalCost": "$10.00",  // ← $5 × 2 tasks
      "lastRunAt": "2026-02-13T15:00:05Z"
    }
  ]
}
```

✅ **Success Check:** Stats updated after task completion

#### 8.2 Check Global Agent Stats

```bash
curl http://localhost:8080/api/v1/agents/1 \
  -H "Authorization: Bearer $TOKEN"
```

**Expected Response:**
```json
{
  "id": 1,
  "name": "Contract Generator",
  "totalPartners": 1244,  // ← Incremented (was 1243)
  "totalTasksCompleted": 15680  // ← Incremented (was 15678)
}
```

✅ **Success Check:** Global stats updated

### Step 9: Test Edge Cases

#### 9.1 Duplicate Connection

```bash
# Try to connect the same agent again
curl -X POST http://localhost:8080/api/v1/partners/1/agents \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "agentId": 1
  }'
```

**Expected Response:**
```json
{
  "error": "agent already connected to this partner"
}
```

✅ **Success Check:** Error returned

#### 9.2 Invalid Agent ID

```bash
curl -X POST http://localhost:8080/api/v1/partners/1/agents \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "agentId": 999
  }'
```

✅ **Success Check:** Error for non-existent agent

#### 9.3 Disconnect Agent

```bash
curl -X DELETE http://localhost:8080/api/v1/partners/1/agents/1 \
  -H "Authorization: Bearer $TOKEN"
```

**Expected Response:**
```json
{
  "message": "Agent disconnected successfully"
}
```

Verify:

```bash
curl http://localhost:8080/api/v1/partners/1/agents \
  -H "Authorization: Bearer $TOKEN"
```

✅ **Success Check:** Agent no longer in connected list

### Step 10: Database Verification

Connect to your database and verify:

```sql
-- Check partners created
SELECT id, legal_name, industry, status, profile_completion_method
FROM partners;

-- Check agents initialized
SELECT id, name, slug, category, pricing_model, status
FROM ai_agents;

-- Check connections
SELECT pa.id, p.legal_name, a.name, pa.status, pa.tasks_completed, pa.total_cost_amount
FROM partner_agents pa
JOIN partners p ON pa.partner_id = p.id
JOIN ai_agents a ON pa.agent_id = a.id;

-- Check tasks executed
SELECT id, task_type, status, duration_ms, cost_amount, created_at
FROM agent_tasks
ORDER BY created_at DESC
LIMIT 10;
```

✅ **Success Check:** All data properly stored

## Quick Test Script

Save this as `test_agents.sh`:

```bash
#!/bin/bash

TOKEN="your_jwt_token_here"
BASE_URL="http://localhost:8080/api/v1"

echo "=== Testing Agents Marketplace ==="

# 1. List agents
echo -e "\n1. Listing available agents..."
curl -s "$BASE_URL/agents" -H "Authorization: Bearer $TOKEN" | jq '.total'

# 2. Create partner
echo -e "\n2. Creating test partner..."
PARTNER_ID=$(curl -s -X POST "$BASE_URL/partners" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"legalName":"Test Corp","industry":"Tech"}' | jq -r '.id')
echo "Partner ID: $PARTNER_ID"

# 3. Connect agent
echo -e "\n3. Connecting Contract Generator..."
curl -s -X POST "$BASE_URL/partners/$PARTNER_ID/agents" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"agentId":1,"config":{}}' | jq '.status'

# 4. Trigger task
echo -e "\n4. Triggering contract generation..."
TASK_ID=$(curl -s -X POST "$BASE_URL/partners/$PARTNER_ID/agents/1/trigger" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"taskType":"generate_contract","input":{"templateId":"test"}}' | jq -r '.id')
echo "Task ID: $TASK_ID"

# 5. Check task status
sleep 2
echo -e "\n5. Checking task status..."
curl -s "$BASE_URL/partners/$PARTNER_ID/agents/1/tasks" \
  -H "Authorization: Bearer $TOKEN" | jq '.tasks[0].status'

echo -e "\n=== All tests completed! ==="
```

Run it:

```bash
chmod +x test_agents.sh
./test_agents.sh
```

## Expected Test Results

After running all tests, you should have:

✅ **6 AI Agents** in marketplace
✅ **3 Partners** created (questionnaire, JSON, CSV)
✅ **2 Agent connections** per partner
✅ **3+ Tasks** executed
✅ **Stats updated** (tasks completed, costs, last run time)
✅ **All data in database**

## Troubleshooting

### No agents showing up?

Check server logs for marketplace initialization:
```
[INFO] services container initialized
```

The marketplace auto-initializes on startup. If no agents, run manually:
```go
agentsMarketplace.InitializeMarketplace()
```

### Task stuck in "pending"?

The task executor runs async. Check:
1. Server logs for errors
2. Database `agent_tasks` table for status
3. Increase wait time before checking status

### File upload fails?

Ensure:
1. File is valid JSON or CSV
2. Content-Type header is `multipart/form-data`
3. File field name is `file`

## Next: Frontend Testing

Once backend tests pass, you can build the frontend to:
- Display agents marketplace grid
- Show partner connection management
- Visualize task execution history
- Real-time stats dashboard

Happy testing! 🚀
