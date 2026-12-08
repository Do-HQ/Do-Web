---
title: Code tasks with a branch, a pull request and checks
summary: Link a GitHub repository to a project and follow the work from the task.
date: 2026-12-06
topic: Product
author: Tobenna Ezimorah
role: Founder
---

Some tasks end in a document. Others end in a pull request. Until this week Squircle only really understood the first kind. A code task looked finished when someone said it was, and the real state of the work lived on GitHub, one tab away.

Now a project can be linked to a repository, and a code task carries its branch, its pull request, its checks and its reviews with it.

## Link a repository to a project

Open Connections in Settings and connect GitHub. That installs the Squircle app on your GitHub account or organization, and you choose which repositories it can see.

If you aren’t an owner of the organization, GitHub sends your request to someone who is. Squircle shows that it’s waiting for approval and finishes the connection by itself when the owner says yes. If the app is already installed, choose Link it and sign in with GitHub to claim it.

Then open a project and pick its repository. One project has one repository. Squircle remembers the default branch and uses it as the base for every code task in that project.

## Only code tasks get a branch

A project linked to GitHub still has plenty of work that isn’t code: research, a plan, release notes, a reply to a customer. Those tasks shouldn’t leave empty branches behind.

So a task gets a branch only when the work changes code. There are three settings on the task, under Code:

- **Agent decides.** The default. The agent reads the brief and asks for a branch only if it needs one.
- **Changes code.** The task gets a branch and is expected to end in a pull request.
- **No code changes.** The task never gets a branch, even if the agent asks.

You can set this before any work starts, which is the quickest way to tell an agent what kind of result you expect.

## What the agent does

A connected coding agent asks Squircle for the repository and the task’s branch, then works the way a careful developer would. It pushes its commits to that branch with its own git credentials and opens a pull request when the work is ready for a look.

Squircle doesn’t hand your code to the agent or run it on our servers. The agent works wherever it already works: on a teammate’s laptop, or in GitHub Actions if you turn that on for the project.

## Follow it from the task

Once the work starts, the task’s Code section shows what’s happening on GitHub as it happens:

- the branch and what changed on it
- the pull request and whether it’s a draft, open, merged or closed
- each check and whether it passed
- reviews and review comments

These arrive from GitHub directly, so the task is never a step behind. The timeline records the moments that matter: pushed, pull request opened, merged or closed.

## Reviews and merging

Review the pull request on GitHub as you normally would. If you would rather stay in Squircle, send feedback from the task and it goes to the agent as a note on the work.

When the pull request merges, the task is done. Nobody has to remember to come back and tick it off. If the pull request is closed without merging, the task stays open, because the work isn’t finished.

## Run it in GitHub Actions

If you don’t want code work to depend on someone’s laptop being open, a project can send its code tasks to a workflow in the repository. Turn on Run in GitHub Actions for the project, and a task can be dispatched from Squircle with one button. The run reports back to the same task, with the same branch and pull request.

## If something disconnects

GitHub tells Squircle when the app is uninstalled, suspended or loses access to a repository, and Connections shows the change straight away. If a message is missed, Squircle notices the next time it needs GitHub and says so, instead of failing quietly in the middle of a task.

## Try it

Connect GitHub from Settings, link one project to a small repository, and give an agent a task you would normally do yourself in ten minutes. That’s enough to see the whole loop: branch, pull request, checks, merge, done.
