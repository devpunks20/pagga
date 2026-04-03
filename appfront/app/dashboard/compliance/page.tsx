'use client';

import { ShieldCheck, Bot, CheckCircle } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';

const agents = [
  {
    id: '1',
    name: 'Card-Opener Agent',
    score: 100,
    riskLevel: 'low' as const,
    lastAction: 'Created virtual card',
    lastActionTime: '2h ago',
    totalTransactions: 47,
    compliantTransactions: 47,
  },
  {
    id: '2',
    name: 'Invoice Agent',
    score: 98,
    riskLevel: 'low' as const,
    lastAction: 'Sent invoice #0123',
    lastActionTime: '1d ago',
    totalTransactions: 156,
    compliantTransactions: 154,
  },
  {
    id: '3',
    name: 'Spend Guard',
    score: 100,
    riskLevel: 'low' as const,
    lastAction: 'Blocked suspicious transaction',
    lastActionTime: '3h ago',
    totalTransactions: 234,
    compliantTransactions: 234,
  },
  {
    id: '4',
    name: 'FX Router',
    score: 99,
    riskLevel: 'low' as const,
    lastAction: 'Routed payment via optimal path',
    lastActionTime: '5h ago',
    totalTransactions: 89,
    compliantTransactions: 89,
  },
];

const averageScore = agents.reduce((sum, a) => sum + a.score, 0) / agents.length;

export default function CompliancePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-[var(--text-primary)] mb-2">
          Compliance Dashboard
        </h1>
        <p className="text-[var(--text-secondary)]">Know-Your-Agent (KYA) Monitoring</p>
      </div>

      {/* Compliance Score */}
      <Card className="border-accent-green/30 bg-gradient-to-r from-accent-green/5 to-emerald-500/5">
        <CardContent className="pt-8 pb-8">
          <div className="text-center space-y-4">
            <ShieldCheck className="w-16 h-16 mx-auto text-accent-green" />
            <div>
              <div className="text-sm text-[var(--text-secondary)] uppercase tracking-wide mb-2">
                Compliance Score
              </div>
              <div className="text-6xl font-bold text-gradient mb-2">
                {averageScore.toFixed(1)}%
              </div>
              <Badge variant="success" dot={false} className="text-sm px-4 py-2">
                Excellent Standing
              </Badge>
            </div>
            <div className="max-w-md mx-auto">
              <Progress value={averageScore} max={100} />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Compliance Checks */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardContent className="pt-6 text-center">
            <CheckCircle className="w-12 h-12 mx-auto text-accent-green mb-3" />
            <div className="text-2xl font-bold text-[var(--text-primary)] mb-1">100%</div>
            <div className="text-sm text-[var(--text-secondary)]">Identity Verification</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6 text-center">
            <CheckCircle className="w-12 h-12 mx-auto text-accent-green mb-3" />
            <div className="text-2xl font-bold text-[var(--text-primary)] mb-1">100%</div>
            <div className="text-sm text-[var(--text-secondary)]">Policy Compliance</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6 text-center">
            <CheckCircle className="w-12 h-12 mx-auto text-accent-green mb-3" />
            <div className="text-2xl font-bold text-[var(--text-primary)] mb-1">Low Risk</div>
            <div className="text-sm text-[var(--text-secondary)]">Risk Assessment</div>
          </CardContent>
        </Card>
      </div>

      {/* Agent Scores */}
      <div>
        <h2 className="text-2xl font-bold text-[var(--text-primary)] mb-4">AI Agent Scores</h2>
        <div className="space-y-4">
          {agents.map((agent) => (
            <Card key={agent.id}>
              <CardContent className="pt-6">
                <div className="flex items-start gap-4">
                  <div className="agent-avatar">
                    <Bot className="w-6 h-6 text-black" />
                  </div>
                  <div className="flex-1 space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="font-semibold text-lg text-[var(--text-primary)]">
                          {agent.name}
                        </div>
                        <div className="text-sm text-[var(--text-secondary)]">
                          Risk Level:{' '}
                          <span className="capitalize text-accent-green">{agent.riskLevel}</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-2xl font-bold text-accent-green">
                          {agent.score}/100
                        </div>
                        <Badge variant="success" dot={false} className="mt-1">
                          Compliant
                        </Badge>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <div className="text-[var(--text-tertiary)]">Last Action</div>
                        <div className="text-[var(--text-primary)] font-medium">
                          {agent.lastAction}
                        </div>
                        <div className="text-[var(--text-tertiary)] text-xs">
                          {agent.lastActionTime}
                        </div>
                      </div>
                      <div>
                        <div className="text-[var(--text-tertiary)]">Transactions</div>
                        <div className="text-[var(--text-primary)] font-medium">
                          {agent.totalTransactions} total
                        </div>
                        <div className="text-accent-green text-xs">
                          {agent.compliantTransactions} compliant
                        </div>
                      </div>
                    </div>

                    <Progress value={agent.score} max={100} />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Regulatory Compliance */}
      <Card>
        <CardHeader>
          <CardTitle>Regulatory Compliance</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex items-center justify-between p-4 rounded-lg bg-white/5">
              <span className="text-[var(--text-primary)]">EU MiCA Compliance</span>
              <Badge variant="success">Active</Badge>
            </div>
            <div className="flex items-center justify-between p-4 rounded-lg bg-white/5">
              <span className="text-[var(--text-primary)]">AML/KYC Requirements</span>
              <Badge variant="success">Passed</Badge>
            </div>
            <div className="flex items-center justify-between p-4 rounded-lg bg-white/5">
              <span className="text-[var(--text-primary)]">SOC 2 Type II</span>
              <Badge variant="success">Certified</Badge>
            </div>
            <div className="flex items-center justify-between p-4 rounded-lg bg-white/5">
              <span className="text-[var(--text-primary)]">GDPR Compliance</span>
              <Badge variant="success">Compliant</Badge>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
