'use client';

import { useState, useEffect } from 'react';
import { Building, MapPin, Edit, Plus, X, Save } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { companiesService } from '@/lib/api';
import { useToast } from '@/components/ui/toast';
import type { Company } from '@/types/api';

// Define Field and SelectField OUTSIDE the component to prevent re-creation on every render
function Field({
  label,
  id,
  type = 'text',
  placeholder = '',
  value,
  onChange
}: {
  label: string;
  id: string;
  type?: string;
  placeholder?: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-[var(--text-secondary)] mb-1">{label}</label>
      <input
        id={id}
        type={type}
        value={value || ''}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete="off"
        className="w-full px-3 py-2 bg-[#0A1628] border border-[#1E3A5F] rounded-lg text-white placeholder:text-gray-500 focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 text-sm transition-colors"
      />
    </div>
  );
}

function SelectField({
  label,
  id,
  options,
  value,
  onChange
}: {
  label: string;
  id: string;
  options: string[];
  value: string;
  onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-[var(--text-secondary)] mb-1">{label}</label>
      <select
        id={id}
        value={value || ''}
        onChange={onChange}
        className="w-full px-3 py-2 bg-[#0A1628] border border-[#1E3A5F] rounded-lg text-white focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 text-sm transition-colors cursor-pointer"
      >
        <option value="">Select...</option>
        {options.map(o => <option key={o} value={o}>{o}</option>)}
      </select>
    </div>
  );
}

export default function CompanyPage() {
  const { showToast } = useToast();
  const [showProfileBuilder, setShowProfileBuilder] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [primaryCompany, setPrimaryCompany] = useState<Company | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load companies from backend on mount
  useEffect(() => {
    loadCompanies();
  }, []);

  const loadCompanies = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await companiesService.getCompanies();
      setCompanies(data);

      // Set the first company as primary for now
      if (data.length > 0) {
        setPrimaryCompany(data[0]);
      }
    } catch (err: any) {
      console.error('Error loading companies:', err);
      setError(err.message || 'Failed to load companies');
    } finally {
      setIsLoading(false);
    }
  };

  // Calculate profile completion percentage
  const calculateCompletion = (company: Company | null): number => {
    if (!company) return 0;

    const fields = [
      company.name,
      company.legal_name,
      company.industry,
      company.company_type,
      company.country,
      company.state,
      company.city,
      company.address,
      company.founded_year,
      company.description,
      company.tax_id,
      company.website,
    ];

    const filledFields = fields.filter(field => field !== undefined && field !== null && field !== '').length;
    return Math.round((filledFields / fields.length) * 100);
  };

  const [editForm, setEditForm] = useState({
    name: '', legal_name: '', dba: '', industry: '', company_type: '',
    description: '', website: '', address: '', city: '', state: '',
    country: '', postal_code: '', tax_id: '', registration_number: '',
    founded_year: '', employee_count: '', annual_revenue: '',
  });

  const openEditForm = () => {
    setEditForm({
      name: primaryCompany?.name || '',
      legal_name: primaryCompany?.legal_name || '',
      dba: (primaryCompany as any)?.dba || '',
      industry: primaryCompany?.industry || '',
      company_type: primaryCompany?.company_type || '',
      description: primaryCompany?.description || '',
      website: primaryCompany?.website || '',
      address: primaryCompany?.address || '',
      city: (primaryCompany as any)?.city || '',
      state: (primaryCompany as any)?.state || '',
      country: (primaryCompany as any)?.country || '',
      postal_code: (primaryCompany as any)?.postal_code || '',
      tax_id: primaryCompany?.tax_id || '',
      registration_number: (primaryCompany as any)?.registration_number || '',
      founded_year: primaryCompany?.founded_year?.toString() || '',
      employee_count: primaryCompany?.employee_count?.toString() || '',
      annual_revenue: primaryCompany?.annual_revenue?.toString() || '',
    });
    setShowProfileBuilder(true);
  };

  const handleProfileUpdate = async () => {
    setIsSaving(true);
    try {
      const companyData: any = {
        name: editForm.name || editForm.legal_name,
        legal_name: editForm.legal_name || undefined,
        dba: editForm.dba || undefined,
        industry: editForm.industry || undefined,
        company_type: editForm.company_type || undefined,
        description: editForm.description || undefined,
        website: editForm.website || undefined,
        address: editForm.address || undefined,
        city: editForm.city || undefined,
        state: editForm.state || undefined,
        country: editForm.country || undefined,
        postal_code: editForm.postal_code || undefined,
        tax_id: editForm.tax_id || undefined,
        registration_number: editForm.registration_number || undefined,
        founded_year: editForm.founded_year ? parseInt(editForm.founded_year) : undefined,
        employee_count: editForm.employee_count || undefined,
        annual_revenue: editForm.annual_revenue || undefined,
      };

      if (primaryCompany) {
        const id = primaryCompany.external_id ?? (primaryCompany as any).externalId;
        const updated = await companiesService.updateCompany(id, companyData);
        setPrimaryCompany(updated);
        setCompanies(companies.map(c => (c.external_id ?? (c as any).externalId) === (updated.external_id ?? (updated as any).externalId) ? updated : c));
      } else {
        const created = await companiesService.createCompany(companyData);
        setPrimaryCompany(created);
        setCompanies([created, ...companies]);
      }

      setShowProfileBuilder(false);
      showToast('Profile updated successfully!', 'success');
    } catch (error: any) {
      console.error('Error updating profile:', error);
      showToast(`Error updating profile: ${error.message || 'Please try again'}`, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center space-y-4">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-accent-purple"></div>
          <p className="text-[var(--text-secondary)]">Loading company profile...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Card className="max-w-lg">
          <CardContent className="pt-6 text-center">
            <div className="text-red-500 text-4xl mb-4">⚠️</div>
            <h2 className="text-xl font-semibold mb-2">Error Loading Companies</h2>
            <p className="text-[var(--text-secondary)] mb-4">{error}</p>
            <Button onClick={loadCompanies}>Retry</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (showProfileBuilder) {
    return (
      <div className="space-y-6 animate-in fade-in duration-500">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-[var(--text-primary)] mb-2">
              {primaryCompany ? 'Edit' : 'Create'} Company Profile
            </h1>
            <p className="text-[var(--text-secondary)]">Update your organization details</p>
          </div>
          <div className="flex gap-3">
            <Button variant="secondary" onClick={() => setShowProfileBuilder(false)}>
              <X className="w-4 h-4 mr-2" /> Cancel
            </Button>
            <Button onClick={handleProfileUpdate} disabled={isSaving}>
              <Save className="w-4 h-4 mr-2" />
              {isSaving ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </div>

        <Card>
          <CardHeader><CardTitle>Basic Information</CardTitle></CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="Legal Name *" id="legal_name" placeholder="Acme Inc." value={editForm.legal_name} onChange={(e) => setEditForm(prev => ({ ...prev, legal_name: e.target.value }))} />
              <Field label="DBA / Trading As" id="dba" placeholder="Acme" value={editForm.dba} onChange={(e) => setEditForm(prev => ({ ...prev, dba: e.target.value }))} />
              <SelectField label="Business Type" id="company_type" options={['LLC', 'Corporation', 'S-Corp', 'C-Corp', 'Partnership', 'Sole Proprietorship', 'DAO', 'Foundation']} value={editForm.company_type} onChange={(e) => setEditForm(prev => ({ ...prev, company_type: e.target.value }))} />
              <SelectField label="Industry" id="industry" options={['Technology', 'Finance', 'FinTech', 'Healthcare', 'Retail', 'Manufacturing', 'Real Estate', 'Blockchain', 'Other']} value={editForm.industry} onChange={(e) => setEditForm(prev => ({ ...prev, industry: e.target.value }))} />
              <Field label="Tax ID / EIN" id="tax_id" placeholder="XX-XXXXXXX" value={editForm.tax_id} onChange={(e) => setEditForm(prev => ({ ...prev, tax_id: e.target.value }))} />
              <Field label="Registration Number" id="registration_number" placeholder="Optional" value={editForm.registration_number} onChange={(e) => setEditForm(prev => ({ ...prev, registration_number: e.target.value }))} />
              <Field label="Founded Year" id="founded_year" type="number" placeholder="2021" value={editForm.founded_year} onChange={(e) => setEditForm(prev => ({ ...prev, founded_year: e.target.value }))} />
              <Field label="Website" id="website" placeholder="https://example.com" value={editForm.website} onChange={(e) => setEditForm(prev => ({ ...prev, website: e.target.value }))} />
            </div>
            <div className="mt-4">
              <label htmlFor="description" className="block text-sm font-medium text-[var(--text-secondary)] mb-1">Description</label>
              <textarea
                id="description"
                value={editForm.description || ''}
                onChange={(e) => setEditForm(prev => ({ ...prev, description: e.target.value }))}
                placeholder="Brief description of your company..."
                rows={3}
                autoComplete="off"
                className="w-full px-3 py-2 bg-[#0A1628] border border-[#1E3A5F] rounded-lg text-white placeholder:text-gray-500 focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 text-sm resize-none transition-colors"
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Location</CardTitle></CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="Street Address" id="address" placeholder="123 Main St" value={editForm.address} onChange={(e) => setEditForm(prev => ({ ...prev, address: e.target.value }))} />
              <Field label="City" id="city" placeholder="San Francisco" value={editForm.city} onChange={(e) => setEditForm(prev => ({ ...prev, city: e.target.value }))} />
              <Field label="State / Province" id="state" placeholder="CA" value={editForm.state} onChange={(e) => setEditForm(prev => ({ ...prev, state: e.target.value }))} />
              <Field label="Postal Code" id="postal_code" placeholder="94105" value={editForm.postal_code} onChange={(e) => setEditForm(prev => ({ ...prev, postal_code: e.target.value }))} />
              <Field label="Country" id="country" placeholder="US" value={editForm.country} onChange={(e) => setEditForm(prev => ({ ...prev, country: e.target.value }))} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Size & Financials</CardTitle></CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <SelectField label="Employee Count" id="employee_count" options={['1-10', '11-50', '51-200', '201-500', '500+']} value={editForm.employee_count} onChange={(e) => setEditForm(prev => ({ ...prev, employee_count: e.target.value }))} />
              <SelectField label="Annual Revenue" id="annual_revenue" options={['< $100K', '$100K - $1M', '$1M - $10M', '$10M - $50M', '$50M+']} value={editForm.annual_revenue} onChange={(e) => setEditForm(prev => ({ ...prev, annual_revenue: e.target.value }))} />
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end gap-3 pb-6">
          <Button variant="secondary" onClick={() => setShowProfileBuilder(false)}>
            <X className="w-4 h-4 mr-2" /> Cancel
          </Button>
          <Button onClick={handleProfileUpdate} disabled={isSaving}>
            <Save className="w-4 h-4 mr-2" />
            {isSaving ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-[var(--text-primary)] mb-2">Company Details</h1>
          <p className="text-[var(--text-secondary)]">Organization profile and structure</p>
        </div>
        <div className="flex gap-3">
          <Button onClick={openEditForm} className="transition-all hover:scale-105">
            <Edit className="w-5 h-5 mr-2" />
            Edit Profile
          </Button>
        </div>
      </div>

      {/* Profile Completion Banner */}
      {!primaryCompany || calculateCompletion(primaryCompany) < 100 ? (
        <Card className="bg-gradient-to-r from-accent-purple/10 to-accent-cyan/10 border-accent-purple/30 transition-all hover:shadow-lg hover:border-accent-purple/50 animate-in fade-in duration-300">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div className="flex-1">
                <h3 className="text-lg font-semibold mb-1">
                  {primaryCompany ? 'Complete Your Company Profile' : 'Create Your Company Profile'}
                </h3>
                <p className="text-sm text-[var(--text-secondary)]">
                  {primaryCompany
                    ? 'Unlock AI agents, automated compliance, and financial analytics by completing your profile'
                    : 'Get started by creating your company profile to access all features'}
                </p>
                {primaryCompany && (
                  <div className="mt-3 flex items-center gap-2">
                    <div className="flex-1 max-w-xs h-2 bg-white/10 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-accent-purple to-accent-cyan transition-all duration-500"
                        style={{ width: `${calculateCompletion(primaryCompany)}%` }}
                      />
                    </div>
                    <span className="text-sm font-medium text-accent-cyan">
                      {calculateCompletion(primaryCompany)}% Complete
                    </span>
                  </div>
                )}
              </div>
              <Button
                onClick={openEditForm}
                className="ml-6 transition-all hover:scale-105"
              >
                {primaryCompany ? 'Complete Now' : 'Create Company'}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Company Profile */}
      {primaryCompany ? (
        <Card className="transition-all hover:shadow-lg hover:border-accent-purple/30 animate-in fade-in duration-400">
          <CardContent className="pt-6">
            <div className="flex items-start gap-6">
              <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-accent-purple to-accent-cyan flex items-center justify-center text-4xl font-extrabold text-black shadow-lg transition-transform hover:scale-110 hover:rotate-6">
                {(primaryCompany.legal_name || primaryCompany.name)?.charAt(0).toUpperCase() || 'C'}
              </div>
              <div className="flex-1 space-y-4">
                <div>
                  <h2 className="text-2xl font-bold text-[var(--text-primary)] mb-1">
                    {primaryCompany.legal_name || primaryCompany.name}
                    {primaryCompany.dba && (
                      <span className="text-lg text-[var(--text-secondary)] font-normal ml-2">
                        (d/b/a {primaryCompany.dba})
                      </span>
                    )}
                  </h2>
                  <p className="text-[var(--text-secondary)]">
                    {primaryCompany.description || 'No description provided'}
                  </p>
                  {primaryCompany.website && (
                    <a
                      href={primaryCompany.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-accent-cyan hover:underline inline-flex items-center gap-1 mt-1"
                    >
                      {primaryCompany.website}
                    </a>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <div className="text-sm text-[var(--text-tertiary)] mb-1">Legal Name</div>
                    <div className="text-[var(--text-primary)]">{primaryCompany.legal_name || 'Not set'}</div>
                  </div>
                  <div>
                    <div className="text-sm text-[var(--text-tertiary)] mb-1">Type</div>
                    <div className="text-[var(--text-primary)]">{primaryCompany.company_type || 'Not set'}</div>
                  </div>
                  <div>
                    <div className="text-sm text-[var(--text-tertiary)] mb-1">Location</div>
                    <div className="text-[var(--text-primary)]">
                      {[primaryCompany.city, primaryCompany.state, primaryCompany.country].filter(Boolean).join(', ') || 'Not set'}
                    </div>
                  </div>
                  <div>
                    <div className="text-sm text-[var(--text-tertiary)] mb-1">Tax ID</div>
                    <div className="font-mono text-[var(--text-primary)]">{primaryCompany.tax_id || 'Not set'}</div>
                  </div>
                  <div>
                    <div className="text-sm text-[var(--text-tertiary)] mb-1">Founded</div>
                    <div className="text-[var(--text-primary)]">
                      {primaryCompany.founded_year || 'Not set'}
                    </div>
                  </div>
                  <div>
                    <div className="text-sm text-[var(--text-tertiary)] mb-1">Industry</div>
                    <div className="text-[var(--text-primary)]">{primaryCompany.industry || 'Not set'}</div>
                  </div>
                  {primaryCompany.employee_count && (
                    <div>
                      <div className="text-sm text-[var(--text-tertiary)] mb-1">Employee Count</div>
                      <div className="text-[var(--text-primary)]">{primaryCompany.employee_count}</div>
                    </div>
                  )}
                  {primaryCompany.annual_revenue && (
                    <div>
                      <div className="text-sm text-[var(--text-tertiary)] mb-1">Annual Revenue</div>
                      <div className="text-[var(--text-primary)]">{primaryCompany.annual_revenue}</div>
                    </div>
                  )}
                </div>

                {primaryCompany.address && (
                  <div className="pt-4 border-t border-[var(--border-subtle)]">
                    <div className="flex items-start gap-2 text-sm">
                      <MapPin className="w-4 h-4 text-[var(--text-tertiary)] mt-0.5" />
                      <div>
                        <div className="font-semibold text-[var(--text-primary)] mb-1">Headquarters</div>
                        <div className="text-[var(--text-secondary)]">
                          {primaryCompany.address}
                          {(primaryCompany.city || primaryCompany.state) && (
                            <>
                              <br />
                              {[primaryCompany.city, primaryCompany.state].filter(Boolean).join(', ')}
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="transition-all hover:shadow-lg border-dashed">
          <CardContent className="pt-6 text-center py-12">
            <Building className="w-16 h-16 mx-auto text-[var(--text-tertiary)] mb-4" />
            <h3 className="text-xl font-semibold mb-2">No Company Profile Yet</h3>
            <p className="text-[var(--text-secondary)] mb-4">Create your company profile to get started</p>
            <Button onClick={openEditForm}>
              <Plus className="w-4 h-4 mr-2" />
              Create Company Profile
            </Button>
          </CardContent>
        </Card>
      )}

      {/* All Companies List */}
      {companies.length > 1 && (
        <Card className="transition-all hover:shadow-lg hover:border-accent-purple/30 animate-in fade-in duration-500">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>All Companies ({companies.length})</CardTitle>
            <Button variant="secondary" size="sm" className="transition-all hover:scale-105" onClick={openEditForm}>
              <Plus className="w-4 h-4 mr-2" />
              Add Company
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {companies.map((company, index) => (
              <div
                key={company.external_id}
                className={`p-4 rounded-lg bg-white/5 hover:bg-white/10 hover:border hover:border-accent-purple/30 transition-all cursor-pointer group ${
                  primaryCompany?.external_id === company.external_id ? 'border border-accent-purple/50' : ''
                }`}
                style={{ animationDelay: `${index * 100}ms` }}
                onClick={() => setPrimaryCompany(company)}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-3">
                    <Building className="w-5 h-5 text-[var(--text-secondary)] mt-1 transition-colors group-hover:text-accent-purple" />
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-semibold text-[var(--text-primary)] group-hover:text-accent-purple transition-colors">
                          {company.legal_name || company.name}
                        </span>
                        {primaryCompany?.external_id === company.external_id && (
                          <Badge variant="info" dot={false}>
                            Primary
                          </Badge>
                        )}
                      </div>
                      <div className="text-sm text-[var(--text-secondary)] mb-2">
                        {company.company_type} • {[company.city, company.state, company.country].filter(Boolean).join(', ')}
                      </div>
                      {company.tax_id && (
                        <div className="text-xs text-[var(--text-tertiary)]">
                          Tax ID: {company.tax_id}
                        </div>
                      )}
                    </div>
                  </div>
                  <Badge variant="success">Active</Badge>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
