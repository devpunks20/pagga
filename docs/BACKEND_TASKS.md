# Backend Implementation Tasks

This document outlines all pending backend tasks required to complete the Pagga platform features that are already built on the frontend.

---

## 🔴 HIGH PRIORITY - Team Management

**Status:** Frontend 100% complete, Backend 0% complete
**Importance:** CRITICAL - Key business requirement for managing employees, payroll, credit cards allocation

### Required API Endpoints

#### 1. GET `/api/v1/team/members`
Get all team members for authenticated user's company.

**Response:**
```json
{
  "members": [
    {
      "id": 1,
      "externalId": "uuid",
      "userId": "user-id",
      "companyId": 123,
      "name": "John Doe",
      "email": "john@example.com",
      "role": "ADMIN",
      "status": "ACTIVE",
      "invitedAt": "2024-01-01T00:00:00Z",
      "joinedAt": "2024-01-01T00:00:00Z",
      "lastActive": "2024-01-15T00:00:00Z",
      "permissions": {
        "canSignContracts": true,
        "canCreateContracts": true,
        "canEditContracts": true,
        "canDeleteContracts": true,
        "canInviteMembers": true,
        "canManageTeam": true
      },
      "invitedBy": "owner-user-id",
      "createdAt": "2024-01-01T00:00:00Z",
      "updatedAt": "2024-01-01T00:00:00Z"
    }
  ],
  "total": 5
}
```

**Notes:**
- Filter by authenticated user's company
- Include permissions based on role
- Support pagination (optional)

---

#### 2. POST `/api/v1/team/members/invite`
Invite new team member to company.

**Request Body:**
```json
{
  "name": "Jane Smith",
  "email": "jane@example.com",
  "role": "LEGAL_COUNSEL",
  "message": "Optional welcome message"
}
```

**Response:**
```json
{
  "id": 2,
  "externalId": "uuid",
  "name": "Jane Smith",
  "email": "jane@example.com",
  "role": "LEGAL_COUNSEL",
  "status": "PENDING",
  "invitedAt": "2024-01-15T00:00:00Z",
  "permissions": {
    "canSignContracts": true,
    "canCreateContracts": true,
    "canEditContracts": true,
    "canDeleteContracts": false,
    "canInviteMembers": false,
    "canManageTeam": false
  },
  "createdAt": "2024-01-15T00:00:00Z",
  "updatedAt": "2024-01-15T00:00:00Z"
}
```

**Requirements:**
- Send invitation email with magic link
- Generate secure invitation token
- Set status as 'PENDING'
- Record who sent the invitation
- Return 409 if email already exists in company

---

#### 3. GET `/api/v1/team/members/:id`
Get specific team member details.

**Response:** Same as single member object above

---

#### 4. PUT `/api/v1/team/members/:id`
Update team member details.

**Request Body:**
```json
{
  "name": "Updated Name",
  "role": "ADMIN",
  "status": "INACTIVE"
}
```

**Response:** Updated TeamMember object

**Notes:**
- Only OWNER and ADMIN can update members
- Cannot change OWNER role (prevent lockout)

---

#### 5. PUT `/api/v1/team/members/:id/role`
Update team member role specifically.

**Request Body:**
```json
{
  "role": "ADMIN"
}
```

**Response:** Updated TeamMember object

**Notes:**
- Only OWNER can change roles
- Cannot demote last OWNER

---

#### 6. DELETE `/api/v1/team/members/:id`
Remove team member from company.

**Response:** 204 No Content

**Notes:**
- Only OWNER and ADMIN can remove members
- Cannot remove OWNER
- Soft delete recommended (set status to INACTIVE)

---

#### 7. POST `/api/v1/team/members/:id/resend-invite`
Resend invitation email to pending member.

**Response:**
```json
{
  "message": "Invitation email resent successfully"
}
```

**Notes:**
- Only works for PENDING members
- Regenerate invitation token for security

---

#### 8. POST `/api/v1/team/invitations/:token/accept`
Accept team invitation via email link.

**Response:** TeamMember object with status changed to ACTIVE

**Notes:**
- Validate token
- Link user account to team member record
- Set status to ACTIVE
- Set joinedAt timestamp
- Token should expire after 7 days

---

#### 9. GET `/api/v1/team/me/permissions`
Get current user's team permissions.

**Response:**
```json
{
  "permissions": {
    "canSignContracts": true,
    "canCreateContracts": true,
    "canEditContracts": true,
    "canDeleteContracts": true,
    "canInviteMembers": true,
    "canManageTeam": true
  }
}
```

---

### Database Schema

```sql
CREATE TABLE team_members (
  id BIGSERIAL PRIMARY KEY,
  external_id UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  company_id BIGINT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL,
  role VARCHAR(50) NOT NULL CHECK (role IN ('OWNER', 'ADMIN', 'LEGAL_COUNSEL', 'MEMBER')),
  status VARCHAR(50) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('ACTIVE', 'PENDING', 'INACTIVE')),
  permissions JSONB NOT NULL DEFAULT '{}',
  invited_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
  invited_at TIMESTAMP NOT NULL DEFAULT NOW(),
  joined_at TIMESTAMP,
  last_active TIMESTAMP,
  invitation_token VARCHAR(255) UNIQUE,
  invitation_expires_at TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),

  CONSTRAINT unique_company_email UNIQUE (company_id, email)
);

CREATE INDEX idx_team_members_company ON team_members(company_id);
CREATE INDEX idx_team_members_user ON team_members(user_id);
CREATE INDEX idx_team_members_email ON team_members(email);
CREATE INDEX idx_team_members_token ON team_members(invitation_token);
```

---

### Role Permissions Matrix

| Permission | OWNER | ADMIN | LEGAL_COUNSEL | MEMBER |
|-----------|-------|-------|---------------|--------|
| canSignContracts | ✅ | ✅ | ✅ | ❌ |
| canCreateContracts | ✅ | ✅ | ✅ | ❌ |
| canEditContracts | ✅ | ✅ | ✅ | ❌ |
| canDeleteContracts | ✅ | ✅ | ❌ | ❌ |
| canInviteMembers | ✅ | ✅ | ❌ | ❌ |
| canManageTeam | ✅ | ✅ | ❌ | ❌ |

---

### Email Templates Needed

#### Invitation Email
```
Subject: You've been invited to join {CompanyName} on Pagga

Hi {Name},

{InviterName} has invited you to join {CompanyName} as a {Role} on Pagga.

[Accept Invitation Button]

This invitation will expire in 7 days.

Best regards,
The Pagga Team
```

---

## 🟡 MEDIUM PRIORITY - Enhanced Features

### 1. Contract Management Enhancements

#### PUT `/api/v1/contracts/:id`
Update contract content (for inline editing feature).

**Request Body:**
```json
{
  "content": "Updated contract text...",
  "fileData": {
    "sections": [...]
  }
}
```

**Notes:**
- Add version tracking
- Create audit log entry
- Only allow edits for DRAFT status or users with edit permissions

---

#### PUT `/api/v1/contracts/:id/status`
Update contract status.

**Request Body:**
```json
{
  "status": "PENDING_SIGNATURE"
}
```

**Valid transitions:**
- DRAFT → PENDING_SIGNATURE
- PENDING_SIGNATURE → SIGNED
- SIGNED → EXECUTED
- Any → TERMINATED

---

#### Multi-Signature Support

**Enhanced contract fields needed:**
```json
{
  "creatorId": "team-member-id",
  "signatoriesIds": ["team-member-1", "team-member-2"],
  "signatures": [
    {
      "fileHash": "sha256-hash",
      "signatures": [
        {
          "userId": "user-1",
          "signatureData": "base64-image",
          "signedAt": "2024-01-15T00:00:00Z"
        }
      ]
    }
  ],
  "signatureOrder": [
    {
      "userId": "user-1",
      "order": 1,
      "required": true
    }
  ]
}
```

---

### 2. Notifications System

#### GET `/api/v1/notifications`
Get user's notifications.

**Response:**
```json
{
  "notifications": [
    {
      "id": 1,
      "userId": "user-id",
      "type": "CONTRACT_SHARED",
      "title": "New contract shared with you",
      "message": "John Doe shared 'NDA Agreement' with you",
      "isRead": false,
      "contractId": "contract-uuid",
      "actionUrl": "/dashboard/legal/contracts/contract-uuid",
      "actorId": "john-uuid",
      "actorName": "John Doe",
      "actorEmail": "john@example.com",
      "createdAt": "2024-01-15T00:00:00Z"
    }
  ]
}
```

---

#### GET `/api/v1/notifications/summary`
Get notification counts.

**Current Response:** Empty (needs implementation)

**Expected Response:**
```json
{
  "total": 15,
  "unread": 5,
  "unreadToday": 2
}
```

---

#### PUT `/api/v1/notifications/:id/read`
Mark notification as read.

---

#### PUT `/api/v1/notifications/mark-all-read`
Mark all notifications as read.

---

#### DELETE `/api/v1/notifications/:id`
Delete notification.

---

#### Notification Types to Generate

1. **CONTRACT_SHARED** - When contract is shared with user
2. **CONTRACT_SIGNED** - When someone signs a contract
3. **CONTRACT_FULLY_SIGNED** - When all parties have signed
4. **SIGNATURE_REQUESTED** - When user is requested to sign
5. **CONTRACT_STATUS_CHANGE** - When contract status changes
6. **TEAM_MEMBER_INVITED** - When someone invites a team member
7. **TEAM_MEMBER_JOINED** - When invited member accepts invitation

---

### 3. Company Management

Verify these endpoints work correctly (may already exist):

- ✅ GET `/api/v1/companies`
- ✅ POST `/api/v1/companies`
- ✅ GET `/api/v1/companies/:id`
- ✅ PUT `/api/v1/companies/:id`
- ✅ DELETE `/api/v1/companies/:id`

**Note:** Frontend has proper error handling and UI for these endpoints.

---

### 4. Invoice Management

Verify these endpoints work correctly:

- ✅ GET `/api/v1/invoices`
- ✅ POST `/api/v1/invoices`
- ✅ GET `/api/v1/invoices/:id`
- ✅ PUT `/api/v1/invoices/:id`
- ✅ DELETE `/api/v1/invoices/:id`
- ✅ PUT `/api/v1/invoices/:id/status`

**Missing Endpoint - HIGH PRIORITY:**

#### POST `/api/v1/invoices/:id/send`
Send invoice email to customer and update status to SENT.

**Request Body:**
```json
{}
```

**Response:**
```json
{
  "id": 1,
  "externalId": "invoice-uuid",
  "status": "SENT",
  "sentAt": "2024-01-15T00:00:00Z",
  ...
}
```

**Requirements:**
- Send invoice email to customer email address
- Include PDF attachment or link to invoice
- Update invoice status to 'SENT'
- Set `sentAt` timestamp
- Return 404 if invoice not found
- Return 400 if invoice already cancelled

**Email Template Needed:**
```
Subject: Invoice #{invoiceNumber} from {CompanyName}

Hi {CustomerName},

Please find attached invoice #{invoiceNumber} for ${amount}.

Due Date: {dueDate}
Payment Terms: {paymentTerms}

[View Invoice Button]

Best regards,
{CompanyName}
```

**Current Status:**
- Frontend calls this endpoint when "Create & Send" button is clicked
- Frontend falls back to status update only when endpoint returns 404
- Needs backend implementation to actually send emails

---

### 5. Reimbursements Management

**Status:** Frontend 100% complete, Backend 0% complete
**Importance:** HIGH - Employee expense management is critical for operations

#### Required API Endpoints

#### GET `/api/v1/reimbursements`
Get all reimbursements for authenticated user's company.

**Query Parameters:**
- `status` (optional): Filter by status (pending, approved, rejected, paid)
- `employeeId` (optional): Filter by employee
- `startDate` (optional): Filter by date range
- `endDate` (optional): Filter by date range

**Response:**
```json
{
  "reimbursements": [
    {
      "id": 1,
      "externalId": "uuid",
      "employeeId": "user-id",
      "employeeName": "Sarah Chen",
      "employeeEmail": "sarah@company.com",
      "amount": 127.50,
      "category": "Travel",
      "description": "Uber to client meeting",
      "merchant": "Uber",
      "date": "2024-02-08T00:00:00Z",
      "submittedAt": "2024-02-08T10:30:00Z",
      "status": "PENDING",
      "receiptUrl": "https://storage.../receipt.pdf",
      "approvedBy": null,
      "approvedAt": null,
      "rejectionReason": null,
      "paidAt": null,
      "paymentMethod": null,
      "createdAt": "2024-02-08T10:30:00Z",
      "updatedAt": "2024-02-08T10:30:00Z"
    }
  ],
  "total": 50
}
```

---

#### POST `/api/v1/reimbursements`
Create new reimbursement request.

**Request Body:**
```json
{
  "amount": 127.50,
  "category": "Travel",
  "description": "Uber to client meeting",
  "merchant": "Uber",
  "date": "2024-02-08",
  "receiptFile": "base64-encoded-file-or-url"
}
```

**Response:** Created Reimbursement object

**Requirements:**
- Upload receipt file to storage (S3, GCS, etc.)
- Create notification for approvers
- Set status to 'PENDING'
- Record submitted timestamp

---

#### GET `/api/v1/reimbursements/:id`
Get specific reimbursement details.

**Response:** Reimbursement object

---

#### PUT `/api/v1/reimbursements/:id/approve`
Approve reimbursement request.

**Request Body:**
```json
{
  "notes": "Approved - valid business expense"
}
```

**Response:** Updated Reimbursement with status 'APPROVED'

**Requirements:**
- Only OWNER/ADMIN can approve
- Record approver ID and timestamp
- Create notification for employee
- Update status to 'APPROVED'

---

#### PUT `/api/v1/reimbursements/:id/reject`
Reject reimbursement request.

**Request Body:**
```json
{
  "reason": "Missing receipt or invalid expense category"
}
```

**Response:** Updated Reimbursement with status 'REJECTED'

**Requirements:**
- Only OWNER/ADMIN can reject
- Record rejection reason
- Create notification for employee
- Update status to 'REJECTED'

---

#### PUT `/api/v1/reimbursements/:id/pay`
Mark reimbursement as paid.

**Request Body:**
```json
{
  "paymentMethod": "ACH",
  "transactionId": "txn_123456",
  "notes": "Paid via direct deposit"
}
```

**Response:** Updated Reimbursement with status 'PAID'

**Requirements:**
- Only OWNER/ADMIN can mark as paid
- Must be in 'APPROVED' status
- Record payment timestamp and method
- Create notification for employee
- Update status to 'PAID'

---

#### DELETE `/api/v1/reimbursements/:id`
Delete/cancel reimbursement request.

**Response:** 204 No Content

**Requirements:**
- Employee can only delete their own pending requests
- OWNER/ADMIN can delete any request
- Soft delete recommended

---

### Database Schema - Reimbursements

```sql
CREATE TABLE reimbursements (
  id BIGSERIAL PRIMARY KEY,
  external_id UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  company_id BIGINT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  employee_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount DECIMAL(10, 2) NOT NULL CHECK (amount > 0),
  category VARCHAR(100) NOT NULL,
  description TEXT NOT NULL,
  merchant VARCHAR(255),
  expense_date DATE NOT NULL,
  submitted_at TIMESTAMP NOT NULL DEFAULT NOW(),
  status VARCHAR(50) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'PAID')),
  receipt_url TEXT,
  approved_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
  approved_at TIMESTAMP,
  rejection_reason TEXT,
  paid_at TIMESTAMP,
  payment_method VARCHAR(50),
  payment_transaction_id VARCHAR(255),
  notes TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_reimbursements_company ON reimbursements(company_id);
CREATE INDEX idx_reimbursements_employee ON reimbursements(employee_id);
CREATE INDEX idx_reimbursements_status ON reimbursements(status);
CREATE INDEX idx_reimbursements_date ON reimbursements(expense_date);
```

---

### 6. Tasks & Task Management

**Status:** Frontend 0% complete, Backend 0% complete
**Importance:** MEDIUM - Task tracking for team collaboration
**Inspiration:** Ramp, Brex, Mercury task management features

#### Overview
Task management system for tracking company tasks, approvals, assignments, and deadlines. Similar to Ramp's approval workflows and Mercury's task lists.

#### Required API Endpoints

#### GET `/api/v1/tasks`
Get all tasks for authenticated user.

**Query Parameters:**
- `status` (optional): Filter by status (pending, in_progress, completed, cancelled)
- `assignedTo` (optional): Filter by assignee
- `priority` (optional): Filter by priority (low, medium, high, urgent)
- `dueDate` (optional): Filter by due date

**Response:**
```json
{
  "tasks": [
    {
      "id": 1,
      "externalId": "uuid",
      "title": "Review and approve Q1 budget",
      "description": "Review quarterly budget proposal from finance team",
      "type": "APPROVAL",
      "status": "PENDING",
      "priority": "HIGH",
      "assignedTo": "user-id",
      "assignedToName": "John Doe",
      "createdBy": "creator-id",
      "createdByName": "Sarah Chen",
      "dueDate": "2024-02-15T00:00:00Z",
      "completedAt": null,
      "relatedEntityType": "BUDGET",
      "relatedEntityId": "budget-uuid",
      "metadata": {
        "amount": 50000,
        "department": "Engineering"
      },
      "createdAt": "2024-02-08T10:00:00Z",
      "updatedAt": "2024-02-08T10:00:00Z"
    }
  ],
  "total": 25
}
```

---

#### POST `/api/v1/tasks`
Create new task.

**Request Body:**
```json
{
  "title": "Review vendor contract",
  "description": "Review and sign agreement with new SaaS vendor",
  "type": "APPROVAL",
  "priority": "MEDIUM",
  "assignedTo": "user-id",
  "dueDate": "2024-02-20",
  "relatedEntityType": "CONTRACT",
  "relatedEntityId": "contract-uuid"
}
```

**Response:** Created Task object

---

#### PUT `/api/v1/tasks/:id`
Update task details.

**Request Body:**
```json
{
  "title": "Updated title",
  "description": "Updated description",
  "status": "IN_PROGRESS",
  "priority": "HIGH",
  "dueDate": "2024-02-25"
}
```

**Response:** Updated Task object

---

#### PUT `/api/v1/tasks/:id/complete`
Mark task as completed.

**Response:** Updated Task with status 'COMPLETED'

---

#### PUT `/api/v1/tasks/:id/cancel`
Cancel task.

**Request Body:**
```json
{
  "reason": "No longer needed"
}
```

**Response:** Updated Task with status 'CANCELLED'

---

#### DELETE `/api/v1/tasks/:id`
Delete task.

**Response:** 204 No Content

---

### Database Schema - Tasks

```sql
CREATE TABLE tasks (
  id BIGSERIAL PRIMARY KEY,
  external_id UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  company_id BIGINT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  type VARCHAR(50) NOT NULL CHECK (type IN ('APPROVAL', 'REVIEW', 'ACTION', 'REMINDER')),
  status VARCHAR(50) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED')),
  priority VARCHAR(50) NOT NULL DEFAULT 'MEDIUM' CHECK (priority IN ('LOW', 'MEDIUM', 'HIGH', 'URGENT')),
  assigned_to BIGINT REFERENCES users(id) ON DELETE SET NULL,
  created_by BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  due_date TIMESTAMP,
  completed_at TIMESTAMP,
  completed_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
  cancelled_at TIMESTAMP,
  cancellation_reason TEXT,
  related_entity_type VARCHAR(50),
  related_entity_id VARCHAR(255),
  metadata JSONB,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_tasks_company ON tasks(company_id);
CREATE INDEX idx_tasks_assigned_to ON tasks(assigned_to);
CREATE INDEX idx_tasks_status ON tasks(status);
CREATE INDEX idx_tasks_priority ON tasks(priority);
CREATE INDEX idx_tasks_due_date ON tasks(due_date);
CREATE INDEX idx_tasks_related_entity ON tasks(related_entity_type, related_entity_id);
```

---

### Task Notification Types

Auto-generate tasks for:
1. **Reimbursement Approval** - When new reimbursement submitted
2. **Contract Signature** - When contract needs signature
3. **Invoice Approval** - When invoice needs approval
4. **Team Member Onboarding** - When new team member joins
5. **Compliance Deadlines** - Tax filings, annual reports, etc.

---

### 7. AI Chat Assistant

#### POST `/api/v1/chat/message`
Send message to AI assistant.

**Request:**
```json
{
  "message": "Help me create an NDA",
  "conversationHistory": [
    {
      "role": "user",
      "content": "Previous message",
      "timestamp": "2024-01-15T00:00:00Z"
    }
  ],
  "context": {
    "contractType": "NDA",
    "companyId": "company-uuid",
    "templateId": "template-uuid"
  }
}
```

**Response:**
```json
{
  "content": "I can help you create an NDA...",
  "stopReason": "end_turn",
  "suggestions": [
    "What should be included in the NDA?",
    "How long should the confidentiality period be?"
  ],
  "nextQuestion": "Who are the parties involved?"
}
```

---

#### POST `/api/v1/chat/questions`
Generate questions for contract type.

**Request:**
```json
{
  "contractType": "NDA"
}
```

**Response:**
```json
{
  "questions": [
    "Who are the disclosing and receiving parties?",
    "What is the purpose of sharing confidential information?",
    "What is the duration of the confidentiality period?"
  ]
}
```

---

## 🟢 NICE TO HAVE - Future Enhancements

### 1. Email Delivery System

- Set up SMTP or email service (SendGrid, AWS SES, etc.)
- Email templates system
- Email queue for reliability
- Track email delivery status

### 2. Permissions Middleware

Create middleware to check permissions before operations:

```go
func RequirePermission(permission string) gin.HandlerFunc {
  return func(c *gin.Context) {
    user := getCurrentUser(c)
    teamMember := getTeamMember(user.ID)

    if !teamMember.Permissions[permission] {
      c.JSON(403, gin.H{"error": "Insufficient permissions"})
      c.Abort()
      return
    }

    c.Next()
  }
}
```

### 3. Audit Logging

Track all important actions:

```sql
CREATE TABLE audit_logs (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT REFERENCES users(id),
  team_member_id BIGINT REFERENCES team_members(id),
  action VARCHAR(100) NOT NULL,
  resource_type VARCHAR(50) NOT NULL,
  resource_id VARCHAR(255) NOT NULL,
  changes JSONB,
  ip_address VARCHAR(45),
  user_agent TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
```

Actions to log:
- Contract created/edited/deleted/signed
- Team member invited/removed/role changed
- Company created/updated/deleted
- Invoice created/updated/deleted

### 4. Contract Version History

```sql
CREATE TABLE contract_versions (
  id BIGSERIAL PRIMARY KEY,
  contract_id BIGINT REFERENCES contracts(id) ON DELETE CASCADE,
  version_number INT NOT NULL,
  content TEXT,
  file_data JSONB,
  edited_by BIGINT REFERENCES users(id),
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),

  CONSTRAINT unique_contract_version UNIQUE (contract_id, version_number)
);
```

### 5. Webhook System

Allow companies to receive webhooks for events:
- Contract signed
- Team member joined
- Invoice paid
- etc.

---

## 📋 Environment Variables Required

Add these to your `.env` file:

```bash
# Email Configuration
SMTP_HOST=smtp.sendgrid.net
SMTP_PORT=587
SMTP_USER=apikey
SMTP_PASSWORD=your-sendgrid-api-key
FROM_EMAIL=noreply@pagga.io
FROM_NAME=Pagga

# Frontend URL (for invitation links, redirects)
FRONTEND_URL=https://pagga.stage.rpine.xyz

# Security
INVITATION_TOKEN_SECRET=random-secret-key-here
INVITATION_EXPIRY_DAYS=7

# Optional: AI/Chat
OPENAI_API_KEY=your-openai-key
ANTHROPIC_API_KEY=your-anthropic-key
```

---

## 🧪 Testing Checklist

For each endpoint, ensure:
- ✅ Happy path works
- ✅ Authentication required
- ✅ Authorization checks (role-based)
- ✅ Input validation
- ✅ Error handling (400, 401, 403, 404, 500)
- ✅ Database transactions where needed
- ✅ SQL injection prevention
- ✅ XSS prevention
- ✅ Rate limiting

---

## 📊 Priority Summary

1. **CRITICAL:** Team Management API (9 endpoints) - Frontend is waiting
2. **HIGH:** Reimbursements Management (7 endpoints) - Frontend is waiting
3. **HIGH:** Invoice sending endpoint (POST /invoices/:id/send) - Frontend calling but not implemented
4. **HIGH:** Contract editing, Multi-signature support
5. **MEDIUM:** Tasks Management (6 endpoints) - Marked as "coming soon" in navigation
6. **MEDIUM:** Notifications system, Email delivery
7. **LOW:** Audit logging, Webhooks, Version history

---

## 🚀 Suggested Implementation Order

1. **Week 1:** Team Management
   - Database schema
   - All 9 endpoints
   - Email invitation system
   - Basic permissions checks

2. **Week 2:** Enhanced Contracts
   - Contract editing endpoint
   - Multi-signature support
   - Status management

3. **Week 3:** Notifications
   - Notification endpoints
   - Generate notifications for key events
   - Real-time updates (optional: WebSocket)

4. **Week 4:** Polish & Testing
   - Permissions middleware
   - Audit logging
   - Comprehensive testing
   - Performance optimization

---

## 📝 Notes

- Frontend already has full error handling and fallback mechanisms
- All TypeScript types are defined in `/appfront/types/api.ts`
- API client is in `/appfront/lib/api/`
- Frontend uses camelCase for API responses (make sure backend returns camelCase or add transformation)
- All frontend features gracefully degrade when APIs return 404

---

**Last Updated:** 2026-02-11
**Frontend Status:** Team management, reimbursements, invoices complete - waiting for backend APIs
**Backend Status:** Core features exist, team management, reimbursements, tasks, and invoice sending needed

## Recent Changes

### 2026-02-11 - Latest Update
- **Added Reimbursements Management** - 7 new endpoints for employee expense reimbursements
  - Complete frontend UI with approval workflow
  - Inspired by Ramp, Brex, Mercury reimbursement features
  - Database schema and full API specifications included
  - Marked as HIGH PRIORITY

- **Added Tasks Management** - 6 endpoints for task tracking and approvals
  - Marked as "coming soon" in navigation
  - Auto-task generation for reimbursements, contracts, invoices
  - Database schema and API specifications included
  - Marked as MEDIUM PRIORITY

- **Invoice Sending Endpoint** - Added `POST /api/v1/invoices/:id/send`
  - Frontend already calls this endpoint when "Create & Send" button is clicked
  - Currently falls back to status update only (no email sent)
  - Marked as HIGH PRIORITY - critical for invoice workflow
