import nodemailer from "nodemailer";
import { Resend } from "resend";

const apiKey = process.env.RESEND_API_KEY;
const resend = apiKey ? new Resend(apiKey) : null;

const gmailUser = process.env.GMAIL_USER;
const gmailPass = process.env.GMAIL_PASS;

const transporter = (gmailUser && gmailPass) ? nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: gmailUser,
    pass: gmailPass,
  },
}) : null;

interface EmailOptions {
  email: string;
  ownerName: string;
  shopName: string;
}

export async function sendUninstallEmail({ email, ownerName, shopName }: EmailOptions) {
  const subject = "Got a second?";
  const displayName = ownerName.trim() || "there";

  const htmlContent = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 550px; margin: 0 auto; padding: 24px; color: #333333; line-height: 1.6; border: 1px solid #f0f0f0; border-radius: 8px; background-color: #ffffff;">
      <div style="text-align: left; margin-bottom: 24px; border-bottom: 1px solid #f0f0f0; padding-bottom: 16px;">
        <span style="font-size: 22px; font-weight: 800; color: #111111; letter-spacing: -0.5px;">Prime Section Hub</span>
      </div>
      
      <p style="font-size: 15px; margin-bottom: 16px;">Hey ${displayName},</p>
      
      <p style="font-size: 15px; margin-bottom: 16px;"><strong>Why did you uninstall Prime Section Hub from ${shopName}?</strong></p>
      
      <p style="font-size: 15px; margin-bottom: 16px;">We read every reply personally and take all feedback seriously.</p>
      
      <p style="font-size: 15px; margin-bottom: 16px;">One of the most popular reasons store owners uninstall is...<br />
      <em style="color: #666;">"I don't understand how it works or how to add it to my store."</em></p>
      
      <p style="font-size: 15px; margin-bottom: 24px;">If you felt that way, remember that Prime Section Hub integrates directly into your <strong>Shopify Theme Editor</strong>. Once installed, you can drag, drop, and fully customize your sections (Instagram Reels, FAQ Accordions, Sliders, and more) without editing a single line of code.</p>
      
      <p style="font-size: 15px; color: #555555; margin-bottom: 0;">Talk soon,</p>
      <p style="font-size: 15px; font-weight: 700; color: #111111; margin-top: 4px; margin-bottom: 0;">Prime Section Hub Team</p>
      <p style="font-size: 13px; color: #888888; margin-top: 2px; margin-bottom: 24px;">Mitul Zalavadiya • Support, Prime Section Hub</p>
      
      <!-- Review & Re-install Section -->
      <div style="background-color: #f9f9f9; border: 1px solid #ededed; border-radius: 8px; padding: 24px; text-align: center; margin-bottom: 30px;">
        <div style="color: #ffcc00; font-size: 20px; margin-bottom: 12px; letter-spacing: 2px;">★ ★ ★ ★ ★</div>
        <p style="font-style: italic; font-size: 14px; color: #444444; line-height: 1.6; margin: 0 0 16px 0; text-align: left; padding: 0 10px;">
          "Cannot recommend Prime Section Hub enough - It has made such an impact on the conversion rate and overall look and professionalism of my website. As a small business without a budget to hire developers, Prime Section Hub allows me to update and make improvements to my website really quickly and easily. I find the sections very easy to install and customer support is excellent."
        </p>
        <p style="font-size: 13px; font-weight: bold; color: #333333; margin: 0 0 20px 0; text-align: left; padding: 0 10px;">
          — Verified Shopify Merchant
        </p>
        
        <a href="https://apps.shopify.com/prime-section-hub" style="display: inline-block; background-color: #000000; color: #ffffff; text-decoration: none; padding: 12px 24px; font-size: 14px; font-weight: 600; border-radius: 4px;">
          Re-Install Prime Section Hub &rarr;
        </a>
      </div>
      
      <hr style="border: 0; border-top: 1px solid #eaeaea; margin: 24px 0 20px 0;" />
      
      <!-- About Prime Section Hub Footer -->
      <div style="font-size: 11px; color: #888888; line-height: 1.5; text-align: left;">
        <strong style="color: #555555; display: block; margin-bottom: 6px;">About Prime Section Hub</strong>
        We built Prime Section Hub to help Shopify merchants customize their storefronts without the hassle of buying expensive new themes, learning complex page builders, or hiring expensive developers. Our library offers premium, conversion-boosting sections (including Instagram feeds, sliders, and badges) that are fully editable within your Shopify Theme Customizer.
      </div>
    </div>
  `;

  if (transporter) {
    try {
      const info = await transporter.sendMail({
        from: `"Prime Section Hub Support" <${gmailUser}>`,
        to: email,
        subject: subject,
        html: htmlContent,
      });
      return { success: true, data: info };
    } catch (err: any) {
      console.error("[Email Service] Failed to send uninstall email via Gmail SMTP:", err);
      return { success: false, error: err?.message || err };
    }
  }

  if (!resend) {
    return { success: false, error: "No email service configured" };
  }

  const fromEmail = process.env.RESEND_FROM_EMAIL || "onboarding@resend.dev";
  const isSandbox = fromEmail === "onboarding@resend.dev";
  const recipient = isSandbox ? "mitulzalavadiya10@gmail.com" : email;

  try {
    const { data, error } = await resend.emails.send({
      from: fromEmail,
      to: [recipient],
      subject: subject,
      html: htmlContent,
    });

    if (error) {
      console.error("[Email Service] Failed to send uninstall email via Resend:", error);
      return { success: false, error };
    }

    return { success: true, data };
  } catch (err: any) {
    console.error("[Email Service] Exception occurred while sending email:", err);
    return { success: false, error: err?.message || err };
  }
}

interface CustomRequestEmailOptions {
  shop: string;
  merchantEmail?: string;
  reqName: string;
  reqDesc: string;
  reqRef?: string;
  imageUrl?: string;
  isAsset?: boolean;
}

export async function sendCustomRequestEmail({
  shop,
  merchantEmail,
  reqName,
  reqDesc,
  reqRef,
  imageUrl,
  isAsset = false,
}: CustomRequestEmailOptions) {
  const subject = isAsset
    ? `Prime Section Hub - New Custom Images/Assets Request from ${shop} ️`
    : `Prime Section Hub - New Custom Section Request from ${shop} `;
  
  const directImageUrl = imageUrl ? (imageUrl.includes("tmpfiles.org") ? imageUrl.replace("tmpfiles.org/", "tmpfiles.org/dl/") : imageUrl) : "";
  const headerTitle = isAsset ? "New Custom Images/Assets Request" : "New Custom Section Request";
  const nameLabel = isAsset ? "️ Asset Title / Product Name:" : " Section Name:";
  
  const htmlContent = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; color: #333333; line-height: 1.6; border: 1px solid #f0f0f0; border-radius: 8px; background-color: #ffffff;">
      <h2 style="font-size: 20px; font-weight: 700; color: #111111; margin-top: 0; border-bottom: 1px solid #f0f0f0; padding-bottom: 12px;">${headerTitle}</h2>
      
      <p style="margin-bottom: 16px;"><strong>Store:</strong> ${shop}</p>
      <p style="margin-bottom: 16px;"><strong>Merchant Email:</strong> ${merchantEmail || "Not specified"}</p>
      
      <div style="background-color: #f9f9f9; padding: 16px; border-radius: 6px; margin-bottom: 20px; border: 1px solid #eaeaea;">
        <p style="margin: 0 0 8px 0;"><strong>${nameLabel}</strong></p>
        <p style="margin: 0 0 16px 0; font-size: 15px; color: #111111; font-weight: 600;">${reqName}</p>
        
        <p style="margin: 0 0 8px 0;"><strong> Description:</strong></p>
        <p style="margin: 0 0 16px 0; white-space: pre-wrap; font-size: 14px; color: #333333;">${reqDesc}</p>
        
        ${reqRef ? `
          <p style="margin: 0 0 8px 0;"><strong> Reference URL / Theme:</strong></p>
          <p style="margin: 0 0 16px 0; font-size: 14px; color: #0066cc;"><a href="${reqRef}" style="color: #0066cc; text-decoration: none;">${reqRef}</a></p>
        ` : ""}
        
        ${directImageUrl ? `
          <p style="margin: 0 0 8px 0;"><strong>️ Reference Screenshot:</strong></p>
          <p style="margin: 0;"><img src="${directImageUrl}" alt="Reference Screenshot" style="max-width: 100%; border-radius: 4px; border: 1px solid #ddd;" /></p>
        ` : ""}
      </div>
    </div>
  `;

  const recipient = "mitulzalavadiya10@gmail.com";

  if (transporter) {
    try {
      await transporter.sendMail({
        from: `"Prime Section Hub" <${gmailUser}>`,
        to: recipient,
        replyTo: merchantEmail || undefined,
        subject: subject,
        html: htmlContent,
      });
      return { success: true };
    } catch (err: any) {
      console.error("[Email Service] Failed to send custom request email via Gmail:", err);
      return { success: false, error: err?.message };
    }
  }

  if (!resend) {
    return { success: false, error: "No email service configured" };
  }

  const fromEmail = process.env.RESEND_FROM_EMAIL || "onboarding@resend.dev";
  try {
    const { error } = await resend.emails.send({
      from: fromEmail,
      to: [recipient],
      replyTo: merchantEmail || undefined,
      subject: subject,
      html: htmlContent,
    });

    if (error) {
      console.error("[Email Service] Failed to send custom request email via Resend:", error);
      return { success: false, error };
    }

    return { success: true };
  } catch (err: any) {
    console.error("[Email Service] Exception in sendCustomRequestEmail:", err);
    return { success: false, error: err?.message };
  }
}

export async function sendWelcomeEmail({ email, ownerName, shopName }: EmailOptions) {
  const subject = "Welcome to Prime Section Hub! Let's set up your premium sections ";
  const displayName = ownerName.trim() || "there";

  const htmlContent = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; max-width: 580px; margin: 0 auto; padding: 0; color: #0f172a; line-height: 1.6; border: 1px solid #e2e8f0; border-radius: 16px; background-color: #ffffff; overflow: hidden; box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.05), 0 8px 10px -6px rgba(0, 0, 0, 0.025);">
      
      <!-- Brand Header Banner -->
      <div style="background-color: #09090b; padding: 36px 32px; border-bottom: 3px solid #22c55e; text-align: left;">
        <span style="font-size: 28px; font-weight: 900; color: #ffffff; letter-spacing: -1px; display: inline-block; vertical-align: middle;">Prime Section Hub</span>
        <span style="color: #22c55e; font-size: 10px; font-weight: 800; display: inline-block; vertical-align: middle; border: 1px solid #22c55e; border-radius: 6px; padding: 2px 8px; margin-left: 10px; text-transform: uppercase; letter-spacing: 0.5px;">Theme Sections</span>
        <p style="color: #a1a1aa; font-size: 14px; margin: 8px 0 0 0; padding: 0; font-weight: 400;">Premium Shopify Theme Sections, Supercharged.</p>
      </div>

      <div style="padding: 32px 32px 36px 32px;">
        <p style="font-size: 15px; margin-bottom: 18px; font-weight: 600; color: #09090b;">Hey ${displayName},</p>
        
        <p style="font-size: 15px; margin-bottom: 20px; color: #3f3f46;">Thank you for installing <strong>Prime Section Hub</strong> on <strong>${shopName}</strong>! We are thrilled to help you elevate your store's user experience with our hand-crafted, conversion-optimized Liquid sections.</p>
        
        <p style="font-size: 15px; margin-bottom: 24px; color: #3f3f46;">To help you get started immediately, we have created a quick 3-minute video guide showing you exactly how to add, customize, and publish your new sections:</p>
        
        <!-- Video Button -->
        <div style="text-align: center; margin: 32px 0;">
          <a href="https://youtu.be/2M13L18AugI?si=emF3jncUwNMN-a4C" style="display: inline-block; background-color: #09090b; color: #ffffff; text-decoration: none; padding: 15px 36px; font-size: 14.5px; font-weight: 700; border-radius: 8px; border: 1px solid #27272a; box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08); text-transform: uppercase; letter-spacing: 0.5px;">
            ▶️ Watch Setup Tutorial Video
          </a>
        </div>
        
        <p style="font-size: 16px; margin-bottom: 18px; font-weight: 800; color: #09090b; border-bottom: 2px solid #e4e4e7; padding-bottom: 8px; letter-spacing: -0.2px;">Quick Setup Guide</p>
        
        <!-- Step 1 -->
        <div style="background-color: #fafafa; border: 1px solid #e4e4e7; border-radius: 10px; padding: 18px; margin-bottom: 14px;">
          <div style="margin-bottom: 6px;">
            <span style="display: inline-block; background-color: #09090b; color: #4ade80; width: 24px; height: 24px; line-height: 24px; text-align: center; border-radius: 6px; font-size: 13px; font-weight: 800; margin-right: 8px; vertical-align: middle;">1</span>
            <span style="font-size: 15px; font-weight: 750; color: #09090b; vertical-align: middle;">Navigate to Themes</span>
          </div>
          <p style="font-size: 13.5px; color: #52525b; margin: 6px 0 0 32px; padding: 0; line-height: 1.5;">From your Shopify admin panel, go to <strong>Online Store</strong> &gt; <strong>Themes</strong>.</p>
        </div>

        <!-- Step 2 -->
        <div style="background-color: #fafafa; border: 1px solid #e4e4e7; border-radius: 10px; padding: 18px; margin-bottom: 14px;">
          <div style="margin-bottom: 6px;">
            <span style="display: inline-block; background-color: #09090b; color: #4ade80; width: 24px; height: 24px; line-height: 24px; text-align: center; border-radius: 6px; font-size: 13px; font-weight: 800; margin-right: 8px; vertical-align: middle;">2</span>
            <span style="font-size: 15px; font-weight: 750; color: #09090b; vertical-align: middle;">Open Customizer</span>
          </div>
          <p style="font-size: 13.5px; color: #52525b; margin: 6px 0 0 32px; padding: 0; line-height: 1.5;">Click the green <strong>Customize</strong> button on your active theme to open the Shopify Theme Editor.</p>
        </div>

        <!-- Step 3 -->
        <div style="background-color: #fafafa; border: 1px solid #e4e4e7; border-radius: 10px; padding: 18px; margin-bottom: 24px;">
          <div style="margin-bottom: 6px;">
            <span style="display: inline-block; background-color: #09090b; color: #4ade80; width: 24px; height: 24px; line-height: 24px; text-align: center; border-radius: 6px; font-size: 13px; font-weight: 800; margin-right: 8px; vertical-align: middle;">3</span>
            <span style="font-size: 15px; font-weight: 750; color: #09090b; vertical-align: middle;">Add Prime Section Hub Elements</span>
          </div>
          <p style="font-size: 13.5px; color: #52525b; margin: 6px 0 0 32px; padding: 0; line-height: 1.5;">Click <strong>Add section</strong> in the left sidebar and search for <strong>Prime Section Hub</strong> to add elements like Shoppable Reels Feed, FAQ Accordions, Before/After Image Slider, and Banners.</p>
        </div>
        
        <p style="font-size: 14.5px; margin-bottom: 28px; color: #3f3f46;">If you have any questions, need custom theme integration help, or want a custom section designed specifically for your store, simply reply directly to this email or contact us at <a href="mailto:mitulzalavadiya10@gmail.com" style="color: #2563eb; text-decoration: underline; font-weight: 600;">mitulzalavadiya10@gmail.com</a>. We're here to help you succeed!</p>
        
        <div style="border-top: 1px solid #e4e4e7; padding-top: 20px; margin-top: 28px;">
          <p style="font-size: 14.5px; color: #52525b; margin: 0; font-weight: 500;">Best regards,</p>
          <p style="font-size: 14.5px; font-weight: 800; color: #09090b; margin-top: 4px; margin-bottom: 0; letter-spacing: -0.2px;">Prime Section Hub Support Team (Mitul Zalavadiya)</p>
        </div>
      </div>
      
    </div>
  `;

  if (transporter) {
    try {
      await transporter.sendMail({
        from: `"Prime Section Hub Support" <${gmailUser}>`,
        to: email,
        replyTo: "mitulzalavadiya10@gmail.com",
        subject: subject,
        html: htmlContent,
      });
      return { success: true };
    } catch (err: any) {
      console.error("[Email Service] Failed to send welcome email via Gmail SMTP:", err);
      return { success: false, error: err?.message || err };
    }
  }

  if (!resend) {
    return { success: false, error: "No email service configured" };
  }

  const fromEmail = process.env.RESEND_FROM_EMAIL || "onboarding@resend.dev";
  const isSandbox = fromEmail === "onboarding@resend.dev";
  const recipient = isSandbox ? "mitulzalavadiya10@gmail.com" : email;

  try {
    const { data, error } = await resend.emails.send({
      from: fromEmail,
      to: [recipient],
      replyTo: "mitulzalavadiya10@gmail.com",
      subject: subject,
      html: htmlContent,
    });

    if (error) {
      console.error("[Email Service] Failed to send welcome email via Resend:", error);
      return { success: false, error };
    }

    return { success: true, data };
  } catch (err: any) {
    console.error("[Email Service] Exception in sendWelcomeEmail:", err);
    return { success: false, error: err?.message || err };
  }
}



