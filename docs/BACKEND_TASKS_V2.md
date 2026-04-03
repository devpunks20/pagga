# Backend Implementation Tasks - v2.0

**Last Updated:** 2026-02-11
**Status:** Team Management (0%), Reimbursements (0%), Invoice Sending (0%), Tasks (0%)
**Priority:** See implementation roadmap below

---

## 📋 Table of Contents

1. [Implementation Roadmap](#implementation-roadmap)
2. [API Standards & Best Practices](#api-standards--best-practices)
3. [Authentication & Authorization](#authentication--authorization)
4. [High Priority Tasks](#high-priority-tasks)
5. [Medium Priority Tasks](#medium-priority-tasks)
6. [Testing & Quality Assurance](#testing--quality-assurance)
7. [Monitoring & Observability](#monitoring--observability)
8. [Deployment Strategy](#deployment-strategy)

---

## 📅 Implementation Roadmap

### Sprint 1 (Week 1): Team Management Foundation
**Goal:** Enable team member management and role-based permissions

**Tasks:**
- [ ] Database migration for `team_members` table
- [ ] Implement permission middleware
- [ ] Create team member CRUD endpoints (GET, POST, PUT, DELETE)
- [ ] Email invitation system integration
- [ ] Unit tests for team services

**Deliverables:**
- 9 team management endpoints
- Permission-based access control
- Email invitation flow
- 90%+ test coverage

**Estimated Effort:** 40 hours

---

### Sprint 2 (Week 2): Reimbursements System
**Goal:** Complete employee expense reimbursement workflow

**Tasks:**
- [ ] Database migration for `reimbursements` table
- [ ] File upload service for receipts (S3/GCS)
- [ ] Reimbursement CRUD + workflow endpoints
- [ ] Notification triggers for status changes
- [ ] Admin approval interface logic

**Deliverables:**
- 7 reimbursement endpoints
- Receipt file storage
- Approval workflow
- Email notifications

**Estimated Effort:** 30 hours

---

### Sprint 3 (Week 3): Invoice Sending & Tasks
**Goal:** Complete invoice delivery and task management

**Tasks:**
- [ ] Invoice email sending endpoint
- [ ] PDF generation for invoices
- [ ] Tasks database schema
- [ ] Task CRUD endpoints
- [ ] Auto-task generation for key events

**Deliverables:**
- Invoice sending with PDF
- 6 task management endpoints
- Event-driven task creation

**Estimated Effort:** 25 hours

---

### Sprint 4 (Week 4): Polish & Optimization
**Goal:** Performance, security, and production readiness

**Tasks:**
- [ ] API response caching
- [ ] Rate limiting implementation
- [ ] Security audit
- [ ] Load testing
- [ ] Documentation completion

**Deliverables:**
- Optimized API performance
- Production-ready security
- Complete API documentation

**Estimated Effort:** 15 hours

---

## 🔐 API Standards & Best Practices

### Response Format Standard

**Success Response (200, 201):**
```json
{
  "data": { /* resource or array */ },
  "message": "Operation completed successfully",
  "timestamp": "2026-02-11T10:30:00Z"
}
```

**Error Response (4xx, 5xx):**
```json
{
  "error": {
    "code": "RESOURCE_NOT_FOUND",
    "message": "Team member not found",
    "details": {
      "memberId": "abc-123"
    }
  },
  "timestamp": "2026-02-11T10:30:00Z"
}
```

### HTTP Status Codes

- **200 OK** - Successful GET, PUT, PATCH
- **201 Created** - Successful POST (resource created)
- **204 No Content** - Successful DELETE
- **400 Bad Request** - Invalid input, validation errors
- **401 Unauthorized** - Missing or invalid authentication
- **403 Forbidden** - Insufficient permissions
- **404 Not Found** - Resource doesn't exist
- **409 Conflict** - Duplicate resource, constraint violation
- **422 Unprocessable Entity** - Business logic validation failed
- **429 Too Many Requests** - Rate limit exceeded
- **500 Internal Server Error** - Server-side error
- **503 Service Unavailable** - Service temporarily down

### Error Codes

```go
const (
    ErrCodeValidation        = "VALIDATION_ERROR"
    ErrCodeNotFound          = "RESOURCE_NOT_FOUND"
    ErrCodeDuplicate         = "DUPLICATE_RESOURCE"
    ErrCodeUnauthorized      = "UNAUTHORIZED"
    ErrCodeForbidden         = "FORBIDDEN"
    ErrCodeRateLimit         = "RATE_LIMIT_EXCEEDED"
    ErrCodeInternal          = "INTERNAL_ERROR"
    ErrCodeServiceUnavailable = "SERVICE_UNAVAILABLE"
)
```

---

## 🔐 Authentication & Authorization

### Authentication Flow

All endpoints require Bearer token authentication:

```
Authorization: Bearer <jwt_token>
```

**Token Validation:**
```go
func AuthMiddleware() gin.HandlerFunc {
    return func(c *gin.Context) {
        token := c.GetHeader("Authorization")
        if token == "" {
            c.JSON(401, gin.H{"error": "Missing authorization header"})
            c.Abort()
            return
        }

        // Validate JWT token
        claims, err := validateJWT(token)
        if err != nil {
            c.JSON(401, gin.H{"error": "Invalid token"})
            c.Abort()
            return
        }

        // Attach user to context
        c.Set("user_id", claims.UserID)
        c.Set("company_id", claims.CompanyID)
        c.Next()
    }
}
```

### Permission-Based Authorization

```go
func RequirePermission(permission string) gin.HandlerFunc {
    return func(c *gin.Context) {
        userID := c.GetString("user_id")
        companyID := c.GetInt64("company_id")

        // Get team member
        member, err := teamService.GetMemberByUserID(userID, companyID)
        if err != nil {
            c.JSON(403, gin.H{"error": "Access denied"})
            c.Abort()
            return
        }

        // Check permission
        if !member.Permissions[permission] {
            c.JSON(403, gin.H{
                "error": "Insufficient permissions",
                "required": permission,
            })
            c.Abort()
            return
        }

        c.Next()
    }
}

// Usage
router.POST("/team/members/invite",
    AuthMiddleware(),
    RequirePermission("canInviteMembers"),
    teamController.InviteMember)
```

### Role Hierarchy

```go
type Role string

const (
    RoleOwner        Role = "OWNER"
    RoleAdmin        Role = "ADMIN"
    RoleLegalCounsel Role = "LEGAL_COUNSEL"
    RoleMember       Role = "MEMBER"
)

func GetPermissionsForRole(role Role) map[string]bool {
    permissions := map[string]bool{
        "canSignContracts":    false,
        "canCreateContracts":  false,
        "canEditContracts":    false,
        "canDeleteContracts":  false,
        "canInviteMembers":    false,
        "canManageTeam":       false,
    }

    switch role {
    case RoleOwner, RoleAdmin:
        permissions["canSignContracts"] = true
        permissions["canCreateContracts"] = true
        permissions["canEditContracts"] = true
        permissions["canDeleteContracts"] = true
        permissions["canInviteMembers"] = true
        permissions["canManageTeam"] = true
    case RoleLegalCounsel:
        permissions["canSignContracts"] = true
        permissions["canCreateContracts"] = true
        permissions["canEditContracts"] = true
    case RoleMember:
        // Default permissions only
    }

    return permissions
}
```

---

## 🔴 HIGH PRIORITY TASKS

## 1. Team Management System

**Priority:** P0 - CRITICAL
**Estimated Time:** 40 hours
**Dependencies:** None
**Frontend Status:** ✅ Complete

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
CREATE INDEX idx_team_members_status ON team_members(status);
```

### API Endpoints

#### GET `/api/v1/team/members`

**Description:** Get all team members for authenticated user's company

**Authentication:** Required
**Permissions:** None (any authenticated team member)
**Rate Limit:** 100 requests/minute

**Query Parameters:**
- `status` (optional): Filter by status (ACTIVE, PENDING, INACTIVE)
- `role` (optional): Filter by role
- `page` (optional): Page number (default: 1)
- `limit` (optional): Items per page (default: 50, max: 100)

**Response (200):**
```json
{
  "members": [
    {
      "id": 1,
      "externalId": "550e8400-e29b-41d4-a716-446655440000",
      "userId": "user-123",
      "companyId": 456,
      "name": "John Doe",
      "email": "john@example.com",
      "role": "ADMIN",
      "status": "ACTIVE",
      "invitedAt": "2024-01-01T00:00:00Z",
      "joinedAt": "2024-01-01T12:00:00Z",
      "lastActive": "2024-01-15T10:30:00Z",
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
      "updatedAt": "2024-01-15T10:30:00Z"
    }
  ],
  "total": 15,
  "page": 1,
  "limit": 50,
  "hasMore": false
}
```

**Error Responses:**
- `401 Unauthorized` - Missing or invalid authentication
- `500 Internal Server Error` - Database error

**Implementation Example:**

```go
func (tc *TeamController) GetMembers(c *gin.Context) {
    companyID := c.GetInt64("company_id")

    // Parse query params
    status := c.Query("status")
    role := c.Query("role")
    page := c.DefaultQuery("page", "1")
    limit := c.DefaultQuery("limit", "50")

    // Validate pagination
    pageNum, _ := strconv.Atoi(page)
    limitNum, _ := strconv.Atoi(limit)
    if limitNum > 100 {
        limitNum = 100
    }

    // Get members
    members, total, err := tc.teamService.GetMembers(companyID, status, role, pageNum, limitNum)
    if err != nil {
        log.Error().Err(err).Msg("Failed to get team members")
        c.JSON(500, gin.H{"error": "Failed to retrieve team members"})
        return
    }

    c.JSON(200, gin.H{
        "members":  members,
        "total":    total,
        "page":     pageNum,
        "limit":    limitNum,
        "hasMore":  (pageNum * limitNum) < total,
    })
}
```

**Caching Strategy:**
- Cache team members list per company for 5 minutes
- Invalidate cache on any team member update
- Cache key: `team:members:{company_id}:{filters_hash}`

---

#### POST `/api/v1/team/members/invite`

**Description:** Invite new team member to company

**Authentication:** Required
**Permissions:** `canInviteMembers`
**Rate Limit:** 20 invitations/hour per company

**Request Body:**
```json
{
  "name": "Jane Smith",
  "email": "jane@example.com",
  "role": "LEGAL_COUNSEL",
  "message": "Join our legal team!"
}
```

**Validation:**
- `name`: Required, 2-255 characters
- `email`: Required, valid email format
- `role`: Required, one of: ADMIN, LEGAL_COUNSEL, MEMBER (cannot invite OWNER)
- `message`: Optional, max 500 characters

**Response (201):**
```json
{
  "id": 2,
  "externalId": "660e8400-e29b-41d4-a716-446655440001",
  "name": "Jane Smith",
  "email": "jane@example.com",
  "role": "LEGAL_COUNSEL",
  "status": "PENDING",
  "invitedAt": "2024-01-15T10:00:00Z",
  "permissions": {
    "canSignContracts": true,
    "canCreateContracts": true,
    "canEditContracts": true,
    "canDeleteContracts": false,
    "canInviteMembers": false,
    "canManageTeam": false
  },
  "invitedBy": "current-user-id",
  "createdAt": "2024-01-15T10:00:00Z",
  "updatedAt": "2024-01-15T10:00:00Z"
}
```

**Error Responses:**
- `400 Bad Request` - Invalid input data
- `401 Unauthorized` - Not authenticated
- `403 Forbidden` - Insufficient permissions
- `409 Conflict` - Email already exists in company
- `429 Too Many Requests` - Rate limit exceeded

**Implementation Example:**

```go
func (tc *TeamController) InviteMember(c *gin.Context) {
    companyID := c.GetInt64("company_id")
    inviterID := c.GetString("user_id")

    var req InviteMemberRequest
    if err := c.ShouldBindJSON(&req); err != nil {
        c.JSON(400, gin.H{"error": "Invalid request body"})
        return
    }

    // Validate
    if err := validateInviteRequest(&req); err != nil {
        c.JSON(400, gin.H{"error": err.Error()})
        return
    }

    // Check if email already exists
    exists, err := tc.teamService.EmailExists(companyID, req.Email)
    if err != nil {
        log.Error().Err(err).Msg("Failed to check email existence")
        c.JSON(500, gin.H{"error": "Internal error"})
        return
    }
    if exists {
        c.JSON(409, gin.H{
            "error": "Email already exists in company",
            "email": req.Email,
        })
        return
    }

    // Generate invitation token
    token, err := generateSecureToken(32)
    if err != nil {
        log.Error().Err(err).Msg("Failed to generate token")
        c.JSON(500, gin.H{"error": "Failed to generate invitation"})
        return
    }

    // Create team member
    member := &TeamMember{
        CompanyID:            companyID,
        Name:                 req.Name,
        Email:                req.Email,
        Role:                 req.Role,
        Status:               "PENDING",
        Permissions:          GetPermissionsForRole(req.Role),
        InvitedBy:            inviterID,
        InvitationToken:      token,
        InvitationExpiresAt:  time.Now().Add(7 * 24 * time.Hour),
    }

    if err := tc.teamService.Create(member); err != nil {
        log.Error().Err(err).Msg("Failed to create team member")
        c.JSON(500, gin.H{"error": "Failed to create invitation"})
        return
    }

    // Send invitation email asynchronously
    go func() {
        if err := tc.emailService.SendInvitation(member, req.Message); err != nil {
            log.Error().Err(err).Str("email", member.Email).Msg("Failed to send invitation email")
        }
    }()

    // Create notification
    go tc.notificationService.Create(&Notification{
        UserID:  inviterID,
        Type:    "TEAM_MEMBER_INVITED",
        Title:   "Team member invited",
        Message: fmt.Sprintf("Invitation sent to %s", member.Email),
    })

    c.JSON(201, member)
}
```

**Email Template:**

```html
Subject: You've been invited to join {{CompanyName}} on Pagga

Hi {{Name}},

{{InviterName}} has invited you to join {{CompanyName}} as a {{Role}} on Pagga.

{{#if Message}}
Personal message: {{Message}}
{{/if}}

<a href="{{FrontendURL}}/team/invitations/{{Token}}/accept">Accept Invitation</a>

This invitation will expire in 7 days.

Best regards,
The Pagga Team
```

---

## 2. Reimbursements Management System

**Priority:** P0 - CRITICAL
**Estimated Time:** 30 hours
**Dependencies:** Team Management (for permissions)
**Frontend Status:** ✅ Complete

### Database Schema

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
  receipt_file_key VARCHAR(500),
  approved_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
  approved_at TIMESTAMP,
  rejection_reason TEXT,
  paid_at TIMESTAMP,
  payment_method VARCHAR(50),
  payment_transaction_id VARCHAR(255),
  notes TEXT,
  metadata JSONB,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_reimbursements_company ON reimbursements(company_id);
CREATE INDEX idx_reimbursements_employee ON reimbursements(employee_id);
CREATE INDEX idx_reimbursements_status ON reimbursements(status);
CREATE INDEX idx_reimbursements_date ON reimbursements(expense_date);
CREATE INDEX idx_reimbursements_created ON reimbursements(created_at DESC);
```

### File Storage Strategy

**Service:** AWS S3 or Google Cloud Storage
**Bucket Structure:** `{environment}/reimbursements/{company_id}/{year}/{month}/{reimbursement_id}/`
**File Naming:** `receipt_{timestamp}_{random}.{ext}`
**Max File Size:** 10MB
**Allowed Types:** PDF, JPG, JPEG, PNG, HEIC
**Retention:** 7 years (compliance requirement)

**Upload Flow:**
```go
func (rs *ReimbursementService) UploadReceipt(file multipart.File, header *multipart.FileHeader, companyID int64, reimbursementID string) (string, error) {
    // Validate file type
    if !isAllowedFileType(header.Filename) {
        return "", errors.New("Invalid file type")
    }

    // Validate file size
    if header.Size > 10*1024*1024 {
        return "", errors.New("File too large (max 10MB)")
    }

    // Generate file key
    ext := filepath.Ext(header.Filename)
    fileKey := fmt.Sprintf("reimbursements/%d/%s/receipt_%d_%s%s",
        companyID,
        time.Now().Format("2006/01"),
        time.Now().Unix(),
        generateRandomString(8),
        ext)

    // Upload to S3
    url, err := rs.storageService.Upload(fileKey, file, header.Size)
    if err != nil {
        return "", err
    }

    return url, nil
}
```

### API Endpoints

#### POST `/api/v1/reimbursements`

**Description:** Create new reimbursement request with receipt upload

**Authentication:** Required
**Permissions:** Any team member can submit
**Rate Limit:** 50 requests/hour per user
**Content-Type:** `multipart/form-data`

**Form Data:**
```
amount: 127.50
category: Travel
description: Uber to client meeting
merchant: Uber
date: 2024-02-08
receiptFile: [binary file data]
```

**Response (201):**
```json
{
  "id": 1,
  "externalId": "reimb-001",
  "employeeId": "user-123",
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
  "createdAt": "2024-02-08T10:30:00Z",
  "updatedAt": "2024-02-08T10:30:00Z"
}
```

**Implementation:**
```go
func (rc *ReimbursementController) Create(c *gin.Context) {
    companyID := c.GetInt64("company_id")
    employeeID := c.GetString("user_id")

    // Parse form data
    amount, _ := strconv.ParseFloat(c.PostForm("amount"), 64)
    category := c.PostForm("category")
    description := c.PostForm("description")
    merchant := c.PostForm("merchant")
    dateStr := c.PostForm("date")

    // Parse date
    expenseDate, err := time.Parse("2006-01-02", dateStr)
    if err != nil {
        c.JSON(400, gin.H{"error": "Invalid date format"})
        return
    }

    // Get receipt file
    file, header, err := c.Request.FormFile("receiptFile")
    if err != nil {
        c.JSON(400, gin.H{"error": "Receipt file required"})
        return
    }
    defer file.Close()

    // Create reimbursement
    reimbursement := &Reimbursement{
        CompanyID:   companyID,
        EmployeeID:  employeeID,
        Amount:      amount,
        Category:    category,
        Description: description,
        Merchant:    merchant,
        ExpenseDate: expenseDate,
        Status:      "PENDING",
    }

    if err := rc.reimbursementService.Create(reimbursement, file, header); err != nil {
        log.Error().Err(err).Msg("Failed to create reimbursement")
        c.JSON(500, gin.H{"error": "Failed to create reimbursement"})
        return
    }

    // Notify admins
    go rc.notificationService.NotifyAdminsNewReimbursement(companyID, reimbursement)

    // Create auto-task for approval
    go rc.taskService.CreateApprovalTask(companyID, "REIMBURSEMENT", reimbursement.ExternalID)

    c.JSON(201, reimbursement)
}
```

---

## 🟡 MEDIUM PRIORITY TASKS

## 3. Invoice Sending System

**Priority:** P1 - HIGH
**Estimated Time:** 15 hours
**Dependencies:** None
**Frontend Status:** ✅ Complete

### POST `/api/v1/invoices/:id/send`

**Description:** Send invoice email to customer with PDF attachment

**Authentication:** Required
**Permissions:** Any team member who created the invoice or has `canManageInvoices`
**Rate Limit:** 10 sends/minute per company

**Response (200):**
```json
{
  "id": 1,
  "externalId": "inv-001",
  "status": "SENT",
  "sentAt": "2024-02-11T10:30:00Z",
  "sentTo": "customer@example.com",
  "deliveryStatus": "DELIVERED"
}
```

**PDF Generation:**
```go
func (is *InvoiceService) GeneratePDF(invoice *Invoice) ([]byte, error) {
    // Use library like gopdf or chromedp to generate PDF
    pdf := createInvoicePDF(invoice)
    return pdf.Bytes(), nil
}
```

**Email Service:**
```go
func (es *EmailService) SendInvoice(invoice *Invoice, pdfData []byte) error {
    msg := &mail.Message{
        To:      []string{invoice.CustomerEmail},
        From:    "invoices@pagga.io",
        Subject: fmt.Sprintf("Invoice #%s from %s", invoice.Number, invoice.CompanyName),
        Body:    renderInvoiceEmailTemplate(invoice),
        Attachments: []mail.Attachment{
            {
                Filename: fmt.Sprintf("invoice_%s.pdf", invoice.Number),
                Data:     pdfData,
                MimeType: "application/pdf",
            },
        },
    }

    return es.smtpService.Send(msg)
}
```

---

## 📊 Testing & Quality Assurance

### Unit Testing Requirements

**Coverage Target:** 90%+ for all services
**Framework:** Go testing package + testify

**Example Test:**
```go
func TestTeamService_InviteMember(t *testing.T) {
    // Setup
    mockRepo := new(MockTeamRepository)
    mockEmail := new(MockEmailService)
    service := NewTeamService(mockRepo, mockEmail)

    // Test case: successful invitation
    t.Run("successful invitation", func(t *testing.T) {
        req := &InviteMemberRequest{
            Name:  "Jane Doe",
            Email: "jane@example.com",
            Role:  "ADMIN",
        }

        mockRepo.On("EmailExists", mock.Anything, req.Email).Return(false, nil)
        mockRepo.On("Create", mock.Anything).Return(nil)
        mockEmail.On("SendInvitation", mock.Anything, mock.Anything).Return(nil)

        member, err := service.InviteMember(1, req, "inviter-123")

        assert.NoError(t, err)
        assert.NotNil(t, member)
        assert.Equal(t, "PENDING", member.Status)
        mockRepo.AssertExpectations(t)
    })

    // Test case: duplicate email
    t.Run("duplicate email", func(t *testing.T) {
        req := &InviteMemberRequest{
            Name:  "Jane Doe",
            Email: "existing@example.com",
            Role:  "ADMIN",
        }

        mockRepo.On("EmailExists", mock.Anything, req.Email).Return(true, nil)

        member, err := service.InviteMember(1, req, "inviter-123")

        assert.Error(t, err)
        assert.Nil(t, member)
        assert.Contains(t, err.Error(), "already exists")
    })
}
```

### Integration Testing

**Framework:** Go testing + Docker containers for dependencies

```go
func TestTeamIntegration(t *testing.T) {
    // Start test database
    db := setupTestDB(t)
    defer db.Close()

    // Create service
    repo := NewTeamRepository(db)
    service := NewTeamService(repo, &MockEmailService{})

    // Test full workflow
    t.Run("invite and accept flow", func(t *testing.T) {
        // Invite member
        member, err := service.InviteMember(1, &InviteMemberRequest{...}, "inviter")
        require.NoError(t, err)

        // Accept invitation
        accepted, err := service.AcceptInvitation(member.InvitationToken, "user-123")
        require.NoError(t, err)
        assert.Equal(t, "ACTIVE", accepted.Status)
    })
}
```

### Performance Testing

**Tool:** k6 or Apache JMeter
**Target:** 1000 req/sec with <200ms p95 latency

**k6 Script:**
```javascript
import http from 'k6/http';
import { check } from 'k6';

export let options = {
  vus: 100,
  duration: '60s',
  thresholds: {
    http_req_duration: ['p(95)<200'],
    http_req_failed: ['rate<0.01'],
  },
};

export default function() {
  let res = http.get('https://api.pagga.io/v1/team/members', {
    headers: { 'Authorization': `Bearer ${__ENV.TOKEN}` },
  });

  check(res, {
    'status is 200': (r) => r.status === 200,
    'response time < 200ms': (r) => r.timings.duration < 200,
  });
}
```

---

## 📈 Monitoring & Observability

### Metrics to Track

**Application Metrics:**
- Request rate (req/sec)
- Response time (p50, p95, p99)
- Error rate (%)
- Database query time
- Cache hit rate

**Business Metrics:**
- Team member invitations sent/accepted
- Reimbursement approval time
- Invoice delivery rate
- Active users per company

**Implementation:**
```go
import (
    "github.com/prometheus/client_golang/prometheus"
    "github.com/prometheus/client_golang/prometheus/promauto"
)

var (
    httpRequestsTotal = promauto.NewCounterVec(
        prometheus.CounterOpts{
            Name: "http_requests_total",
            Help: "Total HTTP requests",
        },
        []string{"method", "endpoint", "status"},
    )

    httpDuration = promauto.NewHistogramVec(
        prometheus.HistogramOpts{
            Name: "http_request_duration_seconds",
            Help: "HTTP request duration",
            Buckets: prometheus.DefBuckets,
        },
        []string{"method", "endpoint"},
    )
)

func MetricsMiddleware() gin.HandlerFunc {
    return func(c *gin.Context) {
        start := time.Now()

        c.Next()

        duration := time.Since(start).Seconds()
        status := fmt.Sprintf("%d", c.Writer.Status())

        httpRequestsTotal.WithLabelValues(c.Request.Method, c.FullPath(), status).Inc()
        httpDuration.WithLabelValues(c.Request.Method, c.FullPath()).Observe(duration)
    }
}
```

### Logging Strategy

**Format:** Structured JSON logging
**Library:** zerolog or zap

```go
log.Info().
    Str("user_id", userID).
    Int64("company_id", companyID).
    Str("action", "invite_member").
    Str("invited_email", email).
    Msg("Team member invitation sent")
```

**Log Levels:**
- **ERROR:** Failed operations, exceptions
- **WARN:** Deprecated features, fallbacks used
- **INFO:** Important business events
- **DEBUG:** Detailed debugging information

---

## 🚀 Deployment Strategy

### Environment Configuration

**Development:**
- Local PostgreSQL
- Local S3 (MinIO)
- Mock email service

**Staging:**
- RDS PostgreSQL
- S3 bucket: `pagga-staging`
- SendGrid test mode

**Production:**
- RDS PostgreSQL (Multi-AZ)
- S3 bucket: `pagga-production`
- SendGrid production

### Database Migration

**Tool:** golang-migrate

```bash
# Create migration
migrate create -ext sql -dir migrations -seq add_team_members_table

# Run migrations
migrate -database "postgres://..." -path migrations up

# Rollback
migrate -database "postgres://..." -path migrations down 1
```

### Deployment Checklist

- [ ] Run database migrations
- [ ] Update environment variables
- [ ] Deploy new code (blue-green deployment)
- [ ] Run smoke tests
- [ ] Monitor error rates
- [ ] Verify email delivery
- [ ] Check Prometheus dashboards
- [ ] Update API documentation

---

## 📚 Additional Resources

- [Go Gin Framework](https://gin-gonic.com/)
- [PostgreSQL Best Practices](https://wiki.postgresql.org/wiki/Don%27t_Do_This)
- [AWS S3 SDK for Go](https://docs.aws.amazon.com/sdk-for-go/api/service/s3/)
- [SendGrid API Docs](https://docs.sendgrid.com/)
- [Prometheus Go Client](https://github.com/prometheus/client_golang)

---

**Document Version:** 2.0
**Maintained By:** Backend Team
**Review Schedule:** Weekly during implementation

