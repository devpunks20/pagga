'use client';

import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Progress } from '@/components/ui/progress';
import { Check, ChevronRight, Loader2, Building2, FileText, Users, MapPin, Shield } from 'lucide-react';
import { apiClient } from '@/lib/api/client';

interface Member {
  name: string;
  email: string;
  role: string;
  ownership_percentage: number;
}

interface FormationData {
  company_name: string;
  entity_type: string;
  jurisdiction: string;
  members: Member[];
  registered_agent: string;
  principal_address: {
    street: string;
    city: string;
    state: string;
    zip: string;
    country: string;
  };
}

const PAGGA_REGISTERED_AGENTS: Record<string, string> = {
  WY: '1712 Pioneer Ave, Suite 500, Cheyenne, WY 82001',
  DE: '850 New Burton Rd, Suite 201, Dover, DE 19904',
};

const STEPS = [
  { id: 1, name: 'Company Info', icon: Building2 },
  { id: 2, name: 'Entity Type', icon: FileText },
  { id: 3, name: 'Members', icon: Users },
  { id: 4, name: 'Address', icon: MapPin },
  { id: 5, name: 'Review', icon: Check },
];

interface IncorporationWizardProps {
  initialEntityType?: string;   // e.g. 'LLC' or 'C-Corp'
  initialJurisdiction?: string; // e.g. 'DE' or 'WY'
}

export default function IncorporationWizard({
  initialEntityType = '',
  initialJurisdiction = 'DE',
}: IncorporationWizardProps) {
  const [currentStep, setCurrentStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [nameChecking, setNameChecking] = useState(false);
  const [nameAvailable, setNameAvailable] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successData, setSuccessData] = useState<{ workflow_id: string; entity_id: string } | null>(null);

  const [formData, setFormData] = useState<FormationData>({
    company_name: '',
    entity_type: initialEntityType,
    jurisdiction: initialJurisdiction,
    members: [{ name: '', email: '', role: 'member', ownership_percentage: 100 }],
    registered_agent: 'pagga_default',
    principal_address: {
      street: '',
      city: '',
      state: '',
      zip: '',
      country: 'US',
    },
  });

  const updateFormData = (field: string, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const updateAddress = (field: string, value: string) => {
    setFormData((prev) => ({
      ...prev,
      principal_address: { ...prev.principal_address, [field]: value },
    }));
  };

  const addMember = () => {
    setFormData((prev) => ({
      ...prev,
      members: [...prev.members, { name: '', email: '', role: 'member', ownership_percentage: 0 }],
    }));
  };

  const updateMember = (index: number, field: string, value: any) => {
    setFormData((prev) => {
      const members = [...prev.members];
      members[index] = { ...members[index], [field]: value };
      return { ...prev, members };
    });
  };

  const removeMember = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      members: prev.members.filter((_, i) => i !== index),
    }));
  };

  const checkNameAvailability = async () => {
    if (!formData.company_name || !formData.jurisdiction) return;

    setNameChecking(true);
    try {
      const data = await apiClient.post<{ available: boolean; alternatives?: string[] }>(
        '/formation/check-name',
        {
          company_name: formData.company_name,
          jurisdiction: formData.jurisdiction,
        }
      );
      setNameAvailable(data.available);
    } catch (err) {
      console.error('Failed to check name:', err);
    } finally {
      setNameChecking(false);
    }
  };

  const submitIncorporation = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiClient.post<{ entity_id: string; workflow_id: string; message: string }>(
        '/formation/incorporate',
        formData
      );
      setSuccessData({ workflow_id: data.workflow_id, entity_id: data.entity_id });
      setCurrentStep(6); // Show success state
    } catch (err: any) {
      console.error('Incorporation failed:', err);
      setError(err?.message || 'Failed to start incorporation. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const nextStep = () => {
    if (currentStep < STEPS.length) {
      setCurrentStep(currentStep + 1);
    }
  };

  const prevStep = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const canProceed = () => {
    switch (currentStep) {
      case 1:
        return formData.company_name && nameAvailable !== false;
      case 2:
        return formData.entity_type;
      case 3:
        return formData.members.length > 0 && formData.members.every(m => m.name && m.email);
      case 4:
        return formData.principal_address.street && formData.principal_address.city;
      default:
        return true;
    }
  };

  const registeredAgentAddress = PAGGA_REGISTERED_AGENTS[formData.jurisdiction] || PAGGA_REGISTERED_AGENTS.DE;
  const jurisdictionName = formData.jurisdiction === 'WY' ? 'Wyoming' : 'Delaware';

  const renderStep = () => {
    // Success state
    if (currentStep === 6 && successData) {
      return (
        <div className="space-y-6 text-center py-8">
          <div className="w-16 h-16 bg-green-500 rounded-full flex items-center justify-center mx-auto">
            <Check className="w-8 h-8 text-white" />
          </div>
          <div>
            <h3 className="text-xl font-bold mb-2">Incorporation Started!</h3>
            <p className="text-gray-500 dark:text-gray-400">
              Your {formData.entity_type} formation in {jurisdictionName} is now in progress.
            </p>
          </div>
          <div className="bg-purple-50 dark:bg-purple-950/20 p-4 rounded-lg text-left space-y-2">
            <p className="text-sm"><strong>Company:</strong> {formData.company_name}</p>
            <p className="text-sm"><strong>Entity ID:</strong> {successData.entity_id}</p>
            <p className="text-sm"><strong>Workflow ID:</strong> {successData.workflow_id}</p>
            <p className="text-sm"><strong>Registered Agent:</strong> Pagga ({registeredAgentAddress})</p>
          </div>
          <div className="bg-blue-50 dark:bg-blue-950/20 p-4 rounded-lg text-sm text-left">
            <p className="font-semibold mb-1">Next Steps:</p>
            <ul className="space-y-1 list-disc pl-4">
              <li>Review and sign formation documents</li>
              <li>File with state (3-5 business days)</li>
              <li>Obtain EIN from IRS</li>
              <li>Set up business bank account + treasury wallet</li>
            </ul>
          </div>
        </div>
      );
    }

    switch (currentStep) {
      case 1:
        return (
          <div className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="company_name">Company Name *</Label>
              <div className="flex gap-2 items-center">
                <Input
                  id="company_name"
                  placeholder="e.g., Acme Technologies"
                  value={formData.company_name}
                  onChange={(e) => {
                    updateFormData('company_name', e.target.value);
                    setNameAvailable(null);
                  }}
                  onBlur={checkNameAvailability}
                />
                {nameChecking && <Loader2 className="w-6 h-6 animate-spin flex-shrink-0" />}
                {nameAvailable === true && <Check className="w-6 h-6 text-green-500 flex-shrink-0" />}
                {nameAvailable === false && <span className="text-red-500 text-sm whitespace-nowrap">Name unavailable</span>}
              </div>
              <p className="text-sm text-gray-500">We&apos;ll check availability in real-time</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="jurisdiction">Jurisdiction *</Label>
              <Select value={formData.jurisdiction} onValueChange={(v) => updateFormData('jurisdiction', v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="DE">Delaware</SelectItem>
                  <SelectItem value="WY">Wyoming</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-sm text-gray-500">
                {formData.jurisdiction === 'DE'
                  ? 'Best for VC-backed startups and corporations'
                  : 'Best for privacy and low fees'}
              </p>
            </div>
          </div>
        );

      case 2:
        return (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <Card
                className={`cursor-pointer transition-all ${
                  formData.entity_type === 'LLC' ? 'border-purple-500 ring-2 ring-purple-200' : ''
                }`}
                onClick={() => updateFormData('entity_type', 'LLC')}
              >
                <CardHeader>
                  <CardTitle className="text-lg">LLC</CardTitle>
                  <CardDescription>Limited Liability Company</CardDescription>
                </CardHeader>
                <CardContent>
                  <ul className="text-sm space-y-1">
                    <li>Pass-through taxation</li>
                    <li>Flexible management</li>
                    <li>Simpler compliance</li>
                    <li>Best for small teams</li>
                  </ul>
                </CardContent>
              </Card>

              <Card
                className={`cursor-pointer transition-all ${
                  formData.entity_type === 'C-Corp' ? 'border-purple-500 ring-2 ring-purple-200' : ''
                }`}
                onClick={() => updateFormData('entity_type', 'C-Corp')}
              >
                <CardHeader>
                  <CardTitle className="text-lg">C-Corporation</CardTitle>
                  <CardDescription>Delaware C-Corp</CardDescription>
                </CardHeader>
                <CardContent>
                  <ul className="text-sm space-y-1">
                    <li>Best for VC funding</li>
                    <li>Stock options for employees</li>
                    <li>Unlimited shareholders</li>
                    <li>Corporate tax rate</li>
                  </ul>
                </CardContent>
              </Card>
            </div>
          </div>
        );

      case 3:
        return (
          <div className="space-y-4">
            {formData.members.map((member, index) => (
              <Card key={index}>
                <CardContent className="pt-6">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Name *</Label>
                      <Input
                        value={member.name}
                        onChange={(e) => updateMember(index, 'name', e.target.value)}
                        placeholder="Full name"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Email *</Label>
                      <Input
                        type="email"
                        value={member.email}
                        onChange={(e) => updateMember(index, 'email', e.target.value)}
                        placeholder="email@example.com"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Role</Label>
                      <Select value={member.role} onValueChange={(v) => updateMember(index, 'role', v)}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="member">Member</SelectItem>
                          <SelectItem value="manager">Manager</SelectItem>
                          <SelectItem value="director">Director</SelectItem>
                          <SelectItem value="officer">Officer</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Ownership %</Label>
                      <Input
                        type="number"
                        value={member.ownership_percentage}
                        onChange={(e) => updateMember(index, 'ownership_percentage', parseFloat(e.target.value))}
                        min="0"
                        max="100"
                      />
                    </div>
                  </div>
                  {formData.members.length > 1 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeMember(index)}
                      className="mt-4 text-red-500"
                    >
                      Remove
                    </Button>
                  )}
                </CardContent>
              </Card>
            ))}
            <Button variant="outline" onClick={addMember} className="w-full">
              + Add Another Member
            </Button>
          </div>
        );

      case 4:
        return (
          <div className="space-y-4">
            {/* Registered Agent Banner */}
            <div className="bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800 p-4 rounded-lg">
              <div className="flex items-start gap-3">
                <Shield className="w-5 h-5 text-green-600 dark:text-green-400 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-green-800 dark:text-green-300">
                    Registered Agent — Included Free
                  </p>
                  <p className="text-sm text-green-700 dark:text-green-400 mt-1">
                    Pagga provides your registered agent in {jurisdictionName} at no extra cost.
                  </p>
                  <p className="text-xs text-green-600 dark:text-green-500 mt-1 font-mono">
                    {registeredAgentAddress}
                  </p>
                </div>
              </div>
            </div>

            <p className="text-sm text-gray-500 dark:text-gray-400">
              Enter your <strong>principal business address</strong> (where the company operates):
            </p>

            <div className="space-y-2">
              <Label>Street Address *</Label>
              <Input
                value={formData.principal_address.street}
                onChange={(e) => updateAddress('street', e.target.value)}
                placeholder="123 Main St"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>City *</Label>
                <Input
                  value={formData.principal_address.city}
                  onChange={(e) => updateAddress('city', e.target.value)}
                  placeholder="San Francisco"
                />
              </div>
              <div className="space-y-2">
                <Label>State *</Label>
                <Input
                  value={formData.principal_address.state}
                  onChange={(e) => updateAddress('state', e.target.value)}
                  placeholder="CA"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>ZIP Code *</Label>
                <Input
                  value={formData.principal_address.zip}
                  onChange={(e) => updateAddress('zip', e.target.value)}
                  placeholder="94102"
                />
              </div>
              <div className="space-y-2">
                <Label>Country *</Label>
                <Input
                  value={formData.principal_address.country}
                  onChange={(e) => updateAddress('country', e.target.value)}
                  placeholder="US"
                />
              </div>
            </div>
          </div>
        );

      case 5:
        return (
          <div className="space-y-6">
            <div className="bg-blue-50 dark:bg-blue-950/20 p-4 rounded-lg">
              <h3 className="font-semibold mb-2">Review Your Information</h3>
              <div className="space-y-2 text-sm">
                <p><strong>Company:</strong> {formData.company_name}</p>
                <p><strong>Entity Type:</strong> {formData.entity_type}</p>
                <p><strong>Jurisdiction:</strong> {jurisdictionName}</p>
                <p><strong>Members:</strong> {formData.members.map(m => m.name).join(', ')}</p>
                <p><strong>Principal Address:</strong> {formData.principal_address.street}, {formData.principal_address.city}, {formData.principal_address.state} {formData.principal_address.zip}</p>
                <p><strong>Registered Agent:</strong> Pagga ({registeredAgentAddress})</p>
              </div>
            </div>
            {error && (
              <div className="bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800 p-4 rounded-lg">
                <p className="text-sm text-red-700 dark:text-red-400">{error}</p>
              </div>
            )}
            <div className="bg-yellow-50 dark:bg-yellow-950/20 p-4 rounded-lg">
              <p className="text-sm">
                By proceeding, you authorize Pagga to file your formation documents with the {jurisdictionName} Secretary of State.
                Estimated processing time: 3-5 business days.
              </p>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  const progress = (Math.min(currentStep, STEPS.length) / STEPS.length) * 100;

  return (
    <div className="max-w-3xl mx-auto p-6">
      <Card>
        <CardHeader>
          <CardTitle>Incorporate Your Company</CardTitle>
          <CardDescription>Complete the steps below to register your entity</CardDescription>
        </CardHeader>
        <CardContent>
          {/* Progress */}
          <div className="mb-8">
            <div className="flex justify-between mb-2">
              {STEPS.map((step) => {
                const Icon = step.icon;
                const isActive = step.id === currentStep;
                const isCompleted = step.id < currentStep;

                return (
                  <div key={step.id} className="flex flex-col items-center flex-1">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center mb-2 ${
                        isCompleted
                          ? 'bg-green-500 text-white'
                          : isActive
                          ? 'bg-purple-500 text-white'
                          : 'bg-gray-200 dark:bg-gray-700'
                      }`}
                    >
                      {isCompleted ? <Check className="w-5 h-5" /> : <Icon className="w-5 h-5" />}
                    </div>
                    <span className={`text-xs text-center ${isActive ? 'font-semibold' : ''}`}>
                      {step.name}
                    </span>
                  </div>
                );
              })}
            </div>
            <Progress value={progress} className="h-2" />
          </div>

          {/* Step Content */}
          <div className="min-h-[400px]">{renderStep()}</div>

          {/* Navigation */}
          {currentStep <= STEPS.length && (
            <div className="flex justify-between mt-8">
              <Button variant="outline" onClick={prevStep} disabled={currentStep === 1}>
                Previous
              </Button>
              {currentStep < STEPS.length ? (
                <Button onClick={nextStep} disabled={!canProceed()}>
                  Next <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              ) : (
                <Button onClick={submitIncorporation} disabled={loading || !canProceed()}>
                  {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                  Submit Incorporation
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
