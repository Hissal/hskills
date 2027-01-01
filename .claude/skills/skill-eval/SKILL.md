---
name: skill-eval
description: Evaluate a skill against real cases, trim it to what the runs show it needs, and open a pull request with the new text.
disable-model-invocation: true
---

# Skill eval

Find out which rules of a skill earn their place, and cut the rest. Judge skills the owner names together, such as a core skill and the pack skill built on it, as one text.

Before you plan, read [Evals](../../../docs/evals.md), which sets the models, the effort, the versions compared and who decides, and [the procedure](../../../docs/behavioural-evals.md), which governs runs, grades and records and names the scripts. The run counts, the pass rule and the rounds of editing below are this skill's own.

Done when a pull request holds the new text and its evidence or, when nothing is worth keeping, the owner has the evidence and your recommendation to delete the skill. The owner merges and deletes.

## Versions and runs

Compare [none, today and new](../../../docs/evals.md#what-is-compared). Here **new** is the trim, and any change to the skill the owner has already decided, such as one in an issue. Install the skills it requires with it, unchanged. Use three open cases and one held back.

| When | What runs | Opus | Astra |
| --- | --- | --- | --- |
| Baselines | none and today, open cases | 3 each: 18 | |
| Each round of editing | new, open cases | 3 each: 9 | |
| Text frozen | all three, held-back case | 3 each: 9 | |
| Text frozen | all three, open cases | | 2 each: 18 |

Estimate the cost from the runs the case library already holds; Codex reports no price for Astra. Reuse a saved baseline only for the same skill text, case, model and effort.

## Who knows what

You see everything, so fresh agents write the bars, edit the text and judge the logs. Tell each what it gets and which folders to leave closed:

| Agent | Gets | Never sees |
| --- | --- | --- |
| Bar writer | the case's ticket and real change, the skill's description | the skill's text, or the bar rewards its wording |
| Editor | the skill's text, the open cases and results, the rules to keep, the changes decided | the held-back case or its results, or the text is fitted to it |
| Reader | the blinded logs, the bar | the key or what is compared, or it grades the version |

## 1. Choose the cases

Find all four yourself: real past changes from the owner's repositories, features as well as fixes, where the skill's rules had something to decide. Hold back one unlike the other three. A decided change needs an open case and the held-back case to test it; add cases when these four cannot. Look in the case library first (private, [named here](https://github.com/Hissal/hskills/issues/470#issuecomment-7858615674)), then in merged pull requests and their tickets. A made-up case is the last resort.

A bar on code or tests is mostly checked by running them. Any other bar needs a reader, so take it from what really happened: the defect a later commit fixed, the cause the real fix addressed, what the owner had to correct. Count false claims too. Where only taste decides, let the owner pick from unlabelled outputs in the pull request.

When the isolated runner cannot do the skill's work, such as open a Unity Editor, judge what the run wrote by reading, and label that result weaker.

## 2. Ask once

Before any live run, send the owner one message that stands alone and proposes every item, so a bare yes is enough:

- the cases, which one is held back, and the bar for each;
- the versions, the runs per model, and how many rounds of editing you may use;
- the most it may cost, where you stop and report;
- the rules you will keep without a test: hard stops, rules for rare cases, and the owner's preferences, which `git log -S` traces to their ruling.

After the yes, work alone to the open pull request, and list there what you settled yourself.

## 3. Edit on what the runs show

Classify the failed runs first. Then none and today decide, per observation, what happens to the rules behind it. A version passes when two of its three runs do.

| None | Today | Rules |
| --- | --- | --- |
| pass | pass | not needed: cut |
| fail | pass | earned: keep, shorter if you can |
| pass | fail | harmful: cut or fix first |
| fail | fail | not working: rewrite or cut |

The rules the owner agreed to keep stay, whatever their cell. So does a rule no case touched: nothing shows it unneeded.

Test one whole rewrite per round: three runs cannot show the effect of a single line. A gap of one run is noise, so report it, and spend a further round only on a loss of two or more runs against today, or on a decided change that new does not pass. The editor works under `writing-for-agents` and leaves the description alone: these runs do not measure when a skill fires.

## 4. Freeze and confirm

Freeze the text, then make the last two rows of runs. Report a loss on the held-back case and leave the text alone: an edit now would fit it to that case.

## 5. Hand over

- **Case library:** its own pull request, with the cases and bars pushed before the first run, then the graded runs and report.
- **The skill's repository:** a pull request, written under `pr`, with the scores per case, version and model; each passage cut or rewritten and the runs behind it; each rule kept that no case tested; what Astra loses; and the best case against the change.

Outside the library, a case from a private repository is only its kind and scores, such as "a data fix from a private project". Before each public push, search the diff, commits and body for the library's names.
