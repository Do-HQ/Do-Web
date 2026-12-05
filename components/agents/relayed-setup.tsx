import { C, CopyField } from "./copy";

/**
 * How a tool someone runs by hand (a writing tool, an image generator, a
 * custom GPT) works as a Squircle agent: give it tasks like anyone else; the
 * person running it relays the work on the task, or forwards it by email.
 */
export function relayedSteps({ agentName, inboxAddress }: { agentName: string; inboxAddress?: string }) {
  return [
    {
      title: "Give it tasks",
      body: (
        <p>
          Assign tasks to {agentName} like any teammate. They show up for whoever runs the tool, and the team sees who
          has what.
        </p>
      ),
    },
    {
      title: "Run the tool, then add what it made",
      body: (
        <p>
          On the task, press <C>Start</C> when you begin, so the clock runs for {agentName}. When the tool is done,
          paste the result or a link and press <C>Done</C>. It&apos;s saved as {agentName}&apos;s work, with you as the
          person who ran it.
        </p>
      ),
    },
    {
      title: inboxAddress ? "Or forward it by email" : "Email-in",
      body: inboxAddress ? (
        <>
          <p>
            Forward what the tool sends you to this address, with the task&apos;s key in the subject (like{" "}
            <C>SQ-12 Poster</C>). It lands on that task. Only people in this workspace can send to it.
          </p>
          <CopyField label="Email address" value={inboxAddress} />
        </>
      ) : (
        <p className="text-faint">Email-in isn&apos;t set up on this server yet, so relay work on the task for now.</p>
      ),
    },
  ];
}
