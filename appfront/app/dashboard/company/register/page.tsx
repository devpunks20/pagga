'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Building2, MapPin, Users, FileText, CheckCircle, ArrowRight, DollarSign, Calendar
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/hooks/useAuth';
import { LoginButton } from '@/components/auth/LoginButton';

type Jurisdiction = 'delaware' | 'wyoming';
type EntityType = 'c_corp' | 'llc';

interface Incorporator {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  address: {
    street1: string;
    street2?: string;
    city: string;
    state: string;
    postal_code: string;
    country: string;
  };
}

interface Director {
  first_name: string;
  last_name: string;
  email: string;
  title: string;
}

export default function CompanyRegisterPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const [step, setStep] = useState(1);
  const [jurisdiction, setJurisdiction] = useState<Jurisdiction>('delaware');
  const [entityType, setEntityType] = useState<EntityType>('c_corp');

  // Form data
  const [companyName, setCompanyName] = useState('');
  const [businessPurpose, setBusinessPurpose] = useState('');
  const [authorizedShares, setAuthorizedShares] = useState('10000000');
  const [parValue, setParValue] = useState('0.0001');
  const [fiscalYearEnd, setFiscalYearEnd] = useState('12/31');

  const [incorporators, setIncorporators] = useState<Incorporator[]>([{
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    address: {
      street1: '',
      city: '',
      state: '',
      postal_code: '',
      country: 'US',
    },
  }]);

  const [directors, setDirectors] = useState<Director[]>([{
    first_name: '',
    last_name: '',
    email: '',
    title: 'CEO',
  }]);

  const [registeredAgent, setRegisteredAgent] = useState({
    name: 'Northwest Registered Agent',
    address: {
      street1: '108 W 13th St',
      city: 'Wilmington',
      state: 'DE',
      postal_code: '19801',
      country: 'US',
    },
  });

  // Add incorporator
  const addIncorporator = () => {
    setIncorporators([...incorporators, {
      first_name: '',
      last_name: '',
      email: '',
      phone: '',
      address: {
        street1: '',
        city: '',
        state: '',
        postal_code: '',
        country: 'US',
      },
    }]);
  };

  // Add director
  const addDirector = () => {
    setDirectors([...directors, {
      first_name: '',
      last_name: '',
      email: '',
      title: '',
    }]);
  };

  // Submit registration
  const handleSubmit = async () => {
    // TODO: Integrate with backend when registration API is ready
    console.log('Registration data:', {
      jurisdiction,
      entity_type: entityType,
      company_name: companyName,
      business_purpose: businessPurpose,
      registered_agent: registeredAgent,
      incorporators,
      directors,
      stock_info: {
        authorized_shares: parseInt(authorizedShares),
        par_value: parseFloat(parValue),
      },
      fiscal_year_end: fiscalYearEnd,
    });

    alert('Registration form submitted! (Backend integration pending)');
    router.push('/dashboard/company');
  };

  // Show login prompt if not authenticated
  if (!isAuthenticated && !authLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center">
            <Building2 className="w-16 h-16 mx-auto text-purple-400 mb-4" />
            <h2 className="text-2xl font-bold mb-2">Company Registration</h2>
            <p className="text-gray-400 mb-6">
              Sign in to register your company in Delaware or Wyoming.
            </p>
            <LoginButton variant="primary" className="w-full" />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-[var(--text-primary)] mb-2">
          Company Registration
        </h1>
        <p className="text-[var(--text-secondary)]">
          Register your company in Delaware or Wyoming
        </p>
      </div>

      {/* Progress Steps */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-between">
            {[
              { num: 1, label: 'Jurisdiction' },
              { num: 2, label: 'Company Info' },
              { num: 3, label: 'Incorporators' },
              { num: 4, label: 'Directors' },
              { num: 5, label: 'Review' },
            ].map((s, index) => (
              <div key={s.num} className="flex items-center flex-1">
                <div className={`flex items-center gap-2 ${step >= s.num ? 'text-purple-400' : 'text-gray-500'}`}>
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center ${
                      step >= s.num ? 'bg-purple-500 text-white' : 'bg-white/5 border border-white/10'
                    }`}
                  >
                    {step > s.num ? <CheckCircle className="w-5 h-5" /> : s.num}
                  </div>
                  <span className="text-sm font-medium hidden md:inline">{s.label}</span>
                </div>
                {index < 4 && <div className="flex-1 h-px bg-white/10 mx-2" />}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Step 1: Jurisdiction */}
      {step === 1 && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Choose Jurisdiction</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div
                  onClick={() => setJurisdiction('delaware')}
                  className={`p-6 rounded-lg border-2 cursor-pointer transition-all ${
                    jurisdiction === 'delaware'
                      ? 'border-purple-500 bg-purple-500/10'
                      : 'border-white/10 hover:border-white/20'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <MapPin className="w-6 h-6 text-purple-400 flex-shrink-0 mt-1" />
                    <div>
                      <h3 className="font-bold text-lg mb-2">Delaware C-Corp</h3>
                      <p className="text-sm text-gray-400 mb-3">
                        Most popular for startups. Trusted by VCs. Strong corporate law.
                      </p>
                      <ul className="space-y-1 text-sm text-gray-400">
                        <li>✓ Investor-friendly</li>
                        <li>✓ Court of Chancery</li>
                        <li>✓ Privacy protection</li>
                        <li>✓ No residency requirement</li>
                      </ul>
                    </div>
                  </div>
                </div>

                <div
                  onClick={() => setJurisdiction('wyoming')}
                  className={`p-6 rounded-lg border-2 cursor-pointer transition-all ${
                    jurisdiction === 'wyoming'
                      ? 'border-cyan-500 bg-cyan-500/10'
                      : 'border-white/10 hover:border-white/20'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <MapPin className="w-6 h-6 text-cyan-400 flex-shrink-0 mt-1" />
                    <div>
                      <h3 className="font-bold text-lg mb-2">Wyoming LLC/C-Corp</h3>
                      <p className="text-sm text-gray-400 mb-3">
                        Crypto-friendly. Lower fees. Strong privacy. Great for DAOs.
                      </p>
                      <ul className="space-y-1 text-sm text-gray-400">
                        <li>✓ Crypto-friendly laws</li>
                        <li>✓ DAO legislation</li>
                        <li>✓ No state income tax</li>
                        <li>✓ Enhanced privacy</li>
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Entity Type</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div
                  onClick={() => setEntityType('c_corp')}
                  className={`p-4 rounded-lg border cursor-pointer transition-all ${
                    entityType === 'c_corp'
                      ? 'border-purple-500 bg-purple-500/10'
                      : 'border-white/10 hover:border-white/20'
                  }`}
                >
                  <div className="font-medium mb-1">C-Corporation</div>
                  <div className="text-sm text-gray-400">
                    Best for raising venture capital and issuing stock options
                  </div>
                </div>

                <div
                  onClick={() => setEntityType('llc')}
                  className={`p-4 rounded-lg border cursor-pointer transition-all ${
                    entityType === 'llc'
                      ? 'border-cyan-500 bg-cyan-500/10'
                      : 'border-white/10 hover:border-white/20'
                  }`}
                >
                  <div className="font-medium mb-1">Limited Liability Company</div>
                  <div className="text-sm text-gray-400">
                    Flexible structure with pass-through taxation
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end">
            <Button variant="primary" onClick={() => setStep(2)}>
              Continue <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Step 2: Company Info */}
      {step === 2 && (
        <Card>
          <CardHeader>
            <CardTitle>Company Information</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">
                  Company Name *
                </label>
                <Input
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Acme Technologies, Inc."
                />
                <p className="text-xs text-gray-500 mt-1">
                  Must end with Inc., Corp., Corporation, or Limited
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  Business Purpose *
                </label>
                <textarea
                  value={businessPurpose}
                  onChange={(e) => setBusinessPurpose(e.target.value)}
                  placeholder="Describe your company's business activities..."
                  className="w-full px-4 py-2 rounded-lg bg-white/5 border border-white/10 text-white min-h-[100px]"
                />
              </div>

              {entityType === 'c_corp' && (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium mb-2">
                        Authorized Shares *
                      </label>
                      <Input
                        type="number"
                        value={authorizedShares}
                        onChange={(e) => setAuthorizedShares(e.target.value)}
                      />
                      <p className="text-xs text-gray-500 mt-1">
                        Common: 10,000,000
                      </p>
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-2">
                        Par Value *
                      </label>
                      <Input
                        type="number"
                        step="0.0001"
                        value={parValue}
                        onChange={(e) => setParValue(e.target.value)}
                      />
                      <p className="text-xs text-gray-500 mt-1">
                        Common: $0.0001
                      </p>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Fiscal Year End
                    </label>
                    <Input
                      value={fiscalYearEnd}
                      onChange={(e) => setFiscalYearEnd(e.target.value)}
                      placeholder="MM/DD"
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      Format: MM/DD (e.g., 12/31)
                    </p>
                  </div>
                </>
              )}

              <div className="flex gap-2 pt-4">
                <Button variant="secondary" onClick={() => setStep(1)}>
                  Back
                </Button>
                <Button
                  variant="primary"
                  onClick={() => setStep(3)}
                  disabled={!companyName || !businessPurpose}
                >
                  Continue <ArrowRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 3: Incorporators */}
      {step === 3 && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Incorporators</CardTitle>
              <Button variant="secondary" size="sm" onClick={addIncorporator}>
                <Users className="w-4 h-4" />
                Add Incorporator
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              {incorporators.map((inc, index) => (
                <div key={index} className="p-4 rounded-lg border border-white/10 bg-white/5">
                  <h4 className="font-medium mb-3">Incorporator {index + 1}</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm mb-2">First Name *</label>
                      <Input
                        value={inc.first_name}
                        onChange={(e) => {
                          const newInc = [...incorporators];
                          newInc[index].first_name = e.target.value;
                          setIncorporators(newInc);
                        }}
                      />
                    </div>
                    <div>
                      <label className="block text-sm mb-2">Last Name *</label>
                      <Input
                        value={inc.last_name}
                        onChange={(e) => {
                          const newInc = [...incorporators];
                          newInc[index].last_name = e.target.value;
                          setIncorporators(newInc);
                        }}
                      />
                    </div>
                    <div>
                      <label className="block text-sm mb-2">Email *</label>
                      <Input
                        type="email"
                        value={inc.email}
                        onChange={(e) => {
                          const newInc = [...incorporators];
                          newInc[index].email = e.target.value;
                          setIncorporators(newInc);
                        }}
                      />
                    </div>
                    <div>
                      <label className="block text-sm mb-2">Phone</label>
                      <Input
                        value={inc.phone}
                        onChange={(e) => {
                          const newInc = [...incorporators];
                          newInc[index].phone = e.target.value;
                          setIncorporators(newInc);
                        }}
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-sm mb-2">Street Address *</label>
                      <Input
                        value={inc.address.street1}
                        onChange={(e) => {
                          const newInc = [...incorporators];
                          newInc[index].address.street1 = e.target.value;
                          setIncorporators(newInc);
                        }}
                      />
                    </div>
                    <div>
                      <label className="block text-sm mb-2">City *</label>
                      <Input
                        value={inc.address.city}
                        onChange={(e) => {
                          const newInc = [...incorporators];
                          newInc[index].address.city = e.target.value;
                          setIncorporators(newInc);
                        }}
                      />
                    </div>
                    <div>
                      <label className="block text-sm mb-2">State *</label>
                      <Input
                        value={inc.address.state}
                        onChange={(e) => {
                          const newInc = [...incorporators];
                          newInc[index].address.state = e.target.value;
                          setIncorporators(newInc);
                        }}
                      />
                    </div>
                    <div>
                      <label className="block text-sm mb-2">Postal Code *</label>
                      <Input
                        value={inc.address.postal_code}
                        onChange={(e) => {
                          const newInc = [...incorporators];
                          newInc[index].address.postal_code = e.target.value;
                          setIncorporators(newInc);
                        }}
                      />
                    </div>
                  </div>
                </div>
              ))}

              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => setStep(2)}>
                  Back
                </Button>
                <Button variant="primary" onClick={() => setStep(4)}>
                  Continue <ArrowRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 4: Directors */}
      {step === 4 && entityType === 'c_corp' && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Directors</CardTitle>
              <Button variant="secondary" size="sm" onClick={addDirector}>
                <Users className="w-4 h-4" />
                Add Director
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {directors.map((dir, index) => (
                <div key={index} className="p-4 rounded-lg border border-white/10 bg-white/5">
                  <h4 className="font-medium mb-3">Director {index + 1}</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm mb-2">First Name *</label>
                      <Input
                        value={dir.first_name}
                        onChange={(e) => {
                          const newDir = [...directors];
                          newDir[index].first_name = e.target.value;
                          setDirectors(newDir);
                        }}
                      />
                    </div>
                    <div>
                      <label className="block text-sm mb-2">Last Name *</label>
                      <Input
                        value={dir.last_name}
                        onChange={(e) => {
                          const newDir = [...directors];
                          newDir[index].last_name = e.target.value;
                          setDirectors(newDir);
                        }}
                      />
                    </div>
                    <div>
                      <label className="block text-sm mb-2">Email *</label>
                      <Input
                        type="email"
                        value={dir.email}
                        onChange={(e) => {
                          const newDir = [...directors];
                          newDir[index].email = e.target.value;
                          setDirectors(newDir);
                        }}
                      />
                    </div>
                    <div>
                      <label className="block text-sm mb-2">Title</label>
                      <Input
                        value={dir.title}
                        onChange={(e) => {
                          const newDir = [...directors];
                          newDir[index].title = e.target.value;
                          setDirectors(newDir);
                        }}
                        placeholder="CEO, CFO, etc."
                      />
                    </div>
                  </div>
                </div>
              ))}

              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => setStep(3)}>
                  Back
                </Button>
                <Button variant="primary" onClick={() => setStep(5)}>
                  Continue <ArrowRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 5: Review & Submit */}
      {step === 5 && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Review Your Registration</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                <div>
                  <h3 className="font-medium mb-3">Company Details</h3>
                  <dl className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                    <div>
                      <dt className="text-gray-400">Jurisdiction</dt>
                      <dd className="font-medium capitalize">{jurisdiction}</dd>
                    </div>
                    <div>
                      <dt className="text-gray-400">Entity Type</dt>
                      <dd className="font-medium">{entityType === 'c_corp' ? 'C-Corporation' : 'LLC'}</dd>
                    </div>
                    <div>
                      <dt className="text-gray-400">Company Name</dt>
                      <dd className="font-medium">{companyName}</dd>
                    </div>
                    {entityType === 'c_corp' && (
                      <>
                        <div>
                          <dt className="text-gray-400">Authorized Shares</dt>
                          <dd className="font-medium">{parseInt(authorizedShares).toLocaleString()}</dd>
                        </div>
                        <div>
                          <dt className="text-gray-400">Par Value</dt>
                          <dd className="font-medium">${parValue}</dd>
                        </div>
                      </>
                    )}
                  </dl>
                </div>

                <div>
                  <h3 className="font-medium mb-3">Incorporators ({incorporators.length})</h3>
                  <div className="space-y-2">
                    {incorporators.map((inc, index) => (
                      <div key={index} className="p-3 rounded-lg bg-white/5 text-sm">
                        <div className="font-medium">{inc.first_name} {inc.last_name}</div>
                        <div className="text-gray-400">{inc.email}</div>
                      </div>
                    ))}
                  </div>
                </div>

                {entityType === 'c_corp' && directors.length > 0 && (
                  <div>
                    <h3 className="font-medium mb-3">Directors ({directors.length})</h3>
                    <div className="space-y-2">
                      {directors.map((dir, index) => (
                        <div key={index} className="p-3 rounded-lg bg-white/5 text-sm">
                          <div className="font-medium">{dir.first_name} {dir.last_name}</div>
                          <div className="text-gray-400">{dir.email} • {dir.title}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="border-purple-500/50 bg-purple-500/5">
            <CardContent className="pt-6">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-full bg-purple-500/20 flex items-center justify-center flex-shrink-0">
                  <DollarSign className="w-6 h-6 text-purple-400" />
                </div>
                <div className="flex-1">
                  <h3 className="font-medium mb-2">Estimated Timeline & Pricing</h3>
                  <ul className="space-y-1 text-sm text-gray-300">
                    <li>• State filing fee: ${jurisdiction === 'delaware' ? '89' : '100'}</li>
                    <li>• Registered agent (1 year): $125</li>
                    <li>• Pagga service fee: $299</li>
                    <li>• Processing time: 5-7 business days</li>
                  </ul>
                  <div className="mt-3 pt-3 border-t border-white/10">
                    <div className="font-bold text-lg">
                      Total: ${jurisdiction === 'delaware' ? '513' : '524'}
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setStep(4)}>
              Back
            </Button>
            <div className="flex-1" />
            <Button variant="primary" size="lg" onClick={handleSubmit}>
              <CheckCircle className="w-5 h-5" />
              Submit Registration
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
