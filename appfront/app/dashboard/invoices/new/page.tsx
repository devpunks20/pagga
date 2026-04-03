'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { GlassCard } from '@/components/ui/GlassCard';
import { Input } from '@/components/ui/input';
import { companiesService, invoicesService } from '@/lib/api';
import type { Company, InvoiceLineItem } from '@/types/api';

export default function NewInvoicePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loadingCompanies, setLoadingCompanies] = useState(true);

  const [formData, setFormData] = useState({
    companyId: '',
    customerName: '',
    customerEmail: '',
    issueDate: new Date().toISOString().split('T')[0],
    dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // 30 days from now
    currency: 'USD',
    notes: '',
  });

  const [lineItems, setLineItems] = useState<InvoiceLineItem[]>([
    { description: '', quantity: 1, unit_price: 0, amount: 0 },
  ]);

  const [tax, setTax] = useState(0); // Tax percentage

  useEffect(() => {
    loadCompanies();
  }, []);

  const loadCompanies = async () => {
    try {
      const data = await companiesService.getCompanies();
      setCompanies(data);
    } catch (error) {
      console.error('Error loading companies:', error);
    } finally {
      setLoadingCompanies(false);
    }
  };

  const handleCompanyChange = (companyId: string) => {
    const company = companies.find(c => c.externalId === companyId);
    setFormData({
      ...formData,
      companyId,
      customerName: company?.name || '',
      customerEmail: company?.email || '',
    });
  };

  const addLineItem = () => {
    setLineItems([...lineItems, { description: '', quantity: 1, unit_price: 0, amount: 0 }]);
  };

  const removeLineItem = (index: number) => {
    if (lineItems.length > 1) {
      setLineItems(lineItems.filter((_, i) => i !== index));
    }
  };

  const updateLineItem = (index: number, field: keyof InvoiceLineItem, value: any) => {
    const updated = [...lineItems];
    updated[index] = { ...updated[index], [field]: value };

    // If amount is directly edited, calculate unit_price from amount
    if (field === 'amount') {
      updated[index].unit_price = updated[index].amount / (updated[index].quantity || 1);
    }
    // Otherwise recalculate amount from quantity and unit_price
    else if (field === 'quantity' || field === 'unit_price') {
      updated[index].amount = updated[index].quantity * updated[index].unit_price;
    }

    setLineItems(updated);
  };

  const calculateSubtotal = () => {
    return lineItems.reduce((sum, item) => sum + item.amount, 0);
  };

  const calculateTax = () => {
    return calculateSubtotal() * (tax / 100);
  };

  const calculateTotal = () => {
    return calculateSubtotal() + calculateTax();
  };

  const handleSubmit = async (sendImmediately: boolean = false) => {
    // Validation
    if (!formData.customerName) {
      alert('Customer name is required');
      return;
    }

    if (lineItems.some(item => !item.description || item.amount <= 0)) {
      alert('Please fill in all line item details correctly');
      return;
    }

    try {
      setLoading(true);

      // Convert dates to RFC3339 format for backend
      const issueDateISO = new Date(formData.issueDate + 'T00:00:00Z').toISOString();
      const dueDateISO = new Date(formData.dueDate + 'T00:00:00Z').toISOString();

      const invoiceData = {
        companyId: formData.companyId ? parseInt(formData.companyId) : undefined,
        customerName: formData.customerName,
        customerEmail: formData.customerEmail,
        issueDate: issueDateISO,
        dueDate: dueDateISO,
        currency: formData.currency,
        items: lineItems,
        notes: formData.notes,
        amount: calculateTotal(),
        status: sendImmediately ? 'SENT' : 'DRAFT',
      };

      const invoice = await invoicesService.createInvoice(invoiceData);

      if (sendImmediately) {
        await invoicesService.sendInvoice(invoice.externalId);
      }

      router.push('/dashboard/invoices');
    } catch (error: any) {
      console.error('Error creating invoice:', error);
      alert(error.message || 'Failed to create invoice');
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: formData.currency,
    }).format(amount);
  };

  return (
    <div className="max-w-5xl mx-auto p-8 space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" onClick={() => router.back()}>
          <ArrowLeft className="w-4 h-4" />
        </Button>
        <div>
          <h1 className="text-3xl font-bold text-white">
            Create Invoice
          </h1>
          <p className="text-gray-400 mt-1">Generate a new invoice for your client</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Form */}
        <div className="lg:col-span-2 space-y-6">
          <GlassCard gradient className="p-8">
            <h2 className="text-xl font-semibold text-white mb-6">Customer Information</h2>

            {/* Company Selector */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Select Company (Optional)
              </label>
              <select
                value={formData.companyId}
                onChange={(e) => handleCompanyChange(e.target.value)}
                className="w-full px-4 py-3 rounded-lg bg-[#14152E] border border-white/10 text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                disabled={loadingCompanies}
              >
                <option value="">Manual Entry</option>
                {companies.map((company) => (
                  <option key={company.id} value={company.externalId}>
                    {company.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Customer Name */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Customer Name <span className="text-red-400">*</span>
              </label>
              <Input
                required
                placeholder="Acme Corporation"
                value={formData.customerName}
                onChange={(e) => setFormData({ ...formData, customerName: e.target.value })}
                className="bg-white/5 border-white/10 backdrop-blur-xl"
              />
            </div>

            {/* Customer Email */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Customer Email
              </label>
              <Input
                type="email"
                placeholder="contact@acme.com"
                value={formData.customerEmail}
                onChange={(e) => setFormData({ ...formData, customerEmail: e.target.value })}
                className="bg-white/5 border-white/10 backdrop-blur-xl"
              />
            </div>

            {/* Dates */}
            <div className="grid grid-cols-2 gap-4 mb-6">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Issue Date <span className="text-red-400">*</span>
                </label>
                <Input
                  type="date"
                  value={formData.issueDate}
                  onChange={(e) => setFormData({ ...formData, issueDate: e.target.value })}
                  className="bg-white/5 border-white/10 backdrop-blur-xl"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Due Date <span className="text-red-400">*</span>
                </label>
                <Input
                  type="date"
                  value={formData.dueDate}
                  onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                  className="bg-white/5 border-white/10 backdrop-blur-xl"
                />
              </div>
            </div>

            {/* Currency */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Currency
              </label>
              <select
                value={formData.currency}
                onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
                className="w-full px-4 py-3 rounded-lg bg-[#14152E] border border-white/10 text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
              >
                <option value="USD">USD - US Dollar</option>
                <option value="EUR">EUR - Euro</option>
                <option value="GBP">GBP - British Pound</option>
                <option value="CAD">CAD - Canadian Dollar</option>
              </select>
            </div>
          </GlassCard>

          {/* Line Items */}
          <GlassCard gradient className="p-8">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold text-white">Line Items</h2>
              <Button
                variant="secondary"
                onClick={addLineItem}
                className="bg-purple-600 hover:bg-purple-700 text-white"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Item
              </Button>
            </div>

            <div className="space-y-4">
              {lineItems.map((item, index) => (
                <div key={index} className="flex gap-4 items-start">
                  <div className="flex-1 grid grid-cols-12 gap-4">
                    {/* Description */}
                    <div className="col-span-12 md:col-span-6">
                      <Input
                        placeholder="Description (e.g., Development Services)"
                        value={item.description}
                        onChange={(e) => updateLineItem(index, 'description', e.target.value)}
                        className="bg-white/5 border-white/10 backdrop-blur-xl"
                      />
                    </div>

                    {/* Quantity - Optional */}
                    <div className="col-span-6 md:col-span-3">
                      <Input
                        type="number"
                        placeholder="Qty (optional)"
                        min="1"
                        value={item.quantity || ''}
                        onChange={(e) => updateLineItem(index, 'quantity', parseFloat(e.target.value) || 1)}
                        className="bg-white/5 border-white/10 backdrop-blur-xl"
                      />
                    </div>

                    {/* Amount - Direct Entry */}
                    <div className="col-span-6 md:col-span-3">
                      <Input
                        type="number"
                        placeholder="Amount"
                        min="0"
                        step="0.01"
                        value={item.amount || ''}
                        onChange={(e) => updateLineItem(index, 'amount', parseFloat(e.target.value) || 0)}
                        className="bg-white/5 border-white/10 backdrop-blur-xl"
                      />
                    </div>
                  </div>

                  {/* Remove Button */}
                  <button
                    onClick={() => removeLineItem(index)}
                    disabled={lineItems.length === 1}
                    className="p-3 rounded-lg hover:bg-red-500/20 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    <X className="w-5 h-5 text-red-400" />
                  </button>
                </div>
              ))}
            </div>
          </GlassCard>

          {/* Notes */}
          <GlassCard gradient className="p-8">
            <h2 className="text-xl font-semibold text-white mb-6">Notes</h2>
            <textarea
              placeholder="Additional notes or payment instructions..."
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              rows={4}
              className="w-full px-4 py-3 rounded-lg bg-white/5 border border-white/10 backdrop-blur-xl text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </GlassCard>
        </div>

        {/* Summary Sidebar */}
        <div className="lg:col-span-1">
          <GlassCard gradient className="p-6 sticky top-8">
            <h2 className="text-lg font-semibold text-white mb-4">Summary</h2>

            <div className="space-y-3 mb-6">
              <div className="flex justify-between text-gray-400">
                <span>Subtotal:</span>
                <span className="text-white">{formatCurrency(calculateSubtotal())}</span>
              </div>

              <div className="flex justify-between text-gray-400 items-center">
                <span>Tax:</span>
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    value={tax}
                    onChange={(e) => setTax(parseFloat(e.target.value) || 0)}
                    className="w-16 h-8 bg-white/5 border-white/10 text-right text-sm"
                  />
                  <span className="text-white">%</span>
                  <span className="text-white">{formatCurrency(calculateTax())}</span>
                </div>
              </div>

              <div className="pt-3 border-t border-white/10">
                <div className="flex justify-between text-lg font-semibold">
                  <span className="text-white">Total:</span>
                  <span className="text-white">{formatCurrency(calculateTotal())}</span>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <Button
                variant="secondary"
                onClick={() => handleSubmit(false)}
                disabled={loading}
                className="w-full border border-white/10 hover:bg-white/5"
              >
                {loading ? 'Creating...' : 'Save as Draft'}
              </Button>

              <Button
                variant="primary"
                onClick={() => handleSubmit(true)}
                disabled={loading}
                className="w-full bg-purple-600 hover:bg-purple-700 text-white"
              >
                {loading ? 'Creating...' : 'Create & Send'}
              </Button>

              <Button
                variant="ghost"
                onClick={() => router.back()}
                className="w-full"
              >
                Cancel
              </Button>
            </div>
          </GlassCard>
        </div>
      </div>
    </div>
  );
}
