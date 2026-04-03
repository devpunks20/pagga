# Analytics Agent Setup Guide

This guide shows you how to set up and use the AI-powered analytics agent for Sp3nd financial data.

## Architecture Overview

```
Frontend (Next.js) → API Routes → Go Backend Agent → Claude AI → PostgreSQL/JSON Data
```

## What You Get

### 1. **Analytics Agent (Backend)**
- Natural language query processing
- AI-powered insights generation
- Automatic chart data formatting
- Personalized recommendations

### 2. **Beautiful Dashboard (Frontend)**
- Natural language search bar
- Interactive charts (Bar, Line, Pie)
- AI-generated insights
- Action items with priorities
- Responsive design

## Setup Instructions

### Backend Setup (Go)

1. **Set Environment Variables**
```bash
export ANTHROPIC_API_KEY="your-claude-api-key"
```

2. **Save Your Sp3nd JSON Data**
Place your JSON file at:
```
pagga_backend/data/sp3nd_data.json
```

3. **Register Analytics Routes**

Add to your `main.go`:

```go
import (
    "pagga/app/internal/controller"
    // ... other imports
)

func main() {
    router := gin.Default()

    api := router.Group("/api/v1")
    {
        // Register analytics agent routes
        if err := controller.RegisterAnalyticsRoutes(api, "data/sp3nd_data.json"); err != nil {
            log.Fatal("Failed to register analytics routes:", err)
        }

        // ... other routes
    }

    router.Run(":8080")
}
```

4. **Install Dependencies**
```bash
cd pagga_backend
go mod tidy
go run main.go
```

### Frontend Setup (Next.js)

1. **Set Environment Variables**

Create `.env.local`:
```bash
BACKEND_URL=http://localhost:8080
```

2. **Install Recharts (if not installed)**
```bash
cd appfront
npm install recharts
```

3. **Start Frontend**
```bash
npm run dev
```

4. **Access Dashboard**
Navigate to: `http://localhost:3000/analytics`

## API Endpoints

### 1. Ask Natural Language Questions
```bash
POST /api/v1/analytics/ask
```

**Request:**
```json
{
  "question": "What's my total spending this month?",
  "userId": "usr_476c62c1"
}
```

**Response:**
```json
{
  "summary": "You spent $2,914.03 this month across 14 orders",
  "insights": [
    "Electronics is your top category at 42% of spending",
    "You've earned 2,909 loyalty points",
    "You're at Premier tier with 50% fee discounts"
  ],
  "chartData": {
    "labels": ["Electronics", "Fashion", "Home", "Gaming"],
    "datasets": [{
      "label": "Spending by Category",
      "data": [1224, 507, 892, 291]
    }]
  },
  "chartType": "pie",
  "aiInsight": "Your electronics spending is 40% higher than average. Consider using your Solflare partnership benefit for 50% off fees on your next electronics purchase.",
  "actionItems": [
    {
      "title": "Use Solflare Discount",
      "description": "Save 50% on fees for electronics purchases",
      "priority": "HIGH"
    }
  ]
}
```

### 2. Get Dashboard Data
```bash
GET /api/v1/analytics/dashboard/:userId
```

### 3. Generate Insights
```bash
POST /api/v1/analytics/insights/:userId
```

## Usage Examples

### Frontend Component Usage

```tsx
import AnalyticsDashboard from '@/components/analytics/AnalyticsDashboard';

export default function Page() {
  return <AnalyticsDashboard userId="usr_476c62c1" />;
}
```

### Direct API Calls (Frontend)

```typescript
// Ask a question
const response = await fetch('/api/analytics/ask', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    question: "Show me my spending trends",
    userId: "usr_476c62c1"
  })
});

const data = await response.json();
console.log(data.summary);
console.log(data.insights);
```

## Example Questions to Try

1. **Spending Analysis**
   - "What's my total spending this month?"
   - "Show me my top spending categories"
   - "Compare my spending: last month vs this month"

2. **Trends**
   - "What's my spending trend over the last 30 days?"
   - "Which category am I spending more on lately?"

3. **Insights**
   - "What are my best opportunities to save money?"
   - "Should I upgrade my tier?"
   - "How can I maximize my partnership benefits?"

4. **Crypto Specific**
   - "Show me my USDC vs SOL payment breakdown"
   - "What are my average gas fees?"
   - "Show my crypto transaction history"

## How It Works

1. **User asks a question** in natural language
2. **Frontend** sends question to Next.js API route
3. **API route** forwards to Go backend
4. **Analytics Agent**:
   - Analyzes the question
   - Queries JSON data (or PostgreSQL)
   - Sends data to Claude AI
   - Claude generates insights + chart data
5. **Response flows back** to frontend
6. **Dashboard renders**:
   - Summary
   - Interactive charts
   - AI insights
   - Action items

## Benefits Over Traditional Backend

### Traditional Approach
- ❌ Need 19 hardcoded API endpoints
- ❌ Manual chart data formatting
- ❌ Static insights
- ❌ Complex query parameters

### Agent Approach
- ✅ 3 flexible endpoints
- ✅ Automatic chart generation
- ✅ AI-powered personalized insights
- ✅ Natural language queries

## Next Steps

### 1. Add PostgreSQL Support
Replace JSON file loading with PostgreSQL queries:

```go
// In analytics_agent.go
func (a *AnalyticsAgent) buildDataContext(userID string) string {
    // Query PostgreSQL instead of JSON
    db := a.db.Query("SELECT * FROM users WHERE user_id = ?", userID)
    // ... build context from database
}
```

### 2. Add Real-time Blockchain Data
Integrate with Alchemy/Helius for live wallet balances:

```go
func (a *AnalyticsAgent) syncWalletBalance(walletAddress string) {
    // Call Solana RPC
    balance := rpc.GetBalance(walletAddress)
    // Update database
}
```

### 3. Add Caching
Cache frequent queries with Redis:

```go
func (a *AnalyticsAgent) Query(query AnalyticsQuery) (*AnalyticsResponse, error) {
    // Check cache first
    cacheKey := fmt.Sprintf("analytics:%s:%s", query.UserID, query.Question)
    if cached := redis.Get(cacheKey); cached != nil {
        return cached, nil
    }

    // ... generate response

    // Cache for 5 minutes
    redis.Set(cacheKey, response, 5*time.Minute)
}
```

### 4. Add Background Jobs
Generate insights automatically:

```go
// Cron job: Daily at 8 AM
func GenerateDailyInsights() {
    users := db.GetAllUsers()
    for _, user := range users {
        insights := agent.GenerateInsights(user.ID)
        db.SaveInsights(insights)
        // Send email notification
    }
}
```

## Troubleshooting

### "ANTHROPIC_API_KEY not set"
Make sure you've exported the environment variable:
```bash
export ANTHROPIC_API_KEY="sk-ant-..."
```

### Frontend can't connect to backend
Check BACKEND_URL in `.env.local` and verify backend is running on port 8080

### Charts not rendering
Ensure `recharts` is installed:
```bash
npm install recharts
```

## Cost Estimate

**Claude API Costs** (Sonnet 4):
- Input: $3 per 1M tokens
- Output: $15 per 1M tokens

**Typical Query**:
- Input: ~500 tokens (data context)
- Output: ~300 tokens (response)
- Cost: ~$0.006 per query

**For 1000 queries/day**: ~$6/day = $180/month

**Optimization**: Add caching to reduce API calls by 70-80%

## Support

For issues or questions:
1. Check backend logs: `docker logs pagga-backend`
2. Check frontend logs: Browser console
3. Test agent directly: `curl -X POST localhost:8080/api/v1/analytics/ask`

---

**Built with ❤️ using Claude AI, Go, and Next.js**
