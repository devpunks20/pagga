'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Building2, Shield, Zap, Globe, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useAuth } from '@/hooks/useAuth';

export default function SignupPage() {
  const router = useRouter();
  const { isAuthenticated, isReady, login } = useAuth();

  // Redirect to dashboard if already authenticated
  useEffect(() => {
    if (isReady && isAuthenticated) {
      router.push('/dashboard');
    }
  }, [isReady, isAuthenticated, router]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-purple-900/20 to-gray-900">
      {/* Header */}
      <header className="border-b border-white/10 bg-black/20 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <img
                src="/logo-circle.png"
                alt="Pagga Logo"
                width="40"
                height="40"
                className="rounded-lg"
              />
              <span className="text-2xl font-bold bg-gradient-to-r from-purple-400 to-cyan-400 bg-clip-text text-transparent">
                Pagga
              </span>
            </div>
            <div className="flex items-center gap-4">
              <a href="https://pagga.io" target="_blank" rel="noopener noreferrer" className="text-sm text-gray-400 hover:text-white transition-colors">
                Learn More
              </a>
              <Button
                variant="ghost"
                size="sm"
                onClick={login}
                className="text-sm"
              >
                Sign In
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          {/* Left: Value Proposition */}
          <div className="space-y-8">
            <div>
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-purple-500/10 border border-purple-500/20 mb-6">
                <img src="/logo-circle.png" alt="Pagga" width="16" height="16" className="flex-shrink-0" />
                <span className="text-sm text-purple-300">Launch Your Company in Minutes</span>
              </div>
              <h1 className="text-5xl font-bold mb-6">
                <span className="bg-gradient-to-r from-white to-gray-300 bg-clip-text text-transparent">
                  Start Your Company.
                  <br />
                  Let AI Run It.
                </span>
              </h1>
              <p className="text-xl text-gray-400 mb-8">
                Automate your legal and financial operations with AI. Save thousands in legal fees and hundreds of hours on paperwork.
              </p>
            </div>

            {/* Features */}
            <div className="space-y-4">
              {[
                {
                  icon: Building2,
                  title: 'Company Incorporation',
                  description: 'Delaware C-Corp & Wyoming - filed in 5 minutes',
                },
                {
                  icon: Shield,
                  title: 'Legal Agreements',
                  description: 'SAFE, NDA, Employment - sign with e-signature',
                },
                {
                  icon: Globe,
                  title: 'Crypto-Native Banking',
                  description: 'Multi-chain treasury + fiat banking (coming soon)',
                },
                {
                  icon: Zap,
                  title: 'AI Automation',
                  description: 'Auto-generate contracts, manage payroll, handle compliance',
                },
              ].map((feature, index) => (
                <div key={index} className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-purple-500/20 to-cyan-500/20 flex items-center justify-center flex-shrink-0">
                    <feature.icon className="w-6 h-6 text-purple-400" />
                  </div>
                  <div>
                    <div className="font-semibold text-white mb-1">{feature.title}</div>
                    <div className="text-sm text-gray-400">{feature.description}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right: Signup Card */}
          <div>
            <Card className="border-2 border-purple-500/20 bg-black/40 backdrop-blur-xl">
              <CardContent className="pt-8 pb-8">
                <div className="text-center mb-8">
                  <h2 className="text-3xl font-bold mb-3">Get Started</h2>
                  <p className="text-gray-400">
                    Create your account and incorporate your company today
                  </p>
                </div>

                {/* Sign up with Privy */}
                <Button
                  variant="primary"
                  size="lg"
                  className="w-full mb-4"
                  onClick={login}
                  disabled={!isReady}
                >
                  Sign Up with Email or Wallet
                  <ArrowRight className="w-5 h-5 ml-2" />
                </Button>

                <div className="text-center text-sm text-gray-500 mb-6">
                  Sign up with email, Google, wallet, or social
                </div>

                {/* Value Props */}
                <div className="border-t border-white/10 pt-6">
                  <div className="grid grid-cols-3 gap-4 text-center">
                    <div>
                      <div className="text-2xl font-bold text-purple-400">80%</div>
                      <div className="text-xs text-gray-500">Time Saved</div>
                    </div>
                    <div>
                      <div className="text-2xl font-bold text-cyan-400">$10K+</div>
                      <div className="text-xs text-gray-500">Legal Costs Saved</div>
                    </div>
                    <div>
                      <div className="text-2xl font-bold text-green-400">5 mins</div>
                      <div className="text-xs text-gray-500">Incorporation</div>
                    </div>
                  </div>

                  {/* AI Automation Benefits */}
                  <div className="mt-6 space-y-2">
                    <div className="flex items-start gap-2 text-xs text-gray-400">
                      <div className="w-3 h-3 mt-0.5 flex-shrink-0 rounded-full bg-gradient-to-br from-purple-500 to-cyan-500" />
                      <span>AI automates contract generation, compliance checks, and legal reviews</span>
                    </div>
                    <div className="flex items-start gap-2 text-xs text-gray-400">
                      <div className="w-3 h-3 mt-0.5 flex-shrink-0 rounded-full bg-gradient-to-br from-purple-500 to-cyan-500" />
                      <span>Save thousands on legal fees with automated document creation</span>
                    </div>
                    <div className="flex items-start gap-2 text-xs text-gray-400">
                      <div className="w-3 h-3 mt-0.5 flex-shrink-0 rounded-full bg-gradient-to-br from-purple-500 to-cyan-500" />
                      <span>AI CFO + COO handle treasury, payroll, invoicing, and legal — reporting directly to you</span>
                    </div>
                  </div>
                </div>

                <div className="text-center text-xs text-gray-500 mt-6 pt-6 border-t border-white/10">
                  By signing up, you agree to our{' '}
                  <a href="https://pagga.io/terms" target="_blank" rel="noopener noreferrer" className="text-purple-400 hover:text-purple-300 transition-colors">
                    Terms of Service
                  </a>{' '}
                  and{' '}
                  <a href="https://pagga.io/privacy" target="_blank" rel="noopener noreferrer" className="text-purple-400 hover:text-purple-300 transition-colors">
                    Privacy Policy
                  </a>
                </div>
              </CardContent>
            </Card>

            {/* Already have account */}
            <div className="text-center mt-6 text-sm text-gray-400">
              Already have an account?{' '}
              <button
                onClick={login}
                className="text-purple-400 hover:text-purple-300 font-medium transition-colors"
              >
                Sign in
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Testimonials */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 border-t border-white/10">
        <div className="text-center mb-12">
          <h3 className="text-3xl font-bold mb-4">Trusted by Founders</h3>
          <p className="text-gray-400">Join hundreds of crypto companies building on Pagga</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {[
            {
              quote: "Pagga made incorporation painless. From idea to Delaware C-Corp in 5 minutes.",
              author: "Sarah Chen",
              role: "CEO, DeFi Protocol",
            },
            {
              quote: "The e-signature flow is seamless. Closed our SAFE round in hours, not weeks.",
              author: "Marcus Rodriguez",
              role: "Founder, Web3 Startup",
            },
            {
              quote: "Finally, a platform that understands crypto companies. Can't wait for the AI agents.",
              author: "Alex Kim",
              role: "CTO, DAO Tooling",
            },
          ].map((testimonial, index) => (
            <Card key={index} className="bg-white/5">
              <CardContent className="pt-6">
                <div className="text-gray-300 mb-4 italic">"{testimonial.quote}"</div>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-500 to-cyan-500" />
                  <div>
                    <div className="font-medium text-white">{testimonial.author}</div>
                    <div className="text-sm text-gray-400">{testimonial.role}</div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Footer */}
      <footer className="border-t border-white/10 bg-black/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            <div>
              <h4 className="font-semibold mb-4">Product</h4>
              <ul className="space-y-2 text-sm text-gray-400">
                <li><a href="https://pagga.io/incorporation" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">Incorporation</a></li>
                <li><a href="https://pagga.io/legal" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">Legal Agreements</a></li>
                <li><a href="https://pagga.io/banking" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">Banking</a></li>
                <li><a href="https://pagga.io/payroll" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">Payroll</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-4">Resources</h4>
              <ul className="space-y-2 text-sm text-gray-400">
                <li><a href="https://docs.pagga.io" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">Documentation</a></li>
                <li><a href="https://pagga.io/api" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">API</a></li>
                <li><a href="https://pagga.io/blog" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">Blog</a></li>
                <li><a href="https://pagga.io/help" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">Help Center</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-4">Company</h4>
              <ul className="space-y-2 text-sm text-gray-400">
                <li><a href="https://pagga.io/about" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">About</a></li>
                <li><a href="https://pagga.io/careers" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">Careers</a></li>
                <li><a href="https://pagga.io/privacy" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">Privacy</a></li>
                <li><a href="https://pagga.io/terms" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">Terms</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-4">Connect</h4>
              <ul className="space-y-2 text-sm text-gray-400">
                <li><a href="https://twitter.com/paggahq" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">Twitter</a></li>
                <li><a href="https://discord.gg/pagga" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">Discord</a></li>
                <li><a href="https://linkedin.com/company/pagga" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">LinkedIn</a></li>
                <li><a href="mailto:hello@pagga.io" className="hover:text-white transition-colors">Email</a></li>
              </ul>
            </div>
          </div>
          <div className="border-t border-white/10 mt-8 pt-8 text-center text-sm text-gray-500">
            © 2026 Pagga. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
}
