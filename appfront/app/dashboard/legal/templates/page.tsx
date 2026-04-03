'use client';

import { useEffect, useState } from 'react';
import { FileText, Search, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/hooks/useAuth';
import { LoginButton } from '@/components/auth/LoginButton';
import { templatesService } from '@/lib/api';
import type { Template, TemplateCategory } from '@/types/api';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

export default function TemplatesPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<TemplateCategory | 'ALL'>('ALL');

  // Load templates
  useEffect(() => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }

    async function loadTemplates() {
      try {
        setLoading(true);
        const data = await templatesService.getTemplates();
        setTemplates(data.templates || []);
      } catch (error) {
        console.error('Error loading templates:', error);
      } finally {
        setLoading(false);
      }
    }

    loadTemplates();
  }, [isAuthenticated]);

  // Filter templates
  const filteredTemplates = templates.filter((template) => {
    const matchesSearch =
      template.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      template.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      template.tags?.some((tag) => tag.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesCategory = categoryFilter === 'ALL' || template.category === categoryFilter;

    return matchesSearch && matchesCategory;
  });

  // Get template categories with counts
  const categories: { value: TemplateCategory | 'ALL'; label: string; count: number }[] = [
    { value: 'ALL' as const, label: 'All Templates', count: templates.length },
    {
      value: 'SAFE' as const,
      label: 'SAFE Agreements',
      count: templates.filter((t) => t.category === 'SAFE').length,
    },
    {
      value: 'NDA' as const,
      label: 'NDAs',
      count: templates.filter((t) => t.category === 'NDA').length,
    },
    {
      value: 'EMPLOYMENT' as const,
      label: 'Employment',
      count: templates.filter((t) => t.category === 'EMPLOYMENT').length,
    },
    {
      value: 'CONSULTING' as const,
      label: 'Consulting',
      count: templates.filter((t) => t.category === 'CONSULTING').length,
    },
    {
      value: 'ADVISOR' as const,
      label: 'Advisor',
      count: templates.filter((t) => t.category === 'ADVISOR').length,
    },
    {
      value: 'SERVICE_AGREEMENT' as const,
      label: 'Service Agreement',
      count: templates.filter((t) => t.category === 'SERVICE_AGREEMENT').length,
    },
  ].filter((cat) => cat.count > 0 || cat.value === 'ALL');

  // Get category badge color
  const getCategoryColor = (category: TemplateCategory | undefined) => {
    switch (category) {
      case 'SAFE':
        return 'bg-purple-500/20 text-purple-300 border-purple-500/30';
      case 'NDA':
        return 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30';
      case 'EMPLOYMENT':
        return 'bg-green-500/20 text-green-300 border-green-500/30';
      case 'CONSULTING':
        return 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30';
      case 'ADVISOR':
        return 'bg-pink-500/20 text-pink-300 border-pink-500/30';
      case 'SERVICE_AGREEMENT':
        return 'bg-blue-500/20 text-blue-300 border-blue-500/30';
      default:
        return 'bg-gray-500/20 text-gray-300 border-gray-500/30';
    }
  };

  // Show login prompt if not authenticated
  if (!isAuthenticated && !authLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center">
            <FileText className="w-16 h-16 mx-auto text-purple-400 mb-4" />
            <h2 className="text-2xl font-bold mb-2">Legal Templates</h2>
            <p className="text-gray-400 mb-6">
              Sign in to access our library of legal agreement templates.
            </p>
            <LoginButton variant="primary" className="w-full" />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" onClick={() => router.back()}>
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold text-[var(--text-primary)] mb-2">
              Legal Templates
            </h1>
            <p className="text-[var(--text-secondary)]">
              Choose from our library of professionally drafted legal agreements
            </p>
          </div>
        </div>
      </div>

      {/* Search and Filter */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                placeholder="Search templates by name, description, or tags..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as any)}
              className="px-4 py-2 rounded-lg bg-white/5 border border-white/10 text-white"
            >
              {categories.map((cat) => (
                <option key={cat.value} value={cat.value}>
                  {cat.label} ({cat.count})
                </option>
              ))}
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Templates Grid */}
      <div>
        {loading ? (
          <div className="text-center py-12">
            <div className="animate-spin w-8 h-8 border-4 border-purple-500 border-t-transparent rounded-full mx-auto mb-4" />
            <p className="text-gray-400">Loading templates...</p>
          </div>
        ) : filteredTemplates.length === 0 ? (
          <Card>
            <CardContent className="pt-6">
              <div className="text-center py-12">
                <FileText className="w-16 h-16 text-gray-600 mx-auto mb-4" />
                <h3 className="text-lg font-semibold mb-2">No templates found</h3>
                <p className="text-gray-400">
                  {searchQuery || categoryFilter !== 'ALL'
                    ? 'Try adjusting your search or filters'
                    : 'No templates available yet'}
                </p>
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredTemplates.map((template) => (
              <Card
                key={template.id}
                className="group hover:border-purple-500/50 transition-all cursor-pointer relative overflow-hidden"
              >
                <div className="absolute inset-0 bg-gradient-to-br from-purple-500/5 to-cyan-500/5 opacity-0 group-hover:opacity-100 transition-opacity" />
                <CardContent className="pt-6 relative">
                  <div className="flex items-start gap-4 mb-4">
                    <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-purple-500/20 to-cyan-500/20 flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform">
                      <FileText className="w-6 h-6 text-purple-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-white mb-2 group-hover:text-purple-300 transition-colors">
                        {template.name}
                      </h3>
                      <Badge className={getCategoryColor(template.category)}>
                        {template.category}
                      </Badge>
                    </div>
                  </div>

                  {template.description && (
                    <p className="text-sm text-gray-400 mb-4 line-clamp-3">
                      {template.description}
                    </p>
                  )}

                  {template.tags && template.tags.length > 0 && (
                    <div className="flex flex-wrap gap-2 mb-4">
                      {template.tags.slice(0, 3).map((tag, index) => (
                        <span
                          key={index}
                          className="text-xs px-2 py-1 rounded bg-white/5 text-gray-400"
                        >
                          {tag}
                        </span>
                      ))}
                      {template.tags.length > 3 && (
                        <span className="text-xs px-2 py-1 rounded bg-white/5 text-gray-400">
                          +{template.tags.length - 3} more
                        </span>
                      )}
                    </div>
                  )}

                  {template.fields && template.fields.length > 0 && (
                    <div className="text-xs text-gray-500 mb-4">
                      {template.fields.length} custom fields
                    </div>
                  )}

                  <div className="flex gap-2">
                    <Link
                      href={`/dashboard/legal/create?template=${template.externalId || template.external_id}`}
                      className="flex-1"
                    >
                      <Button variant="primary" className="w-full">
                        <img src="/logo-white.png" alt="Pagga" className="w-4 h-4 object-contain" />
                        Use Template
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
