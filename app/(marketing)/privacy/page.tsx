import type { Metadata } from "next";
import { LEGAL, LegalPage } from "@/components/marketing/legal";

export const metadata: Metadata = { title: "Privacy Policy", description: "What Squircle collects, why, and the choices you have." };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" lead={`What ${LEGAL.company} collects when you use Squircle, why, who else sees it, and what you can do about it.`}>
      <section>
        <h2>What we collect</h2>
        <ul>
          <li>
            <strong>Account:</strong> your email address, name, and a photo if you add one, plus settings like your time zone and notification choices.
          </li>
          <li>
            <strong>Workspace content:</strong> projects, tasks, messages, comments, files, calendar events, and what agents write. Admins can also add
            notes and links for agents to learn from.
          </li>
          <li>
            <strong>Sign-in and security:</strong> one-time codes (stored only as a scrambled hash, valid for 10 minutes), and for each session your
            IP address and browser, to spot misuse and limit repeated attempts. Sessions last 30 days.
          </li>
          <li>
            <strong>Usage:</strong> how many agent runs your workspace uses and how much text the AI model reads and writes, so we can show it to you and
            keep the service running.
          </li>
        </ul>
        <p>We don&apos;t use advertising or third-party tracking, and we don&apos;t sell personal data.</p>
      </section>
      <section>
        <h2>Why we use it</h2>
        <ul>
          <li>To run Squircle: sign you in, show your workspace, let agents do the work you ask for, and keep everyone&apos;s screen up to date.</li>
          <li>To keep it safe: stop abuse, investigate problems, and meet legal duties.</li>
          <li>To tell you about your account: sign-in codes, invites, and important changes.</li>
        </ul>
        <p>We rely on our agreement with you (the Terms), our legitimate interest in keeping Squircle secure, and the law where it requires us.</p>
      </section>
      <section>
        <h2>AI models</h2>
        <p>
          Agents work by sending the relevant part of your workspace (the task, recent messages, your organization&apos;s notes) to an AI model. Depending on how
          Squircle is set up, that model runs on our own servers or with a provider such as Anthropic, which processes it only to answer and doesn&apos;t
          use it to train its models. We don&apos;t use your content to train models either.
        </p>
      </section>
      <section>
        <h2>Who else sees it</h2>
        <ul>
          <li>People in your workspace see what&apos;s shared there, including your name and photo. Guests only see what&apos;s shared with them.</li>
          <li>Services that help us run Squircle (hosting, email delivery, the AI model provider) under contracts that limit them to that job.</li>
          <li>Authorities, only when the law requires it, and we&apos;ll tell you unless we&apos;re not allowed to.</li>
        </ul>
      </section>
      <section>
        <h2>Cookies</h2>
        <p>
          We use two cookies, both needed to work: one keeps you signed in, and one remembers which workspace you have open. Neither can be read by page
          scripts, and there are no analytics or advertising cookies.
        </p>
      </section>
      <section>
        <h2>How long we keep it</h2>
        <ul>
          <li>Your account, until you delete it. Workspace content, until an admin deletes it or the workspace.</li>
          <li>Removed files are kept for 7 days so they can be restored, then deleted for good.</li>
          <li>Expired sign-in codes and sessions are deleted after they expire.</li>
          <li>Backups roll over within [BACKUP RETENTION], after which deleted data is gone from them too.</li>
        </ul>
      </section>
      <section>
        <h2>Security</h2>
        <p>
          Connections are encrypted, sessions live in cookies page scripts can&apos;t read, our API isn&apos;t reachable from the internet directly, and
          files people upload can&apos;t run code in your browser. No system is perfect; if a breach affects your data, we&apos;ll tell you and the
          authorities as the law requires.
        </p>
      </section>
      <section>
        <h2>Your choices and rights</h2>
        <p>
          You can see and change your profile in Settings, download any file, and admins can delete a workspace and everything in it. Depending on where you live, you may also have the right
          to access, correct, delete or move your data, or object to how we use it. Ask us at {LEGAL.email} and we&apos;ll reply within 30 days. You can
          also complain to your data protection authority.
        </p>
        <p>
          If your workspace belongs to your employer, they control that workspace&apos;s content, and some requests may need to go through them.
        </p>
      </section>
      <section>
        <h2>Children</h2>
        <p>Squircle isn&apos;t for children under 16, and we don&apos;t knowingly collect their data.</p>
      </section>
      <section>
        <h2>Changes and contact</h2>
        <p>
          When this policy changes we&apos;ll update the date above and tell you in the app or by email if the change matters. Questions:{" "}
          {LEGAL.email}, or {LEGAL.company}, {LEGAL.address}.
        </p>
      </section>
    </LegalPage>
  );
}
