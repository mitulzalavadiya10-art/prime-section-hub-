import type { MetaFunction } from "react-router";

export const meta: MetaFunction = () => {
  return [
    { title: "Terms of Service - Prime Section Hub" },
    { name: "description", content: "Terms of Service and usage license for the Prime Section Hub Shopify Application." },
  ];
};

export default function TermsOfService() {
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
            <span className="pv-badge">Legal & Licensing</span>
            <h1 className="pv-title">Terms of Service</h1>
            <p className="pv-subtitle">
              Last updated: November 24, 2026. Please read these terms carefully before installing or using our theme sections and services.
            </p>
          </div>

          <div className="pv-grid">
            <aside className="pv-sidebar">
              <nav className="pv-toc">
                <a href="#acceptance" className="pv-toc-link">1. Agreement & Acceptance</a>
                <a href="#license" className="pv-toc-link">2. Service & License Grant</a>
                <a href="#intellectual-property" className="pv-toc-link">3. Intellectual Property</a>
                <a href="#billing" className="pv-toc-link">4. Shopify Billing & Charges</a>
                <a href="#performance" className="pv-toc-link">5. Storefront Performance</a>
                <a href="#uninstallation" className="pv-toc-link">6. Cancellation & Refunds</a>
                <a href="#liability" className="pv-toc-link">7. Limitation of Liability</a>
                <a href="#contact" className="pv-toc-link">8. Contact Us</a>
              </nav>
            </aside>

            <article className="pv-content">
              {/* Section 1 */}
              <section id="acceptance" className="pv-section">
                <h2>1. Agreement & Acceptance of Terms</h2>
                <p>
                  By installing, accessing, or using <strong>Prime Section Hub</strong> ("the App", "we", "our", "us") from the Shopify App Store or inside your Shopify Admin, you agree to be legally bound by these Terms of Service and our Privacy Policy.
                </p>
                <p>
                  If you do not agree to these terms, you must not install the App, or you must immediately uninstall the App from your Shopify store.
                </p>
              </section>

              <hr className="pv-divider" />

              {/* Section 2 */}
              <section id="license" className="pv-section">
                <h2>2. Service Description & License Grant</h2>
                <p>
                  Prime Section Hub is an embedded Shopify application providing merchants with pre-built, conversion-optimized Online Store 2.0 Liquid theme sections, homepage templates, and AI layout utilities.
                </p>
                <div className="pv-alert pv-alert-info">
                  <strong>Single Store License:</strong> Each installation grants a non-exclusive, non-transferable, revocable license to use installed theme sections exclusively on the verified Shopify store domain where the App is active.
                </div>
                <h3>License Tiers:</h3>
                <ul>
                  <li><strong>Free Tier:</strong> Free theme sections are accessible to all verified stores at no cost without time limits.</li>
                  <li><strong>Paid Tiers & Free Trial:</strong> Growth, Starter, and All-Access tiers grant access to premium sections, templates, and priority features during an active subscription or verified trial.</li>
                  <li><strong>One-Time Section Unlocks:</strong> Purchased individual sections remain available for the duration of the installation on that store.</li>
                </ul>
              </section>

              <hr className="pv-divider" />

              {/* Section 3 */}
              <section id="intellectual-property" className="pv-section">
                <h2>3. Intellectual Property & Permitted Use</h2>
                <p>
                  All Liquid code, CSS stylesheets, JavaScript files, component designs, template layouts, and branding provided by Prime Section Hub are the exclusive proprietary property of Mitul Zalavadiya / Prime Section Hub.
                </p>
                <h3>Permitted Usage:</h3>
                <ul>
                  <li>You may customize colors, typography, layout settings, text copy, images, and content directly via the Shopify Theme Customizer for your store's commercial operations.</li>
                </ul>
                <h3>Strictly Prohibited:</h3>
                <ul>
                  <li>You MAY NOT resell, sub-license, extract, bundle, or redistribute our Liquid code or assets to third parties, digital marketplaces, or unauthorized Shopify stores.</li>
                  <li>You MAY NOT reverse-engineer or clone our section catalog for competing distribution platforms.</li>
                </ul>
              </section>

              <hr className="pv-divider" />

              {/* Section 4 */}
              <section id="billing" className="pv-section">
                <h2>4. Shopify Billing & Invoicing</h2>
                <p>
                  All financial transactions, recurring monthly subscriptions, and one-time purchases are processed securely and transparently through Shopify's official Billing API.
                </p>
                <ul>
                  <li>All charges appear directly on your official monthly Shopify subscription invoice.</li>
                  <li>We never request, store, or process your credit card or payment card details directly.</li>
                  <li>Free trials seamlessly transition to the chosen plan at the end of the promotional period unless cancelled prior to trial expiry.</li>
                </ul>
              </section>

              <hr className="pv-divider" />

              {/* Section 5 */}
              <section id="performance" className="pv-section">
                <h2>5. Storefront Performance & Theme Compatibility</h2>
                <p>
                  All sections in Prime Section Hub are engineered according to strict Online Store 2.0 theme isolation standards. We guarantee zero global CSS body overrides, zero layout bleed, and clean event listener destruction.
                </p>
                <p>
                  Merchants are responsible for ensuring that third-party JavaScript tracking scripts, apps, or conflicting legacy theme modifications do not disrupt storefront rendering.
                </p>
              </section>

              <hr className="pv-divider" />

              {/* Section 6 */}
              <section id="uninstallation" className="pv-section">
                <h2>6. Uninstallation, Cancellation & Refunds</h2>
                <p>
                  You can cancel your subscription and discontinue use of the App at any time by uninstalling Prime Section Hub from your <strong>Shopify Admin &rarr; Apps</strong> menu.
                </p>
                <ul>
                  <li>Recurring billing immediately halts upon uninstallation through Shopify's automated app lifecycle webhooks.</li>
                  <li>Refund requests for subscriptions or purchases are subject to Shopify's standard App Store Billing policies.</li>
                </ul>
              </section>

              <hr className="pv-divider" />

              {/* Section 7 */}
              <section id="liability" className="pv-section">
                <h2>7. Limitation of Liability</h2>
                <p>
                  The App and all sections are provided on an "as is" and "as available" basis. To the maximum extent permitted by applicable law, Prime Section Hub and its developer (Mitul Zalavadiya) shall not be liable for any indirect, incidental, special, or consequential damages resulting from store downtime or conflicts caused by third-party modifications.
                </p>
              </section>

              <hr className="pv-divider" />

              {/* Section 8 */}
              <section id="contact" className="pv-section">
                <h2>8. Contact & Merchant Support</h2>
                <p>
                  If you have questions regarding these Terms of Service or require assistance with theme sections, please reach out to our engineering support team:
                </p>
                <div className="pv-contact-box">
                  <span className="pv-contact-icon">✉️</span>
                  <div>
                    <div className="pv-contact-label">Email Support</div>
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
            <div>&copy; {new Date().getFullYear()} Prime Section Hub (Mitul Zalavadiya). All rights reserved.</div>
            <div className="pv-footer-links">
              <a href="/privacy">Privacy Policy</a> &bull; <a href="/terms">Terms of Service</a> &bull;{" "}
              <a href="mailto:mitulzalavadiya10@gmail.com">Support</a>
            </div>
          </div>
        </footer>
      </div>
    </>
  );
}

const CSS = `
/* CSS RESET & VARS */
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
  background-color: #f7f9f7;
  color: #1a2e1a;
  line-height: 1.6;
  -webkit-font-smoothing: antialiased;
}

.pv {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.pv-container {
  max-width: 1140px;
  margin: 0 auto;
  padding: 0 24px;
  width: 100%;
}

/* HEADER */
.pv-header {
  background: #ffffff;
  border-bottom: 1px solid rgba(45, 122, 45, 0.08);
  padding: 16px 0;
  position: sticky;
  top: 0;
  z-index: 100;
  backdrop-filter: blur(8px);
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
  background: #2d7a2d;
  border-radius: 50%;
  display: inline-block;
  box-shadow: 0 0 10px rgba(45, 122, 45, 0.4);
}

.pv-brand-text {
  font-size: 18px;
  font-weight: 800;
  letter-spacing: -0.5px;
  color: #0d200d;
}

.pv-support-btn {
  background: #2d7a2d;
  color: #fff;
  text-decoration: none;
  font-size: 13px;
  font-weight: 600;
  padding: 8px 16px;
  border-radius: 10px;
  transition: all 0.2s ease;
  display: flex;
  align-items: center;
  gap: 6px;
}

.pv-support-btn:hover {
  background: #236023;
  transform: translateY(-1px);
}

/* HERO */
.pv-hero {
  padding: 60px 0 40px;
  text-align: center;
  max-width: 720px;
  margin: 0 auto;
}

.pv-badge {
  display: inline-block;
  background: rgba(45, 122, 45, 0.08);
  color: #2d7a2d;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.5px;
  text-transform: uppercase;
  padding: 6px 14px;
  border-radius: 20px;
  margin-bottom: 16px;
}

.pv-title {
  font-size: 40px;
  font-weight: 900;
  letter-spacing: -1px;
  color: #0d200d;
  margin-bottom: 16px;
}

.pv-subtitle {
  font-size: 16px;
  color: #4b614b;
  line-height: 1.6;
}

/* GRID LAYOUT */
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
  content: "✓";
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
