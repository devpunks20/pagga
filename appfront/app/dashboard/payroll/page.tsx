'use client';

import { Plus, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { StatsCard } from '@/components/dashboard/StatsCard';
import { Badge } from '@/components/ui/badge';
import { formatCurrency } from '@/lib/utils';

const team = [
  {
    id: '1',
    name: 'Eugene Kosmynin',
    role: 'CEO',
    salary: 15000,
    type: 'ach' as const,
    status: 'active',
  },
  {
    id: '2',
    name: 'Riccardo M.',
    role: 'CTO',
    salary: 14000,
    type: 'ach' as const,
    status: 'active',
  },
  {
    id: '3',
    name: 'Sarah Chen',
    role: 'Designer',
    salary: 10000,
    type: 'crypto' as const,
    status: 'active',
  },
  {
    id: '4',
    name: 'Alex Rivera',
    role: 'Engineer',
    salary: 12000,
    type: 'crypto' as const,
    status: 'active',
  },
];

const totalPeriod = team.reduce((sum, m) => sum + m.salary, 0);

export default function PayrollPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-[var(--text-primary)] mb-2">Payroll</h1>
          <p className="text-[var(--text-secondary)]">Manage employee and contractor payments</p>
        </div>
        <Button variant="primary">
          <Plus className="w-4 h-4" />
          Run Payroll
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatsCard
          label="This Period"
          value={formatCurrency(totalPeriod)}
          subValue="Monthly payroll"
        />
        <StatsCard label="Total Team" value={team.length.toString()} subValue="Active members" />
        <StatsCard label="Next Payroll" value="Dec 15" subValue="In 11 days" />
        <StatsCard label="YTD Total" value={formatCurrency(1458200)} subValue="2024 total" />
      </div>

      <Card className="overflow-hidden">
        <div className="p-4 border-b border-[var(--border-subtle)]">
          <div className="flex gap-2">
            <Button variant="ghost" size="sm">
              Team
            </Button>
            <Button variant="ghost" size="sm">
              Contractors
            </Button>
            <Button variant="ghost" size="sm">
              History
            </Button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-[var(--border-subtle)]">
                <th className="text-left p-4 text-sm font-semibold text-[var(--text-secondary)]">
                  Name
                </th>
                <th className="text-left p-4 text-sm font-semibold text-[var(--text-secondary)]">
                  Role
                </th>
                <th className="text-right p-4 text-sm font-semibold text-[var(--text-secondary)]">
                  Salary
                </th>
                <th className="text-left p-4 text-sm font-semibold text-[var(--text-secondary)]">
                  Type
                </th>
                <th className="text-left p-4 text-sm font-semibold text-[var(--text-secondary)]">
                  Status
                </th>
              </tr>
            </thead>
            <tbody>
              {team.map((member) => (
                <tr
                  key={member.id}
                  className="border-b border-[var(--border-subtle)] hover:bg-white/5 transition-colors"
                >
                  <td className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-accent-purple to-accent-cyan flex items-center justify-center text-black font-semibold text-sm">
                        {member.name.charAt(0)}
                      </div>
                      <span className="font-medium text-[var(--text-primary)]">
                        {member.name}
                      </span>
                    </div>
                  </td>
                  <td className="p-4">
                    <span className="text-sm text-[var(--text-secondary)]">{member.role}</span>
                  </td>
                  <td className="p-4 text-right">
                    <span className="font-semibold text-[var(--text-primary)]">
                      {formatCurrency(member.salary)}
                    </span>
                  </td>
                  <td className="p-4">
                    <Badge variant={member.type === 'crypto' ? 'info' : 'default'} dot={false}>
                      {member.type === 'ach' ? '💳 ACH' : '⛓️ Crypto'}
                    </Badge>
                  </td>
                  <td className="p-4">
                    <Badge variant="success">{member.status}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
