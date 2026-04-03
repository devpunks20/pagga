'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Loader2, TrendingUp, TrendingDown, AlertCircle, CheckCircle } from 'lucide-react';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';

interface AnalyticsResponse {
  summary: string;
  insights: string[];
  chartData?: {
    labels: string[];
    datasets: Array<{
      label: string;
      data: number[];
    }>;
  };
  chartType?: 'bar' | 'line' | 'pie' | 'doughnut';
  aiInsight: string;
  actionItems?: ActionItem[];
  rawData?: any;
}

interface ActionItem {
  title: string;
  description: string;
  actionUrl?: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH';
}

const COLORS = ['#8b5cf6', '#3b82f6', '#10b981', '#f59e0b', '#ef4444'];

export default function AnalyticsDashboard({ userId }: { userId?: string }) {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<AnalyticsResponse | null>(null);
  const [dashboardData, setDashboardData] = useState<AnalyticsResponse | null>(null);

  // Load dashboard data on mount
  useEffect(() => {
    if (userId) {
      loadDashboard();
    }
  }, [userId]);

  const loadDashboard = async () => {
    if (!userId) return;

    try {
      const res = await fetch(`/api/analytics/dashboard/${userId}`);
      const data = await res.json();
      setDashboardData(data);
    } catch (error) {
      console.error('Failed to load dashboard:', error);
    }
  };

  const askAgent = async () => {
    if (!question.trim()) return;

    setLoading(true);
    try {
      const res = await fetch('/api/analytics/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question,
          userId: userId || undefined,
        }),
      });

      if (!res.ok) {
        throw new Error('Failed to get response');
      }

      const data = await res.json();
      setResponse(data);
    } catch (error) {
      console.error('Error asking agent:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      askAgent();
    }
  };

  const renderChart = (data: AnalyticsResponse) => {
    if (!data.chartData || !data.chartData.labels) return null;
    const chartDataSource = data.chartData;

    const chartData = chartDataSource.labels.map((label, index) => ({
      name: label,
      ...chartDataSource.datasets.reduce((acc, dataset) => ({
        ...acc,
        [dataset.label]: dataset.data[index],
      }), {}),
    }));

    switch (data.chartType) {
      case 'line':
        return (
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" />
              <YAxis />
              <Tooltip />
              <Legend />
              {data.chartData.datasets.map((dataset, index) => (
                <Line
                  key={dataset.label}
                  type="monotone"
                  dataKey={dataset.label}
                  stroke={COLORS[index % COLORS.length]}
                  strokeWidth={2}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        );

      case 'pie':
        const pieData = chartDataSource.labels.map((label, index) => ({
          name: label,
          value: chartDataSource.datasets[0].data[index],
        }));
        return (
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={pieData}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={({ name, percent }) => `${name}: ${((percent ?? 0) * 100).toFixed(0)}%`}
                outerRadius={100}
                fill="#8884d8"
                dataKey="value"
              >
                {pieData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        );

      case 'bar':
      default:
        return (
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" />
              <YAxis />
              <Tooltip />
              <Legend />
              {data.chartData.datasets.map((dataset, index) => (
                <Bar
                  key={dataset.label}
                  dataKey={dataset.label}
                  fill={COLORS[index % COLORS.length]}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        );
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'HIGH':
        return 'bg-red-500';
      case 'MEDIUM':
        return 'bg-yellow-500';
      case 'LOW':
        return 'bg-green-500';
      default:
        return 'bg-gray-500';
    }
  };

  const exampleQuestions = [
    "What's my total spending this month?",
    "Show me my top spending categories",
    "Compare my spending: last month vs this month",
    "What are my best opportunities to save money?",
    "Show me my crypto transaction history",
  ];

  return (
    <div className="space-y-6 p-6">
      {/* AI Search Bar */}
      <Card className="border-2 border-purple-500/20 bg-gradient-to-br from-purple-50 to-blue-50 dark:from-purple-950/20 dark:to-blue-950/20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <img src="/logo-white.png" alt="Pagga" className="w-5 h-5 object-contain" />
            Ask Your Financial AI Assistant
          </CardTitle>
          <CardDescription>
            Ask anything about your spending, trends, or financial insights
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Input
              placeholder="e.g., What's my spending trend in the last 30 days?"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyPress={handleKeyPress}
              className="flex-1"
            />
            <Button onClick={askAgent} disabled={loading || !question.trim()}>
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                'Ask'
              )}
            </Button>
          </div>

          {/* Example Questions */}
          <div className="flex flex-wrap gap-2">
            {exampleQuestions.map((q) => (
              <Button
                key={q}
                variant="outline"
                size="sm"
                onClick={() => setQuestion(q)}
                className="text-xs"
              >
                {q}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Agent Response */}
      {response && (
        <Card>
          <CardHeader>
            <CardTitle>Analysis Results</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Summary */}
            <div className="p-4 bg-blue-50 dark:bg-blue-950/20 rounded-lg border border-blue-200 dark:border-blue-800">
              <p className="text-lg font-medium">{response.summary}</p>
            </div>

            {/* Key Insights */}
            {response.insights && response.insights.length > 0 && (
              <div className="space-y-2">
                <h3 className="font-semibold flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-green-500" />
                  Key Insights
                </h3>
                <ul className="space-y-2">
                  {response.insights.map((insight, index) => (
                    <li
                      key={index}
                      className="flex items-start gap-2 p-3 bg-gray-50 dark:bg-gray-900 rounded-lg"
                    >
                      <TrendingUp className="w-4 h-4 text-purple-500 mt-1 flex-shrink-0" />
                      <span>{insight}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Chart */}
            {response.chartData && (
              <div className="space-y-2">
                <h3 className="font-semibold">Visualization</h3>
                <div className="bg-white dark:bg-gray-900 p-4 rounded-lg border">
                  {renderChart(response)}
                </div>
              </div>
            )}

            {/* AI Insight */}
            {response.aiInsight && (
              <div className="p-4 bg-gradient-to-br from-purple-50 to-pink-50 dark:from-purple-950/20 dark:to-pink-950/20 rounded-lg border border-purple-200 dark:border-purple-800">
                <div className="flex items-start gap-3">
                  <img src="/logo-white.png" alt="Pagga" className="w-5 h-5 object-contain mt-1 flex-shrink-0" />
                  <div>
                    <h3 className="font-semibold mb-2">AI Recommendation</h3>
                    <p className="text-sm">{response.aiInsight}</p>
                  </div>
                </div>
              </div>
            )}

            {/* Action Items */}
            {response.actionItems && response.actionItems.length > 0 && (
              <div className="space-y-2">
                <h3 className="font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-orange-500" />
                  Recommended Actions
                </h3>
                <div className="space-y-3">
                  {response.actionItems.map((action, index) => (
                    <div
                      key={index}
                      className="p-4 bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-800"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <h4 className="font-medium">{action.title}</h4>
                            <Badge className={getPriorityColor(action.priority)}>
                              {action.priority}
                            </Badge>
                          </div>
                          <p className="text-sm text-gray-600 dark:text-gray-400">
                            {action.description}
                          </p>
                        </div>
                        {action.actionUrl && (
                          <Button size="sm" variant="outline" asChild>
                            <a href={action.actionUrl}>Take Action</a>
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Pre-loaded Dashboard (if userId provided) */}
      {dashboardData && (
        <Card>
          <CardHeader>
            <CardTitle>Your Financial Dashboard</CardTitle>
            <CardDescription>Overview of your financial health</CardDescription>
          </CardHeader>
          <CardContent>
            {renderChart(dashboardData)}
            {dashboardData.aiInsight && (
              <div className="mt-4 p-4 bg-blue-50 dark:bg-blue-950/20 rounded-lg">
                <p>{dashboardData.aiInsight}</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
