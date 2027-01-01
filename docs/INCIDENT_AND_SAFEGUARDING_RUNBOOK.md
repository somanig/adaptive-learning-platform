# Incident and Safeguarding Runbook

*As of 2026-12-31*

This runbook tells the MEDHORA team what to do when a child may be at risk, when personal data has leaked, or when the app or its content has a serious problem.

It is written for a small team running a free maths practice service for Singapore primary school children. It follows the way safeguarding and incident plans are written for schools, clubs and online services: child safety first, clear steps, clear roles, written records, and regular review.

This runbook is not legal advice. It does not replace the emergency services, the Police, the Ministry of Social and Family Development, or the Personal Data Protection Commission. If the law or a helpline tells you to do something different, follow them.

---

## 1. First five minutes

1. **Is someone in danger now?** Call **999**. If someone is hurt, call **995**.
2. **Keep the child safe.** Stay calm. Listen. Make no promises of secrecy.
3. **Do not investigate.** Do not contact anyone named in the concern.
4. **Write down what you saw or heard**, in the person's own words, with the date and time.
5. **Tell the people who need to know the same day.** Use the private contacts list. Do not use group chats.

---

## 2. Principles

- **Child safety comes first.** Every other concern, including a bug, a deadline or a public image, comes after it.
- **Act in good faith.** If you act honestly, within this runbook and within the law, the team stands behind you.
- **Follow the law.** Singapore law applies. This includes the Children and Young Persons Act, the Personal Data Protection Act, and the reporting rules of the agencies named below.
- **Do not investigate.** The team is not a police force or a child protection service. It records, reports and keeps the child safe.
- **Keep it confidential.** Share only with people who need to know. Never post about an incident, and never discuss it with other children or parents.
- **Record it.** If it is not written down, it did not happen.
- **No blame for reporting.** A concern raised in good faith is never held against the person who raised it, even if it turns out to be a mistake.

---

## 3. Roles

| Role | Carries |
| --- | --- |
| Pilot lead | Day-to-day safeguarding decisions, talks to parents, keeps the incident record |
| Second adult | Steps in if the concern is about the pilot lead, checks serious decisions, is a second point of contact |
| Technical owner | Repo, hosting, database and sign-in access, deploy and rollback, key rotation |
| Any team member | Acts on this runbook, reports straight away, writes down what they saw |

The names and contact details for these roles are not written here. To reach the team, use the contact us form on the help page. Team contact details are kept in the private contacts list.

If the concern is about one of these people, go to the next person in the list, or straight to the Police or the helpline.

---

## 4. Severity levels

- **Red.** A child may be in danger, or personal data has leaked. Act now. Call the numbers in section 1. Tell the technical owner and the second adult the same day.
- **Amber.** The app is down, a wrong answer is live, or an account may be misused. Take the affected part offline first, then tell the team. Fix the same day.
- **Green.** A small bug, a slow page or a wrong word. Log it and fix it in the normal work queue.

When unsure, treat it as one level higher.

---

## 5. Playbook A: a child may be at risk

A safeguarding concern is anything that suggests a child is being harmed, neglected, or made unsafe, in the app or outside it. This includes a child telling you something in the app, a parent raising something worrying, or an adult using the app in a way that looks like grooming.

1. **Stay calm and listen.** Let the child speak. Do not ask leading questions. Do not promise to keep a secret. Say plainly that you will tell someone who can help.
2. **Check for immediate danger.** If the child is in danger now, call **999**. If someone is hurt, call **995**.
3. **Do not contact the person the child is worried about.** Do not search the family. Do not try to find out what happened on your own.
4. **Call the National Anti-Violence Helpline on 1800-777-0000** for advice, and to report if you believe a child is being harmed. In an urgent case, call 999.
5. **Write it down the same day.** Use the incident record in section 10. Write what was said, in the child's own words, with the date and time. Do not add guesses.
6. **Tell the pilot lead and, the same day, the technical owner**, that a report was made. Do not send the child's private details by email. Say only that a report was made and who is handling it.
7. **In the app.** If the concern involves a message, feedback or a question report, keep a screenshot. Ask an admin to disable the account involved if needed.
8. **Tell the parent**, unless the parent is part of the concern. If unsure, ask the helpline first.

Never meet a child alone. Never message a child outside the app. Never share a child's details with anyone who does not need them.

---

## 6. Playbook B: immediate danger

This includes a child saying they want to hurt themselves, a child who cannot be reached, or a child alone in an unsafe place.

- Call **999** now. Say where the child is, if you know it.
- Stay with the child on the line if they are talking to you, until help takes over.
- Call the National Anti-Violence Helpline on **1800-777-0000** afterwards for advice.
- Tell the pilot lead, then the technical owner.
- Record what happened as soon as you can.

---

## 7. Playbook C: personal data breach

A data breach means learner or parent data may have been seen, changed, or lost by someone who should not have seen it. Examples: a leaked key, a wrong export, a stolen admin account, a public file with real data.

1. **Stop the loss.** Ask the technical owner to stop the deploy, rotate the keys involved, and disable the account involved.
2. **Write down what happened:** what data, how many people, when it started, who knows.
3. **Assess the harm.** Leaked names and emails is not the same as a leaked password or a full child record. Ask the technical owner to help check.
4. **Report to the PDPC** as soon as you know it is serious. By law in Singapore, the PDPC must be told **within 3 calendar days** of the day the breach is assessed as reportable. A breach is reportable when it affects **500 or more people**, or is likely to cause **significant harm**. Call **6377 3131** if unsure.
5. **Tell the affected parents** in plain words: what happened, what you did, and what they should do.
6. **Fix the cause** before the app handles real data again.
7. **Log it** in the incident record.

The technical owner keeps a list of keys and admin accounts, so this step is never done from memory.

---

## 8. Playbook D: wrong or harmful content

- **A wrong answer or a bad question is live.** An admin takes the topic offline in the admin area. Fix the question. A reviewer signs it off again. Check the release gate, then release.
- **A question is reported by a student.** It goes to the reviewer queue. A reviewer resolves it.
- **Harmful or unsafe text appears anywhere.** Take the item offline first. Tell the technical owner. Treat it as safeguarding (Playbook A) if a child is involved.

---

## 9. Playbook E: accounts and access

- **An account may be misused.** An admin disables the account right away.
- **An admin account is lost or stolen.** Disable it, reset the sign-in, tell the technical owner. Check the audit log for what the account did. Rotate any shared keys.
- **A stranger asks for an account.** No account is given without the pilot lead or technical owner agreeing.

---

## 10. Playbook F: the app is down or a deploy is bad

1. Tell the technical owner. Only the technical owner deploys or rolls back.
2. Check the health page and the admin area for errors and the last saved answer time.
3. If a bad deploy caused it, roll back.
4. Tell parents in one short message the same day.

---

## 11. Telling the authorities

| Who | When | Contact |
| --- | --- | --- |
| Police (emergency) | Someone is in danger now, or a crime is happening now | 999 |
| Ambulance or fire | Someone is hurt or needs medical help now | 995 |
| Police (non-emergency) | Something happened, and no one is in danger now | 1800-255-0000 |
| National Anti-Violence Helpline (Ministry of Social and Family Development) | A child may be being harmed. It connects you to the Child Protective Service | 1800-777-0000 |
| Personal Data Protection Commission | Personal data may have leaked | 6377 3131 |

Every call goes in the incident record: who you called, the number, the time, and what they said.

---

## 12. Incident record

Keep one private record for each incident. It stays in a private place, never in this public repository and never in a group chat. Copy this list:

- Date and time:
- Who found it:
- What happened, in plain words:
- Who is affected and how many:
- Severity: red / amber / green
- Immediate steps taken, and when:
- Calls made: who, number, time, what they said:
- Who else was told, and when:
- Is the app safe to use now: yes / no
- Follow-up tasks and owner:
- Reviewed on:

Record only what is needed. Do not keep a child's private details longer than needed.

---

## 13. Protecting the team and the service

- **You are supported for reporting.** Anyone who raises a concern in good faith, or acts within this runbook, is backed by the team.
- **Stick to facts.** Write what was said and seen. Do not guess, do not blame, and do not write opinions about people.
- **Do not admit fault or accept blame on behalf of the service.** In a message to a parent or an outsider, say what happened, what you are doing, and that the team will come back to them. Leave legal questions to the technical owner.
- **The service is free and provided as it is.** The Terms of Use say this, and they apply here too. Nothing in this runbook is a promise beyond what the law requires, and nothing in it gives up a legal right of a child or parent.
- **Keep it private.** Talk about an incident only with those who need to know.

---

## 14. Review and practice

- Check the public numbers once a term.
- Run a short practice once before the service grows past the first class: read this runbook together and walk through one made-up case.
- After any red or amber incident, hold a short review within 48 hours: what happened, why, and what stops it again. Update this runbook if a step was missing or wrong.

---

## 15. Contacts, first 60 minutes, backup, rollback and readiness

### 15.1 Who to contact for a data incident, in order

1. **Owner (data controller).** The owner makes the notify-or-not decision and approves any message to parents or the authorities.
2. **Pilot lead.** The pilot lead makes the school-facing call and talks to the school.
3. **Platform engineer.** The platform engineer contains the incident, preserves logs, and does any restore or rollback.

Roles only. No names, emails or phone numbers are written here. Contact details live in the private contacts list.

### 15.2 Who to contact for a child safety concern, in order

1. **Stop.** Keep the child safe.
2. **Tell the pilot lead and the school safeguarding contact immediately.**
3. **Do not investigate yourself.**
4. **Do not discuss it with other children or parents.**
5. **Record only facts in writing**, in the child's own words, with the date and time.

### 15.3 First 60 minutes of a data incident

1. **Contain it.** Stop the leak or the bad deploy. Disable the affected account or key.
2. **Preserve logs.** Save the logs before anything else. Do not delete or change them.
3. **Note the timeline.** Write down when it started, when it was found, and what was done, with times.
4. **Do not delete anything.** Keep the data, the logs and the messages as they are.
5. **Tell the owner.** The owner decides whether and when to notify parents or the authorities.

### 15.4 Backup check and restore

To check whether a Turso database backup exists, and how to restore from one, follow `BACKUP_AND_RESTORE.md`. This runbook does not repeat those steps.

### 15.5 Roll back a bad deploy

1. Re-run the `medhora-deploy` workflow on the last good commit.
2. Confirm health with `/api/health`.
3. Tell the pilot lead and the owner what happened and what was rolled back.

### 15.6 Incident record and readiness gate

- Write the record of an incident as a dated entry in this document or in a linked log. Keep it out of the public repository if it contains personal data.
- The readiness gate in `CHILD_SAFETY_READINESS.md` stays **NO-GO** until the owner gives a written **GO**.
