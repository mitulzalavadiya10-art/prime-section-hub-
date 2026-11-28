import type { MetaFunction } from "react-router";

export const meta: MetaFunction = () => {
  return [
    { title: "Privacy Policy - Prime Section Hub" },
    { name: "description", content: "Privacy Policy and data practices for the Prime Section Hub Shopify Application." },
  ];
};

export default function PrivacyPolicy() {
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="pv">
        <header className="pv-header">
          <div className="pv-container pv-header-flex">
            <div className="pv-brand">
              <span className="pv-brand-dot" />
              <span className="pv-brand-text">Prime Section Hub</span>
            </div>
            <a href="mailto:mitulzalavadiya10@gmail.com" className="pv-support-btn">
               Support
            </a>
          </div>
        </header>

        <main className="pv-container pv-main">
          <div className="pv-hero">
            <span className="pv-badge"> Privacy & Transparency</span>
            <h1 className="pv-title">Privacy Policy</h1>
            <p className="pv-subtitle">
              Last updated: June 2, 2026. We are committed to securing your shop's data and keeping your storefront running at blazing-fast speeds.
            </p>
          </div>

          <div className="pv-grid">
            <aside className="pv-sidebar">
              <nav className="pv-toc">
                <a href="#introduction" className="pv-toc-link">1. Introduction</a>
                <a href="#data-collection" className="pv-toc-link">2. Information We Collect</a>
                <a href="#data-usage" className="pv-toc-link">3. How We Use Your Data</a>
                <a href="#storefront-performance" className="pv-toc-link">4. Speed & Performance</a>
                <a href="#gdpr-compliance" className="pv-toc-link">5. GDPR & CCPA Compliance</a>
                <a href="#data-retention" className="pv-toc-link">6. Retention & Uninstallation</a>
                <a href="#security" className="pv-toc-link">7. Data Security</a>
                <a href="#contact" className="pv-toc-link">8. Contact Us</a>
              </nav>
            </aside>

            <article className="pv-content">
              {/* Section 1 */}
              <section id="introduction" className="pv-section">
                <h2>1. Introduction</h2>
                <p>
                  Welcome to <strong>Prime Section Hub</strong> ("we", "our", "us"), operated by <strong>Mitul Zalavadiya</strong>. We specialize in providing high-converting, performance-optimized Online Store 2.0 liquid theme sections directly inside your Shopify theme.
                </p>
                <p>
                  This Privacy Policy describes how we collect, use, and share information when you install and use the Prime Section Hub app in connection with your Shopify-supported store.
                </p>
              </section>

              <hr className="pv-divider" />

              {/* Section 2 */}
              <section id="data-collection" className="pv-section">
                <h2>2. Information We Collect</h2>
                <p>
                  To provide our services and install Liquid sections into your store's theme, we collect and store only the minimal technical data required. 
                </p>
                <div className="pv-alert pv-alert-info">
                  <strong> Zero Customer PII:</strong> Prime Section Hub does not collect, access, or store any Personally Identifiable Information (PII) or purchase history of your customers. We never read customer checkout information.
                </div>
                <h3>Data we do collect includes:</h3>
                <ul>
                  <li><strong>Shop Metadata:</strong> Your Shopify shop domain (e.g., <code>your-store.myshopify.com</code>) and store name.</li>
                  <li><strong>Theme Access:</strong> Shopify API access tokens to safely inject Liquid theme sections into your Online Store 2.0 active theme.</li>
                  <li><strong>App Configuration State:</strong> Records of which specific theme sections you have bookmarked, saved, or installed.</li>
                  <li><strong>Subscription Data:</strong> Your active recurring subscription plan tier (Free, Starter, Growth, or All Access) and related transaction identifiers provided securely by Shopify's Billing API.</li>
                </ul>
              </section>

              <hr className="pv-divider" />

              {/* Section 3 */}
              <section id="data-usage" className="pv-section">
                <h2>3. How We Use Your Data</h2>
                <p>We use the collected store metadata exclusively to drive app features and deliver support:</p>
                <ul>
                  <li><strong>Code Injection:</strong> To upload raw Liquid code files dynamically into your theme assets.</li>
                  <li><strong>Section Management:</strong> To toggle the visibility of specific custom sections using native Shopify App Installation metafields.</li>
                  <li><strong>Billing Authentication:</strong> To activate, process, or cancel subscriptions through Shopify's secure merchant payment API.</li>
                  <li><strong>Support & Upgrades:</strong> To respond to your direct feature requests or customize sections according to your preferences.</li>
                </ul>
              </section>

              <hr className="pv-divider" />

              {/* Section 4 */}
              <section id="storefront-performance" className="pv-section">
                <h2>4. Speed & Performance Guarantee</h2>
                <p>
                  Unlike legacy page builder apps that load massive external JavaScript wrappers, Prime Section Hub code is written as pure, native Liquid blocks.
                </p>
                <p>
                  Because of this architecture, our sections execute entirely on Shopify's lightning-fast servers before reaching the browser. Prime Section Hub does not inject tracking pixels, analytical scripts, or external libraries that could degrade your PageSpeed scores or storefront conversions.
                </p>
              </section>

              <hr className="pv-divider" />

              {/* Section 5 */}
              <section id="gdpr-compliance" className="pv-section">
                <h2>5. GDPR & CCPA Compliance</h2>
                <p>
                  We comply strictly with European and global data protection guidelines. Even though we do not store customer personal data, we strictly respect all GDPR mandates:
                </p>
                <ul>
                  <li><strong>Right of Erasure:</strong> Upon request, or automatically upon uninstallation, all store parameters, database rows, and sessions are immediately flagged for deletion.</li>
                  <li><strong>GDPR Webhooks:</strong> We fully support Shopify's mandatory GDPR compliance endpoints: <code>SHOP_REDACT</code>, <code>CUSTOMERS_REDACT</code>, and <code>CUSTOMERS_DATA_REQUEST</code>.</li>
                </ul>
              </section>

              <hr className="pv-divider" />

              {/* Section 6 */}
              <section id="data-retention" className="pv-section">
                <h2>6. Retention & Uninstallation</h2>
                <p>
                  When you uninstall Prime Section Hub, we cleanly remove all traces of premium sections from your theme. 
                </p>
                <p>
                  Within <strong>48 hours</strong> of uninstallation, our system triggers an automated database deletion that permanently erases your shop session, subscription history, metadata, and configurations.
                </p>
              </section>

              <hr className="pv-divider" />

              {/* Section 7 */}
              <section id="security" className="pv-section">
                <h2>7. Data Security</h2>
                <p>
                  Your store credentials and technical data are protected using state-of-the-art encryption protocols (AES-256 and SSL/TLS) both in transit and at rest. Access to backend databases is strictly restricted to senior developers and monitored in real-time.
                </p>
              </section>

              <hr className="pv-divider" />

              {/* Section 8 */}
              <section id="contact" className="pv-section">
                <h2>8. Contact Us</h2>
                <p>
                  If you have any questions about this Privacy Policy, your store data, or would like to request data deletion, please contact us at:
                </p>
                <div className="pv-contact-box">
                  <span className="pv-contact-icon"></span>
                  <div>
                    <div className="pv-contact-label">Preferred Support Channel:</div>
                    <a href="mailto:mitulzalavadiya10@gmail.com" className="pv-contact-email">
                      mitulzalavadiya10@gmail.com
                    </a>
                  </div>
                </div>
              </section>
            </article>
          </div>
        </main>

        <footer className="pv-footer">
          <div className="pv-container pv-footer-flex">
            <div>© 2026 Prime Section Hub (Mitul Zalavadiya). All rights reserved. Built for Shopify Online Store 2.0.</div>
            <div className="pv-footer-links">
              <a href="mailto:mitulzalavadiya10@gmail.com">Contact Support</a>
            </div>
          </div>
        </footer>
      </div>
    </>
  );
}

const CSS = `
*, *::before, *::after {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

.pv {
  background: #f7f9f6;
  color: #1a301a;
  line-height: 1.6;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.pv-container {
  width: 100%;
  max-width: 1100px;
  margin: 0 auto;
  padding: 0 24px;
}

/* HEADER */
.pv-header {
  background: rgba(255, 255, 255, 0.85);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border-bottom: 1px solid rgba(45, 122, 45, 0.12);
  position: sticky;
  top: 0;
  z-index: 100;
  padding: 16px 0;
}

.pv-header-flex {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.pv-brand {
  display: flex;
  align-items: center;
  gap: 10px;
}

.pv-brand-dot {
  width: 12px;
  height: 12px;
  background: linear-gradient(135deg, #2d7a2d, #4caf50);
  border-radius: 50%;
  box-shadow: 0 0 10px rgba(76, 175, 80, 0.5);
}

.pv-brand-text {
  font-size: 20px;
  font-weight: 800;
  letter-spacing: -0.5px;
  color: #142a14;
}

.pv-support-btn {
  text-decoration: none;
  background: #eaf5eb;
  color: #2d7a2d;
  font-size: 13px;
  font-weight: 700;
  padding: 8px 16px;
  border-radius: 999px;
  border: 1px solid rgba(76, 175, 80, 0.2);
  transition: all 0.2s ease;
}

.pv-support-btn:hover {
  background: #2d7a2d;
  color: #fff;
  border-color: #2d7a2d;
}

/* HERO */
.pv-hero {
  text-align: center;
  padding: 64px 0 44px;
}

.pv-badge {
  display: inline-block;
  background: rgba(45, 122, 45, 0.08);
  color: #2d7a2d;
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 1px;
  padding: 6px 16px;
  border-radius: 999px;
  margin-bottom: 16px;
}

.pv-title {
  font-size: 42px;
  font-weight: 800;
  letter-spacing: -1.5px;
  color: #0d200d;
  line-height: 1.1;
  margin-bottom: 14px;
}

.pv-subtitle {
  font-size: 16px;
  color: #4b614b;
  max-width: 680px;
  margin: 0 auto;
  line-height: 1.6;
}

/* LAYOUT GRID */
.pv-grid {
  display: grid;
  grid-template-columns: 260px 1fr;
  gap: 48px;
  margin-bottom: 80px;
  align-items: start;
}

@media (max-width: 768px) {
  .pv-grid {
    grid-template-columns: 1fr;
    gap: 32px;
  }
  .pv-sidebar {
    display: none;
  }
}

/* SIDEBAR TOC */
.pv-sidebar {
  position: sticky;
  top: 100px;
}

.pv-toc {
  display: flex;
  flex-direction: column;
  gap: 8px;
  background: #fff;
  padding: 24px;
  border-radius: 20px;
  border: 1px solid rgba(45, 122, 45, 0.08);
}

.pv-toc-link {
  text-decoration: none;
  font-size: 14px;
  font-weight: 600;
  color: #4b614b;
  padding: 6px 10px;
  border-radius: 8px;
  transition: all 0.15s ease;
}

.pv-toc-link:hover {
  background: rgba(45, 122, 45, 0.05);
  color: #2d7a2d;
  padding-left: 14px;
}

/* CONTENT AREA */
.pv-content {
  background: #fff;
  border-radius: 24px;
  border: 1px solid rgba(45, 122, 45, 0.08);
  padding: 44px 40px;
  box-shadow: 0 4px 30px rgba(0, 0, 0, 0.02);
}

@media (max-width: 480px) {
  .pv-content {
    padding: 24px 18px;
  }
}

.pv-section {
  scroll-margin-top: 100px;
}

.pv-section h2 {
  font-size: 22px;
  font-weight: 800;
  letter-spacing: -0.5px;
  color: #0d200d;
  margin-bottom: 16px;
}

.pv-section h3 {
  font-size: 16px;
  font-weight: 700;
  color: #1a301a;
  margin: 22px 0 12px;
}

.pv-section p {
  font-size: 14.5px;
  color: #4b5e4b;
  line-height: 1.75;
  margin-bottom: 18px;
}

.pv-section ul {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 20px;
}

.pv-section ul li {
  font-size: 14px;
  color: #4b5e4b;
  display: flex;
  align-items: flex-start;
  gap: 10px;
  line-height: 1.65;
}

.pv-section ul li::before {
  content: "";
  color: #2d7a2d;
  font-weight: 800;
  flex-shrink: 0;
  margin-top: 1px;
}

.pv-section code {
  background: #f0f4f0;
  color: #2d7a2d;
  padding: 2px 6px;
  border-radius: 6px;
  font-size: 13px;
  font-family: monospace;
}

.pv-divider {
  border: none;
  height: 1px;
  background: rgba(45, 122, 45, 0.08);
  margin: 32px 0;
}

/* ALERTS */
.pv-alert {
  padding: 16px 20px;
  border-radius: 14px;
  font-size: 14px;
  margin-bottom: 22px;
  line-height: 1.6;
}

.pv-alert-info {
  background: rgba(76, 175, 80, 0.06);
  border: 1px solid rgba(76, 175, 80, 0.2);
  color: #2e692e;
}

/* CONTACT BOX */
.pv-contact-box {
  background: #f4f8f4;
  border: 1px solid rgba(76, 175, 80, 0.15);
  border-radius: 16px;
  padding: 20px 24px;
  display: flex;
  align-items: center;
  gap: 16px;
  margin-top: 16px;
}

.pv-contact-icon {
  font-size: 32px;
  flex-shrink: 0;
}

.pv-contact-label {
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
  color: #5b725b;
  letter-spacing: 0.5px;
}

.pv-contact-email {
  font-size: 16px;
  font-weight: 700;
  color: #2d7a2d;
  text-decoration: none;
}

.pv-contact-email:hover {
  text-decoration: underline;
}

/* FOOTER */
.pv-footer {
  background: #fff;
  border-top: 1px solid rgba(45, 122, 45, 0.08);
  padding: 24px 0;
  margin-top: auto;
  font-size: 12px;
  color: #7b8e7b;
}

.pv-footer-flex {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}

.pv-footer-links a {
  color: #2d7a2d;
  text-decoration: none;
  font-weight: 600;
}

.pv-footer-links a:hover {
  text-decoration: underline;
}
`;
