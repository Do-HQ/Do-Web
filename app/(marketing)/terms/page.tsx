import type { Metadata } from "next";
import Link from "next/link";
import { LEGAL, LegalPage } from "@/components/marketing/legal";

export const metadata: Metadata = { title: "Terms of Service", description: "The agreement between you and Squircle." };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Service" lead={`These terms are the agreement between you and ${LEGAL.company} ("we") for using Squircle. By signing in, you agree to them.`}>
      <section>
        <h2>What Squircle is</h2>
        <p>
          Squircle is a workspace where AI agents help with project work and people make the decisions. Agents draft plans, write, and reply in your
          projects. They don&apos;t publish, send, buy or share anything outside your workspace on their own: a person approves those.
        </p>
      </section>
      <section>
        <h2>Your account</h2>
        <ul>
          <li>You sign in with a one-time code sent to your email, or with a provider you connect. Keep access to that email secure.</li>
          <li>You must be old enough to agree to these terms where you live, and the information you give us must be accurate.</li>
          <li>If you sign up with a work email, your organization may control the workspace you join.</li>
        </ul>
      </section>
      <section>
        <h2>Workspaces and roles</h2>
        <p>
          A workspace belongs to the organization that created it. Admins decide who joins, what agents may do without asking, and can remove members
          or delete the workspace. Members work on projects; guests only see what&apos;s shared with them.
        </p>
      </section>
      <section>
        <h2>Your content</h2>
        <p>
          You own what you and your team put into Squircle: projects, tasks, messages, files and anything agents produce for you. You give us permission
          to store, process and display it only to run Squircle for you, including sending it to the AI model that powers your agents. We don&apos;t use your
          content to train AI models.
        </p>
      </section>
      <section>
        <h2>AI output</h2>
        <p>
          Agents can be wrong. Check what they produce before you rely on it or share it, especially anything legal, financial, medical or
          safety-related. You&apos;re responsible for what you choose to publish, send or act on.
        </p>
      </section>
      <section>
        <h2>Fair use</h2>
        <p>Don&apos;t use Squircle to:</p>
        <ul>
          <li>break the law or anyone else&apos;s rights, including uploading content you don&apos;t have the right to share;</li>
          <li>harass people, or create spam, malware or deceptive content;</li>
          <li>try to get into accounts or data that aren&apos;t yours, or test, overload or work around our security;</li>
          <li>copy or resell Squircle, or use it to build a competing product.</li>
        </ul>
        <p>We may suspend accounts that do, and we&apos;ll tell you why unless the law or safety stops us.</p>
      </section>
      <section>
        <h2>Plans and payment</h2>
        <p>
          Squircle is in early access and is free for now. Before we start charging, we&apos;ll tell workspace admins the price and give them time to
          decide. Nothing is charged without that.
        </p>
      </section>
      <section>
        <h2>Leaving</h2>
        <p>
          You can leave a workspace or stop using Squircle at any time. Admins can delete a workspace, which deletes its projects, files and messages.
          We may end the service with at least 30 days&apos; notice, and you&apos;ll be able to export your content first.
        </p>
      </section>
      <section>
        <h2>Our responsibility</h2>
        <p>
          We work to keep Squircle running and your data safe, but we provide it &quot;as is&quot; while it&apos;s in early access, without promises
          that it will always be available or error-free. As far as the law allows, we aren&apos;t liable for indirect or consequential losses, and our total
          liability is limited to what you paid us in the 12 months before the claim. Nothing here limits rights you have by law that can&apos;t be limited.
        </p>
      </section>
      <section>
        <h2>Changes</h2>
        <p>
          When we change these terms, we&apos;ll update the date above. For important changes we&apos;ll tell you in the app or by email at least 14 days
          before they apply.
        </p>
      </section>
      <section>
        <h2>Law and contact</h2>
        <p>
          These terms are governed by {LEGAL.law}. Questions go to {LEGAL.email}, or {LEGAL.company}, {LEGAL.address}. How we handle personal data is in
          our <Link href="/privacy" className="text-ink underline decoration-ghost underline-offset-2 hover:decoration-ink">Privacy Policy</Link>.
        </p>
      </section>
    </LegalPage>
  );
}
