import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'Privacy Policy for MelkaTech (melkaa.com), including cookies and Google AdSense advertising disclosures.',
};

export default function PrivacyPolicyPage() {
  return (
    <main style={{ maxWidth: 880, margin: '0 auto', padding: '48px 20px 80px', lineHeight: 1.8, color: '#1e293b' }}>
      <div style={{ marginBottom: 24 }}>
        <Link href="/" style={{ color: '#0284c7', textDecoration: 'none', fontWeight: 600 }}>
          &larr; Back to MelkaTech Home
        </Link>
      </div>
      <h1 style={{ fontSize: '2.25rem', fontWeight: 800, color: '#0f172a', marginBottom: 8 }}>Privacy Policy</h1>
      <p style={{ color: '#64748b', marginBottom: 32 }}>Last updated: December 5, 2026</p>

      <section style={{ marginBottom: 28 }}>
        <h2 style={{ fontSize: '1.35rem', fontWeight: 700, color: '#0f172a', marginBottom: 10 }}>1. Overview</h2>
        <p>
          MelkaTech (<strong>melkaa.com</strong>) respects your privacy and is committed to protecting the personal
          information you share with us. This Privacy Policy explains what information we collect, how we use it, and
          how third-party services such as Google AdSense operate on our website.
        </p>
      </section>

      <section style={{ marginBottom: 28 }}>
        <h2 style={{ fontSize: '1.35rem', fontWeight: 700, color: '#0f172a', marginBottom: 10 }}>2. Information We Collect</h2>
        <p>
          We may collect information you voluntarily provide through contact forms, newsletter sign-ups, job
          applications, or account registration (such as your name, email address, phone number, and message details).
          We also collect standard server log data such as IP address, browser type, referring pages, and timestamps to
          maintain site security and performance.
        </p>
      </section>

      <section style={{ marginBottom: 28 }}>
        <h2 style={{ fontSize: '1.35rem', fontWeight: 700, color: '#0f172a', marginBottom: 10 }}>
          3. Cookies and Google AdSense Advertising
        </h2>
        <p>
          We use cookies to improve site functionality, remember language preferences, and analyze traffic. Third-party
          vendors, including Google, use cookies to serve ads based on your prior visits to this website or other
          websites.
        </p>
        <p style={{ marginTop: 12 }}>
          Google&apos;s use of advertising cookies enables it and its partners to serve ads to you based on your visit to
          <strong> melkaa.com</strong> and/or other sites on the Internet. You may opt out of personalized advertising by
          visiting{' '}
          <a href="https://www.google.com/settings/ads" target="_blank" rel="noopener noreferrer" style={{ color: '#0284c7' }}>
            Google Ads Settings
          </a>{' '}
          or{' '}
          <a href="https://www.aboutads.info/choices/" target="_blank" rel="noopener noreferrer" style={{ color: '#0284c7' }}>
            www.aboutads.info
          </a>
          .
        </p>
      </section>

      <section style={{ marginBottom: 28 }}>
        <h2 style={{ fontSize: '1.35rem', fontWeight: 700, color: '#0f172a', marginBottom: 10 }}>4. How We Use Information</h2>
        <p>
          Information collected is used solely to respond to inquiries, publish and improve tutorials and technology
          resources, process applications, prevent abuse, and comply with applicable legal obligations. We do not sell
          your personal information to third parties.
        </p>
      </section>

      <section style={{ marginBottom: 28 }}>
        <h2 style={{ fontSize: '1.35rem', fontWeight: 700, color: '#0f172a', marginBottom: 10 }}>5. Contact Us</h2>
        <p>
          If you have any questions about this Privacy Policy or wish to request deletion of your data, please reach out
          through our{' '}
          <Link href="/contact-us/" style={{ color: '#0284c7' }}>
            Contact Us
          </Link>{' '}
          page.
        </p>
      </section>
    </main>
  );
}
