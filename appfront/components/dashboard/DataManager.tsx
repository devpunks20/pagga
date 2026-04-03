'use client';

import { useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Database, Download, Upload, Trash2, Eye, EyeOff } from 'lucide-react';
import {
  saveCompanyProfile,
  savePartner,
  getCompanyProfile,
  getPartners,
  clearAllData,
  type CompanyProfile,
  type Partner
} from '@/lib/storage';

export function DataManager({ onDataChange }: { onDataChange?: () => void }) {
  const [isOpen, setIsOpen] = useState(false);
  const [jsonInput, setJsonInput] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleImportCompany = () => {
    try {
      const data = JSON.parse(jsonInput);

      // Import company profile
      if (data.company) {
        saveCompanyProfile(data.company);
        setSuccess('Company profile imported successfully!');
      }

      // Import partners
      if (data.partners && Array.isArray(data.partners)) {
        data.partners.forEach((partner: Omit<Partner, 'id' | 'createdAt'>) => {
          savePartner(partner);
        });
        setSuccess(`Imported company and ${data.partners.length} partners!`);
      }

      setError('');
      setJsonInput('');

      // Trigger data refresh
      if (onDataChange) {
        setTimeout(onDataChange, 100);
      }
    } catch (err) {
      setError('Invalid JSON format. Please check your data.');
      setSuccess('');
    }
  };

  const handleExportData = () => {
    const company = getCompanyProfile();
    const partners = getPartners();

    const exportData = {
      company,
      partners,
      exportedAt: new Date().toISOString(),
    };

    const dataStr = JSON.stringify(exportData, null, 2);
    setJsonInput(dataStr);
    setSuccess('Data exported! You can copy it from the textarea.');
  };

  const handleClearAll = () => {
    if (confirm('Are you sure you want to clear all data? This cannot be undone.')) {
      clearAllData();
      setJsonInput('');
      setSuccess('All data cleared!');
      setError('');

      // Trigger data refresh
      if (onDataChange) {
        setTimeout(onDataChange, 100);
      }
    }
  };

  const exampleJson = {
    company: {
      legalName: "Acme Corporation",
      businessType: "LLC",
      industry: "Technology",
      country: "United States",
      state: "California",
      city: "San Francisco",
      address: "123 Main St",
      foundedYear: 2020,
      description: "A technology company",
      ein: "12-3456789"
    },
    partners: [
      {
        legalName: "Partner Company A",
        industry: "Finance",
        businessType: "Corporation",
        country: "United States",
        isWeb3Native: true,
        acceptsCrypto: true,
        blockchains: ["Ethereum", "Polygon"],
        primaryContactName: "John Doe",
        primaryContactEmail: "john@partnera.com",
        primaryContactRole: "CEO",
        companySize: "11-50",
        status: "active"
      },
      {
        legalName: "Partner Company B",
        industry: "Technology",
        businessType: "LLC",
        country: "Canada",
        isWeb3Native: false,
        acceptsCrypto: false,
        primaryContactName: "Jane Smith",
        primaryContactEmail: "jane@partnerb.com",
        primaryContactRole: "CTO",
        companySize: "1-10",
        status: "active"
      }
    ]
  };

  if (!isOpen) {
    return (
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setIsOpen(true)}
        className="fixed bottom-4 right-4 z-50"
      >
        <Database className="w-4 h-4 mr-2" />
        Data Manager
      </Button>
    );
  }

  return (
    <div className="fixed bottom-4 right-4 w-[600px] z-50">
      <Card className="shadow-2xl border-accent-purple/30">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Database className="w-5 h-5" />
            LocalStorage Data Manager
          </CardTitle>
          <Button variant="ghost" size="sm" onClick={() => setIsOpen(false)}>
            <EyeOff className="w-4 h-4" />
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Action Buttons */}
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" onClick={handleExportData} className="flex-1">
              <Download className="w-4 h-4 mr-2" />
              Export Data
            </Button>
            <Button variant="secondary" size="sm" onClick={handleClearAll} className="flex-1">
              <Trash2 className="w-4 h-4 mr-2" />
              Clear All
            </Button>
          </div>

          {/* JSON Input/Output */}
          <div>
            <label className="text-sm font-medium mb-2 block">
              Paste JSON Data:
            </label>
            <textarea
              className="w-full h-64 bg-black/30 border border-[var(--border-default)] rounded-lg p-3 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-accent-purple"
              placeholder={JSON.stringify(exampleJson, null, 2)}
              value={jsonInput}
              onChange={(e) => setJsonInput(e.target.value)}
            />
          </div>

          {/* Status Messages */}
          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-sm text-red-400">
              {error}
            </div>
          )}
          {success && (
            <div className="p-3 bg-green-500/10 border border-green-500/30 rounded-lg text-sm text-green-400">
              {success}
            </div>
          )}

          {/* Import Button */}
          <Button
            variant="primary"
            onClick={handleImportCompany}
            disabled={!jsonInput.trim()}
            className="w-full"
          >
            <Upload className="w-4 h-4 mr-2" />
            Import Data
          </Button>

          {/* Example Format */}
          <details className="text-xs">
            <summary className="cursor-pointer text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
              Show example format
            </summary>
            <pre className="mt-2 p-3 bg-black/30 rounded text-[var(--text-tertiary)] overflow-x-auto">
              {JSON.stringify(exampleJson, null, 2)}
            </pre>
          </details>
        </CardContent>
      </Card>
    </div>
  );
}
