# Backend Tasks - Partners & AI Agents Pipeline

## Overview

This document outlines backend requirements for the new Partners system and AI Agents Pipeline. This feature transforms "Companies" into "Partners" with enhanced profiles and connects them to AI agents for automated operations.

**Status**: ⚠️ FRONTEND READY - BACKEND NEEDED
**Priority**: MEDIUM (Feature expansion)
**Estimated Timeline**: 3-4 weeks

---

## Concept

### What Changed?

**Before**:
- Simple "Companies" table with basic info
- Manual operations
- No automation

**After**:
- Rich "Partners" profiles with questionnaire data
- File upload for bulk data import (.json, .csv)
- AI Agents marketplace where partners connect agents
- Agents perform automated operations (contracts, invoices, reports)

### User Flow

1. **Create Partner**: User answers questionnaire OR uploads JSON/CSV
2. **View Agents**: Browse AI agents marketplace
3. **Connect Agent**: Partner connects to desired agents (Contract Generator, Invoice Automation, etc.)
4. **Configure Agent**: Set up agent parameters and triggers
5. **Agent Works**: Agent automatically performs tasks based on configuration

---

## Database Schema

### 1. Partners Table (Enhanced Companies)

```sql
CREATE TABLE partners (
  id SERIAL PRIMARY KEY,
  external_id VARCHAR(255) UNIQUE NOT NULL,
  user_id VARCHAR(255) NOT NULL REFERENCES users(privy_linked_account_id),

  -- Basic Information
  legal_name VARCHAR(255) NOT NULL,
  dba VARCHAR(255), -- Doing Business As
  industry VARCHAR(100),
  business_type VARCHAR(100), -- 'C-Corp', 'LLC', 'DAO', etc.
  website VARCHAR(255),

  -- Location
  country VARCHAR(100),
  state VARCHAR(100),
  city VARCHAR(100),
  address TEXT,
  timezone VARCHAR(50),

  -- Business Details
  founded_year INTEGER,
  company_size VARCHAR(50), -- '1-10', '11-50', etc.
  revenue_range VARCHAR(50),
  funding_stage VARCHAR(50),

  -- Web3/Crypto Specific
  is_web3_native BOOLEAN DEFAULT false,
  blockchains JSONB, -- ["Ethereum", "Polygon"]
  primary_wallet VARCHAR(255),
  accepts_crypto BOOLEAN DEFAULT false,

  -- Operations
  employee_count INTEGER,
  departments JSONB, -- ["Engineering", "Marketing"]
  primary_language VARCHAR(10) DEFAULT 'en',
  operating_hours VARCHAR(100),

  -- Goals & Needs
  primary_goal VARCHAR(255),
  challenges JSONB, -- ["Contract management", "Invoice processing"]
  desired_agents JSONB, -- ["Contract Generator", "Invoice Automation"]
  budget_range VARCHAR(50),

  -- Contact Information
  primary_contact_name VARCHAR(255),
  primary_contact_email VARCHAR(255),
  primary_contact_role VARCHAR(100),
  secondary_contact JSONB, -- {name, email, role}

  -- Compliance
  tax_id VARCHAR(100), -- Encrypted
  registration_number VARCHAR(100),
  licenses JSONB,
  certifications JSONB,

  -- Profile Completion
  profile_completed_at TIMESTAMP,
  profile_completion_method VARCHAR(50), -- 'questionnaire' or 'upload'
  profile_data JSONB, -- Full questionnaire responses

  -- Status
  status VARCHAR(50) DEFAULT 'active', -- 'active', 'inactive', 'suspended'
  is_verified BOOLEAN DEFAULT false,

  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),

  INDEX idx_partners_user_id (user_id),
  INDEX idx_partners_legal_name (legal_name),
  INDEX idx_partners_industry (industry),
  INDEX idx_partners_status (status)
);
```

### 2. AI Agents Table

```sql
CREATE TABLE ai_agents (
  id SERIAL PRIMARY KEY,
  external_id VARCHAR(255) UNIQUE NOT NULL,

  -- Agent Details
  name VARCHAR(255) NOT NULL,
  slug VARCHAR(255) UNIQUE NOT NULL, -- 'contract-generator'
  description TEXT,
  category VARCHAR(50), -- 'Legal', 'Financial', 'Operations'
  icon VARCHAR(100),

  -- Capabilities
  capabilities JSONB NOT NULL, -- ["Generate contracts", "Custom clauses"]
  supported_tasks JSONB, -- Task types this agent can handle

  -- Pricing
  pricing_model VARCHAR(50), -- 'free', 'usage', 'subscription'
  price_amount DECIMAL(10, 2),
  price_currency VARCHAR(10) DEFAULT 'USD',
  price_unit VARCHAR(50), -- 'per contract', 'per month', etc.

  -- Configuration Schema
  config_schema JSONB, -- JSON Schema for agent configuration
  default_config JSONB, -- Default configuration

  -- Stats
  total_partners INTEGER DEFAULT 0,
  total_tasks_completed BIGINT DEFAULT 0,
  avg_savings_amount DECIMAL(10, 2),
  avg_savings_unit VARCHAR(50), -- 'hours/week', '$/month'
  uptime_percentage DECIMAL(5, 2) DEFAULT 99.9,

  -- Status
  status VARCHAR(50) DEFAULT 'active', -- 'active', 'beta', 'coming-soon'
  is_featured BOOLEAN DEFAULT false,

  -- Provider Info
  provider_name VARCHAR(255),
  provider_api_endpoint VARCHAR(255),
  provider_webhook_url VARCHAR(255),

  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),

  INDEX idx_agents_category (category),
  INDEX idx_agents_status (status),
  INDEX idx_agents_slug (slug)
);
```

### 3. Partner Agents (Connection Table)

```sql
CREATE TABLE partner_agents (
  id SERIAL PRIMARY KEY,
  external_id VARCHAR(255) UNIQUE NOT NULL,

  partner_id INTEGER NOT NULL REFERENCES partners(id) ON DELETE CASCADE,
  agent_id INTEGER NOT NULL REFERENCES ai_agents(id) ON DELETE CASCADE,

  -- Configuration
  config JSONB, -- Agent-specific configuration
  triggers JSONB, -- When should this agent run
  constraints JSONB, -- Limits (e.g., max $100 per invoice)

  -- Status
  status VARCHAR(50) DEFAULT 'active', -- 'active', 'paused', 'disconnected'
  last_run_at TIMESTAMP,
  next_run_at TIMESTAMP,

  -- Performance
  tasks_completed INTEGER DEFAULT 0,
  tasks_failed INTEGER DEFAULT 0,
  total_savings_amount DECIMAL(10, 2) DEFAULT 0,
  total_cost_amount DECIMAL(10, 2) DEFAULT 0,

  -- Billing
  billing_cycle VARCHAR(50), -- 'monthly', 'usage-based'
  last_billed_at TIMESTAMP,
  next_billing_at TIMESTAMP,

  connected_at TIMESTAMP DEFAULT NOW(),
  disconnected_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),

  UNIQUE(partner_id, agent_id),
  INDEX idx_partner_agents_partner (partner_id),
  INDEX idx_partner_agents_agent (agent_id),
  INDEX idx_partner_agents_status (status)
);
```

### 4. Agent Tasks (Execution Log)

```sql
CREATE TABLE agent_tasks (
  id SERIAL PRIMARY KEY,
  external_id VARCHAR(255) UNIQUE NOT NULL,

  partner_agent_id INTEGER NOT NULL REFERENCES partner_agents(id) ON DELETE CASCADE,
  partner_id INTEGER NOT NULL REFERENCES partners(id),
  agent_id INTEGER NOT NULL REFERENCES ai_agents(id),

  -- Task Details
  task_type VARCHAR(100) NOT NULL, -- 'generate_contract', 'process_invoice'
  task_input JSONB, -- Input parameters
  task_output JSONB, -- Result data
  task_metadata JSONB, -- Additional context

  -- Status
  status VARCHAR(50) DEFAULT 'pending', -- 'pending', 'running', 'completed', 'failed'
  error_message TEXT,
  retry_count INTEGER DEFAULT 0,

  -- Timing
  started_at TIMESTAMP,
  completed_at TIMESTAMP,
  duration_ms INTEGER,

  -- Resources
  related_contract_id INTEGER REFERENCES contracts(id),
  related_invoice_id INTEGER REFERENCES invoices(id),
  related_entity_type VARCHAR(50),
  related_entity_id INTEGER,

  -- Cost Tracking
  cost_amount DECIMAL(10, 2),
  cost_currency VARCHAR(10) DEFAULT 'USD',

  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),

  INDEX idx_agent_tasks_partner (partner_id),
  INDEX idx_agent_tasks_agent (agent_id),
  INDEX idx_agent_tasks_status (status),
  INDEX idx_agent_tasks_created (created_at DESC)
);

-- Partition by month for performance
CREATE TABLE agent_tasks_2024_02 PARTITION OF agent_tasks
FOR VALUES FROM ('2024-02-01') TO ('2024-03-01');
```

### 5. Agent Webhooks (Event Subscriptions)

```sql
CREATE TABLE agent_webhooks (
  id SERIAL PRIMARY KEY,
  external_id VARCHAR(255) UNIQUE NOT NULL,

  partner_id INTEGER NOT NULL REFERENCES partners(id) ON DELETE CASCADE,
  agent_id INTEGER NOT NULL REFERENCES ai_agents(id) ON DELETE CASCADE,

  -- Webhook Config
  event_type VARCHAR(100) NOT NULL, -- 'contract.created', 'invoice.paid'
  webhook_url VARCHAR(255) NOT NULL,
  webhook_secret VARCHAR(255), -- For signature verification

  -- Filters
  filters JSONB, -- Event filters (e.g., only invoices > $1000)

  -- Status
  is_active BOOLEAN DEFAULT true,
  last_triggered_at TIMESTAMP,
  total_triggers INTEGER DEFAULT 0,
  total_failures INTEGER DEFAULT 0,

  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),

  INDEX idx_webhooks_partner (partner_id),
  INDEX idx_webhooks_agent (agent_id),
  INDEX idx_webhooks_event (event_type)
);
```

---

## API Endpoints

### Partner Management

#### 1. Create Partner (from Questionnaire)

```http
POST /api/v1/partners
Authorization: Bearer {token}

Request:
{
  "legalName": "Acme Corporation",
  "dba": "Acme Labs",
  "industry": "Technology",
  "businessType": "LLC",
  "website": "https://acme.com",
  "country": "United States",
  "isWeb3Native": true,
  "blockchains": ["Ethereum", "Polygon"],
  "acceptsCrypto": true,
  "primaryWallet": "0x742d35Cc6634C0532925a3b844Bc9e...",
  "companySize": "11-50",
  "primaryGoal": "Automate legal operations",
  "challenges": ["Contract management", "Invoice processing"],
  "desiredAgents": ["Contract Generator", "Invoice Automation"],
  "primaryContactName": "John Smith",
  "primaryContactEmail": "john@acme.com",
  "primaryContactRole": "CEO/Founder",
  "profileCompletionMethod": "questionnaire",
  "profileData": { /* Full questionnaire responses */ }
}

Response:
{
  "id": 123,
  "externalId": "ptr_abc123",
  "legalName": "Acme Corporation",
  "industry": "Technology",
  "status": "active",
  "profileCompletedAt": "2024-02-12T12:00:00Z",
  "createdAt": "2024-02-12T12:00:00Z"
}
```

#### 2. Create Partner (from File Upload)

```http
POST /api/v1/partners/import
Authorization: Bearer {token}
Content-Type: multipart/form-data

Request:
{
  "file": [binary data - .json or .csv],
  "source": "upload"
}

Response:
{
  "id": 124,
  "externalId": "ptr_def456",
  "legalName": "Beta Inc",
  "status": "active",
  "profileCompletionMethod": "upload",
  "createdAt": "2024-02-12T12:05:00Z",
  "warnings": [
    "Missing field: primaryContactRole - defaulted to 'Other'",
    "Missing field: industry - please update manually"
  ]
}
```

#### 3. Get Partner Details

```http
GET /api/v1/partners/{partnerId}
Authorization: Bearer {token}

Response:
{
  "id": 123,
  "externalId": "ptr_abc123",
  "legalName": "Acme Corporation",
  "dba": "Acme Labs",
  "industry": "Technology",
  "businessType": "LLC",
  "website": "https://acme.com",
  "country": "United States",
  "isWeb3Native": true,
  "blockchains": ["Ethereum", "Polygon"],
  "acceptsCrypto": true,
  "primaryWallet": "0x742d...3a4f",
  "companySize": "11-50",
  "primaryGoal": "Automate legal operations",
  "challenges": ["Contract management", "Invoice processing"],
  "desiredAgents": ["Contract Generator", "Invoice Automation"],
  "primaryContactName": "John Smith",
  "primaryContactEmail": "john@acme.com",
  "primaryContactRole": "CEO/Founder",
  "status": "active",
  "profileCompletedAt": "2024-02-12T12:00:00Z",
  "createdAt": "2024-02-12T12:00:00Z",
  "connectedAgents": [
    {
      "agentId": 1,
      "agentName": "Contract Generator",
      "status": "active",
      "tasksCompleted": 45,
      "connectedAt": "2024-02-12T12:30:00Z"
    }
  ]
}
```

#### 4. Update Partner

```http
PATCH /api/v1/partners/{partnerId}
Authorization: Bearer {token}

Request:
{
  "industry": "FinTech",
  "companySize": "51-200",
  "website": "https://newdomain.com"
}

Response:
{
  "id": 123,
  "externalId": "ptr_abc123",
  "legalName": "Acme Corporation",
  "industry": "FinTech",
  "updatedAt": "2024-02-12T13:00:00Z"
}
```

#### 5. List Partners

```http
GET /api/v1/partners
Authorization: Bearer {token}
Query Params:
  - industry: string (filter)
  - businessType: string (filter)
  - isWeb3Native: boolean (filter)
  - status: 'active' | 'inactive' (filter)
  - limit: number (default: 50)
  - offset: number (default: 0)

Response:
{
  "partners": [
    {
      "id": 123,
      "externalId": "ptr_abc123",
      "legalName": "Acme Corporation",
      "industry": "Technology",
      "status": "active",
      "connectedAgentsCount": 3,
      "createdAt": "2024-02-12T12:00:00Z"
    }
  ],
  "pagination": {
    "total": 25,
    "limit": 50,
    "offset": 0,
    "hasMore": false
  }
}
```

---

### AI Agents Marketplace

#### 6. List Available Agents

```http
GET /api/v1/agents
Authorization: Bearer {token}
Query Params:
  - category: 'Legal' | 'Financial' | 'Operations' (filter)
  - status: 'active' | 'beta' | 'coming-soon' (filter)
  - pricingModel: 'free' | 'usage' | 'subscription' (filter)

Response:
{
  "agents": [
    {
      "id": 1,
      "externalId": "agt_contract_gen",
      "name": "Contract Generator",
      "slug": "contract-generator",
      "description": "Automatically generates legal contracts using AI...",
      "category": "Legal",
      "icon": "FileText",
      "capabilities": [
        "Generate contracts from templates",
        "Custom clause suggestions",
        "Multi-party contract support"
      ],
      "pricing": {
        "model": "usage",
        "amount": 5.00,
        "currency": "USD",
        "unit": "per contract"
      },
      "stats": {
        "partners": 1243,
        "tasksCompleted": 15678,
        "avgSavings": "8 hours/week",
        "uptime": "99.9%"
      },
      "status": "active",
      "isConnected": false
    }
  ],
  "total": 9
}
```

#### 7. Get Agent Details

```http
GET /api/v1/agents/{agentId}
Authorization: Bearer {token}

Response:
{
  "id": 1,
  "externalId": "agt_contract_gen",
  "name": "Contract Generator",
  "slug": "contract-generator",
  "description": "Automatically generates legal contracts...",
  "category": "Legal",
  "capabilities": ["..."],
  "pricing": { /* ... */ },
  "stats": { /* ... */ },
  "configSchema": {
    "type": "object",
    "properties": {
      "autoGenerate": {
        "type": "boolean",
        "description": "Auto-generate contracts when invoice is created"
      },
      "defaultTemplate": {
        "type": "string",
        "description": "Default contract template ID"
      }
    }
  },
  "defaultConfig": {
    "autoGenerate": false,
    "defaultTemplate": "template-nda-001"
  },
  "status": "active",
  "providerName": "Pagga AI",
  "createdAt": "2024-01-01T00:00:00Z"
}
```

---

### Agent Connections

#### 8. Connect Agent to Partner

```http
POST /api/v1/partners/{partnerId}/agents
Authorization: Bearer {token}

Request:
{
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
}

Response:
{
  "id": 501,
  "externalId": "pag_abc123",
  "partnerId": 123,
  "agentId": 1,
  "agentName": "Contract Generator",
  "config": { /* ... */ },
  "status": "active",
  "connectedAt": "2024-02-12T14:00:00Z"
}
```

#### 9. Disconnect Agent

```http
DELETE /api/v1/partners/{partnerId}/agents/{agentId}
Authorization: Bearer {token}

Response:
{
  "message": "Agent disconnected successfully",
  "disconnectedAt": "2024-02-12T15:00:00Z"
}
```

#### 10. Update Agent Configuration

```http
PATCH /api/v1/partners/{partnerId}/agents/{agentId}
Authorization: Bearer {token}

Request:
{
  "config": {
    "autoGenerate": false,
    "notifyOnCompletion": false
  },
  "status": "paused"
}

Response:
{
  "id": 501,
  "config": { /* updated */ },
  "status": "paused",
  "updatedAt": "2024-02-12T15:30:00Z"
}
```

#### 11. List Partner's Connected Agents

```http
GET /api/v1/partners/{partnerId}/agents
Authorization: Bearer {token}

Response:
{
  "agents": [
    {
      "id": 501,
      "agentId": 1,
      "agentName": "Contract Generator",
      "agentCategory": "Legal",
      "status": "active",
      "tasksCompleted": 45,
      "tasksFailed": 2,
      "totalSavings": "$720",
      "totalCost": "$225",
      "lastRunAt": "2024-02-12T14:30:00Z",
      "connectedAt": "2024-02-12T14:00:00Z"
    }
  ],
  "total": 3
}
```

---

### Agent Tasks

#### 12. Get Agent Tasks History

```http
GET /api/v1/partners/{partnerId}/agents/{agentId}/tasks
Authorization: Bearer {token}
Query Params:
  - status: 'completed' | 'failed' | 'pending'
  - startDate: ISO date
  - endDate: ISO date
  - limit: number (default: 50)

Response:
{
  "tasks": [
    {
      "id": 1001,
      "externalId": "tsk_abc123",
      "taskType": "generate_contract",
      "status": "completed",
      "taskInput": {
        "templateId": "template-nda-001",
        "parties": [/* ... */]
      },
      "taskOutput": {
        "contractId": 456,
        "contractUrl": "https://...",
        "generatedAt": "2024-02-12T14:35:00Z"
      },
      "startedAt": "2024-02-12T14:35:00Z",
      "completedAt": "2024-02-12T14:35:05Z",
      "durationMs": 5000,
      "costAmount": 5.00,
      "createdAt": "2024-02-12T14:35:00Z"
    }
  ],
  "pagination": {
    "total": 45,
    "limit": 50,
    "offset": 0
  }
}
```

#### 13. Trigger Agent Manually

```http
POST /api/v1/partners/{partnerId}/agents/{agentId}/trigger
Authorization: Bearer {token}

Request:
{
  "taskType": "generate_contract",
  "input": {
    "templateId": "template-nda-001",
    "parties": [
      {
        "name": "Acme Corp",
        "email": "legal@acme.com",
        "role": "COMPANY"
      },
      {
        "name": "Beta Inc",
        "email": "ceo@beta.com",
        "role": "COUNTERPARTY"
      }
    ],
    "parameters": {
      "effectiveDate": "2024-02-15",
      "duration": "2 years"
    }
  }
}

Response:
{
  "taskId": 1002,
  "externalId": "tsk_def456",
  "status": "pending",
  "message": "Task queued. Will be processed within 5 minutes.",
  "estimatedCompletionAt": "2024-02-12T15:05:00Z",
  "createdAt": "2024-02-12T15:00:00Z"
}
```

---

## Background Jobs

### Job Scheduler

```go
// jobs/agent_scheduler.go

func InitAgentScheduler() {
  scheduler := gocron.NewScheduler(time.UTC)

  // Every 5 minutes: Process pending agent tasks
  scheduler.Every(5).Minutes().Do(processPendingAgentTasks)

  // Every hour: Update agent statistics
  scheduler.Every(1).Hour().Do(updateAgentStatistics)

  // Daily at 1 AM: Generate partner agent reports
  scheduler.Every(1).Day().At("01:00").Do(generatePartnerAgentReports)

  // Daily at 2 AM: Process agent billing
  scheduler.Every(1).Day().At("02:00").Do(processAgentBilling)

  scheduler.StartAsync()
}

func processPendingAgentTasks() {
  tasks := db.GetPendingAgentTasks()
  for _, task := range tasks {
    go executeAgentTask(task)
  }
}

func executeAgentTask(task AgentTask) {
  agent := db.GetAgent(task.AgentID)
  partnerAgent := db.GetPartnerAgent(task.PartnerAgentID)

  // Mark as running
  db.UpdateTaskStatus(task.ID, "running")

  // Call agent provider API
  result, err := callAgentAPI(agent, task.TaskInput, partnerAgent.Config)

  if err != nil {
    db.UpdateTaskStatus(task.ID, "failed")
    db.UpdateTaskError(task.ID, err.Error())
    return
  }

  // Mark as completed
  db.UpdateTaskStatus(task.ID, "completed")
  db.UpdateTaskOutput(task.ID, result)
  db.IncrementPartnerAgentTaskCount(task.PartnerAgentID)
}
```

---

## Agent Provider Integration

### Example: Contract Generator Agent

```go
// agents/contract_generator.go

func ExecuteContractGeneration(input map[string]interface{}, config map[string]interface{}) (map[string]interface{}, error) {
  // 1. Get template
  templateID := input["templateId"].(string)
  template := db.GetTemplate(templateID)

  // 2. Get parties
  parties := input["parties"].([]interface{})

  // 3. Get parameters
  parameters := input["parameters"].(map[string]interface{})

  // 4. Generate contract using Claude AI
  prompt := buildContractPrompt(template, parties, parameters)
  contractText := claude.GenerateContract(prompt)

  // 5. Create contract in database
  contract := db.CreateContract(Contract{
    TemplateID: templateID,
    Content: contractText,
    Parties: parties,
    Parameters: parameters,
    Status: "DRAFT",
    CreatedBy: "agent:contract-generator",
  })

  // 6. Return result
  return map[string]interface{}{
    "contractId": contract.ID,
    "contractExternalId": contract.ExternalID,
    "contractUrl": fmt.Sprintf("/dashboard/legal/contracts/%s", contract.ExternalID),
    "generatedAt": time.Now(),
  }, nil
}
```

---

## File Upload Parsing

### JSON Upload Handler

```go
// handlers/partner_import.go

func ImportPartnerFromFile(c *gin.Context) {
  file, _ := c.FormFile("file")

  // Read file
  content, _ := readFile(file)

  var partnerData map[string]interface{}

  if strings.HasSuffix(file.Filename, ".json") {
    json.Unmarshal(content, &partnerData)
  } else if strings.HasSuffix(file.Filename, ".csv") {
    partnerData = parseCSV(content)
  } else {
    c.JSON(400, gin.H{"error": "Unsupported file format. Use JSON or CSV."})
    return
  }

  // Map uploaded data to Partner model
  partner := Partner{
    LegalName: getString(partnerData, "legalName", "companyName", "name"),
    DBA: getString(partnerData, "dba", "tradingAs"),
    Industry: getString(partnerData, "industry", "sector"),
    BusinessType: getString(partnerData, "businessType", "entityType"),
    Website: getString(partnerData, "website", "url"),
    Country: getString(partnerData, "country", "location"),
    TaxID: getString(partnerData, "taxId", "ein", "taxNumber"),
    PrimaryContactName: getString(partnerData, "contactName", "primaryContact"),
    PrimaryContactEmail: getString(partnerData, "contactEmail", "email"),
    ProfileCompletionMethod: "upload",
    ProfileData: partnerData, // Store raw data
  }

  db.CreatePartner(&partner)

  // Generate warnings for missing fields
  warnings := []string{}
  if partner.Industry == "" {
    warnings = append(warnings, "Missing field: industry")
  }

  c.JSON(200, gin.H{
    "partner": partner,
    "warnings": warnings,
  })
}

func getString(data map[string]interface{}, keys ...string) string {
  for _, key := range keys {
    if val, ok := data[key]; ok {
      return val.(string)
    }
  }
  return ""
}
```

---

## Timeline Estimate

**Total: 3-4 weeks**

| Phase | Duration | Tasks |
|-------|----------|-------|
| Phase 1: Partners Schema | 1 week | Enhanced partners table, CRUD API, file upload |
| Phase 2: Agents Marketplace | 1 week | Agents table, marketplace API, connection logic |
| Phase 3: Agent Execution | 1 week | Tasks table, execution engine, background jobs |
| Phase 4: Polish & Test | 1 week | Testing, error handling, documentation |

---

## Priority Levels

### P0 (Must Have - MVP)
- ✅ Enhanced partners table
- ✅ Partner CRUD API
- ✅ File upload (JSON/CSV)
- ✅ Agents table
- ✅ List agents API
- ✅ Connect/disconnect agent API

### P1 (Should Have - Launch)
- ✅ Agent tasks table
- ✅ Task execution engine
- ✅ Background job scheduler
- ✅ Agent statistics

### P2 (Nice to Have - Post-Launch)
- Agent webhooks
- Custom agent creation
- Agent marketplace for third-party providers
- Advanced filtering and search

---

## Success Criteria

**Backend is considered "done" when:**

1. ✅ Partners can be created via questionnaire OR file upload
2. ✅ JSON/CSV files are parsed correctly
3. ✅ Agents marketplace API returns all 9 agents
4. ✅ Partners can connect/disconnect agents
5. ✅ Agent configuration is stored and retrieved
6. ✅ Agent tasks can be triggered manually
7. ✅ Background jobs process tasks successfully
8. ✅ Task history is queryable
9. ✅ Frontend integrates successfully with all endpoints
10. ✅ All endpoints have proper error handling

---

**Document Version**: 1.0
**Last Updated**: 2026-02-12
**Status**: ⚠️ READY FOR BACKEND TEAM
