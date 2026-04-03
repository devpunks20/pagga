'use client';

import { AlertCircle, Calendar } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { StatsCard } from '@/components/dashboard/StatsCard';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { formatCurrency } from '@/lib/utils';

const subscriptions = [
  {
    id: '1',
    service: 'AWS',
    icon: '☁️',
    cost: 2847,
    renewalDate: new Date('2024-12-05'),
    daysUntil: 1,
    status: 'active',
  },
  {
    id: '2',
    service: 'GitHub Enterprise',
    icon: '💻',
    cost: 450,
    renewalDate: new Date('2024-12-08'),
    daysUntil: 4,
    status: 'active',
  },
  {
    id: '3',
    service: 'SendGrid',
    icon: '📧',
    cost: 890,
    renewalDate: new Date('2024-12-12'),
    daysUntil: 8,
    status: 'active',
  },
  {
    id: '4',
    service: 'Figma',
    icon: '🎨',
    cost: 540,
    renewalDate: new Date('2024-12-15'),
    daysUntil: 11,
    status: 'active',
    unused: true,
  },
];

const monthlyTotal = subscriptions.reduce((sum, s) => sum + s.cost, 0);
const annualTotal = monthlyTotal * 12;

export default function SubscriptionsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-[var(--text-primary)] mb-2">Subscriptions</h1>
        <p className="text-[var(--text-secondary)]">Track and optimize your SaaS spending</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatsCard label="Monthly" value={formatCurrency(monthlyTotal)} subValue="Recurring cost" />
        <StatsCard label="Annual" value={formatCurrency(annualTotal)} subValue="Yearly total" />
        <StatsCard
          label="Active"
          value={subscriptions.length.toString()}
          subValue="Subscriptions"
        />
        <StatsCard
          label="Potential Savings"
          value={formatCurrency(2340)}
          subValue="Per year"
          change={-12.5}
          trend="down"
        />
      </div>

      {/* AI Insights */}
      <Card className="border-accent-purple/30 bg-gradient-to-r from-accent-purple/5 to-accent-cyan/5">
        <CardHeader>
          <div className="flex items-center gap-2">
            <img src="/logo-white.png" alt="Pagga" className="w-5 h-5 object-contain" />
            <CardTitle>AI Insights from Subscription Manager</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="p-4 rounded-lg bg-accent-yellow/10 border border-accent-yellow/30">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-accent-yellow flex-shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-[var(--text-primary)] mb-1">
                  Potential Savings: {formatCurrency(2340)}/year
                </div>
                <div className="text-sm text-[var(--text-secondary)] space-y-2">
                  <p>
                    • Figma has been unused for 45 days. Consider canceling or downgrading.
                    <br />
                    <span className="text-accent-yellow">Potential savings: $540/year</span>
                  </p>
                  <p>
                    • GitHub Enterprise may have unused seats. You have 12 licenses but only 8 active users.
                    <br />
                    <span className="text-accent-yellow">Potential savings: $1,800/year</span>
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="p-4 rounded-lg bg-accent-cyan/10 border border-accent-cyan/30">
            <div className="flex items-start gap-3">
              <Calendar className="w-5 h-5 text-accent-cyan flex-shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-[var(--text-primary)] mb-1">
                  Upcoming Renewals (Next 7 days)
                </div>
                <div className="text-sm text-[var(--text-secondary)] space-y-1">
                  <p>• AWS Services - {formatCurrency(2847)} (Dec 5)</p>
                  <p>• GitHub Enterprise - {formatCurrency(450)} (Dec 8)</p>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Subscriptions grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {subscriptions.map((sub) => (
          <Card key={sub.id}>
            <CardContent className="pt-6">
              <div className="space-y-4">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <span className="text-4xl">{sub.icon}</span>
                    <div>
                      <div className="font-semibold text-[var(--text-primary)]">
                        {sub.service}
                      </div>
                      <div className="text-2xl font-bold text-[var(--text-primary)] mt-1">
                        {formatCurrency(sub.cost)}
                        <span className="text-sm text-[var(--text-tertiary)] font-normal">
                          /mo
                        </span>
                      </div>
                    </div>
                  </div>
                  {sub.unused && (
                    <Badge variant="warning" dot={false}>
                      Unused
                    </Badge>
                  )}
                </div>

                <div>
                  <div className="flex justify-between text-sm mb-2">
                    <span className="text-[var(--text-secondary)]">Renews in</span>
                    <span className="font-semibold text-[var(--text-primary)]">
                      {sub.daysUntil} days
                    </span>
                  </div>
                  <Progress value={30 - sub.daysUntil} max={30} />
                  <div className="text-xs text-[var(--text-tertiary)] mt-1">
                    {sub.renewalDate.toLocaleDateString()}
                  </div>
                </div>

                <Button variant="secondary" className="w-full" size="sm">
                  Manage
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
