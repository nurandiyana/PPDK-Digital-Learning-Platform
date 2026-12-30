# Member 2: Child Interface & UI/UX: Usability evidence

CKS221/CSE341 Assignment 2, Group 14. Quality attributes: **Usability** and **Accessibility**.

Following the assignment brief, this document does not just claim the attribute. It shows the design decisions, the code that implements them, and the evidence that they work:

> **Usability / Accessibility** → **big touch targets, a short menu, instant right/wrong feedback, and sensory settings that the child controls (`frontend/src/interfaces/child/`)** → **a child with special needs can start, answer and recover from a mistake without help, and can lower the sound and the visual intensity** → shown by measured target sizes, a built-in usability check, measured feedback time, a bug found and fixed in the sound setting, and screenshots of every state.

The interface is used on tablets and smartboards at PPDK USM by children with special needs, including autistic children. All evidence files are in this `docs/` folder (`evidence-usability-*`). Section 7 explains how to reproduce everything.

---

## 1. What was built

| Child's need | What the child sees | Where (`frontend/src/interfaces/child/`) |
|---|---|---|
| Start an activity | A home page with six cards (Literacy, Numeracy, Thinking, Talking, Daily Life, Friends), one tap each | `index.html`, `child.css`, `child.js` |
| Answer a question | Big answer buttons with the child look; Member 3's runner draws the question, this folder styles it | `activity-theme.css` |
| Know if the answer is right or wrong | Colour, tick or cross, a short kind message, a sound, confetti on a right answer | `feedback.js` (called by the activity page) |
| Feel rewarded | 1 to 3 stars, points and an animal sticker for each activity group, kept on the home page | `rewards-ui.js`, `art.js` (drawn icons and animals) |
| Control sound and visuals | Sound on/off, voice volume, Calm mode, High contrast, text size, English or Bahasa Melayu | `child.js` (settings panel), `feedback.js` (applies them on every page) |
| See what is going on | Online/Offline badge, stars and progress bar | `child.js` |

The home page and the activity page are built to work together without sharing code: the child page links to `activities/demo.html?category=…`, and the activity page loads `feedback.js`, `art.js` and `rewards-ui.js` from this folder. Settings are saved once under `ppdk_sensory` and progress under `ppdk_progress` (in `localStorage`).

The look matches the other pages (ocean-blue top bar, cream background, rounded cards, pill buttons).

---

## 2. Design decisions and how they support usability

| # | Decision | Where | What it makes easy | Evidence |
|---|---|---|---|---|
| D1 | **Every child-facing target is at least 44 x 44 px.** One CSS variable, `--min-touch: 4rem`, sets the minimum. Cards, answer buttons and header buttons are far bigger. | `child.css`, `activity-theme.css` | Children with limited fine motor control can tap without mistakes | Evidence A (section 3) |
| D2 | **A short, fixed menu.** Six choices, each with a picture, a word and a short description, always in the same place. One tap starts an activity. | `child.js` (`CATEGORIES`) | The child never has to read or search; the screen is predictable | Evidence D: `evidence-usability-01`, `02`, `03` |
| D3 | **Right and wrong are shown in more than one way**: colour, an icon (tick or cross), a message and a sound. A wrong answer is soft red with a kind message and the child can try again; there is no buzzer and no penalty. | `activity-theme.css`, `feedback.js` | Feedback is clear even for a child who cannot rely on colour or sound alone | Evidence B (section 4) |
| D4 | **Feedback is instant.** Sounds are made in the browser with the Web Audio API (no sound files, no network), and the answer changes colour in the same click. | `feedback.js` | The reaction follows the tap straight away, which matters for children who lose attention quickly | Evidence B |
| D5 | **Sensory settings are saved once and followed everywhere.** `feedback.js` reads `ppdk_sensory` and applies sound, volume, Calm, High contrast, text size and language on any page that loads it. | `child.js`, `feedback.js` | A child sets things once; Member 3's pages follow without extra code | Evidence C (section 5) |
| D6 | **Calm mode and High contrast always win over the colour theme**, and all motion stops when Calm mode is on or the device asks for reduced motion. | `child.css`, `feedback.js` | Safe defaults for children who are sensitive to colour and movement | Evidence C |

**Trade-off:** more settings mean more states to test (Calm, High contrast, big text, two languages, sound off). We checked the important ones together (section 3 and 5) instead of each one alone.

---

## 3. Evidence A: target sizes are measured

The page has a built-in check (*Run usability check* in the footer, or `window.ppdkAudit()` in the console). It lists every button, link and field and reports the size of the smallest one.

| Measure | Result |
|---|---|
| Interactive targets on the home page | 10 |
| Smallest target | **55 px** (guideline used: 44 px, from WCAG 2.5.5 and the Apple guidelines) |
| Targets below 44 px | **none** |
| Activity card (the whole card is one tap) | 393 x 375 px |
| Header buttons: Sound, Calm mode, Settings | 176 x 64, 194 x 64, 165 x 64 px |
| Answer buttons on the question screen | 331 x 96 px |
| "Finish" button | 126 x 64 px |

The same check found **no target below 44 px** on a 820 px tablet, a 390 px phone, in Calm mode, and with High contrast and Very big text together. The page does not scroll sideways at 820 px or 390 px.

Raw numbers: `evidence-usability-audit-results.txt`.

---

## 4. Evidence B: right and wrong feedback

Taken from the running activity page (Member 3's runner with the child theme):

- **Wrong answer** (`evidence-usability-05-…`): the button turns soft red with a cross, the message says *"Nice try! Let's try again."*, a gentle low sound plays, and the other answers stay available.
- **Right answer** (`evidence-usability-06-…`): the button turns green with a tick, the message says *"Well done!"*, a short happy sound plays and confetti appears.
- **End of a round** (`evidence-usability-07-…`): the child sees an animal sticker, 1 to 3 stars (3 stars when at least 75% of the answers were right on the first try) and the points won.

**Speed.** The activity runner records `maxFeedbackLatencyMs`, the time from the tap to the feedback on screen. Three test rounds gave **3.2 ms, 1.7 ms and 2.7 ms**. This was measured in an automated desktop browser, so it shows that the code answers immediately. It does not include the speaker delay of a real tablet.

---

## 5. Evidence C: sensory settings

| Setting | What it does | Evidence |
|---|---|---|
| Sound on/off | Turns off the sound effects **and** the spoken question | `evidence-usability-09-…`; speech test below |
| Voice volume | At 0 nothing is played or spoken | speech test below |
| Calm mode | Muted colours, no animation, no confetti | `evidence-usability-10-…` (normal next to calm) |
| High contrast | Black text and borders on white, stronger outlines | `evidence-usability-11-…` |
| Text size | Normal, Big, Very big | `evidence-usability-11-…` |
| Language | English or Bahasa Melayu; the spoken question follows it (`en-US` or `ms-MY`) | `evidence-usability-11-…`, speech test below |

The settings panel is in `evidence-usability-08-…`. The settings are saved on the device and applied again **on the activity page**, so the child does not set them twice (`evidence-usability-12-…`: Calm mode on and sound off on the activity page).

**A finding while doing this:** the first test of *Sound off* on the activity page showed that the question was **still read aloud**, because the activity runner used its own speech function that ignored the child's settings. We would have shown a sound-off setting that did not work. The runner now uses `PPDKFeedback.speak`, which follows the settings. Result of the test (number of spoken questions when a question opens):

| Setting | Spoken questions |
|---|---|
| Sound on, English, volume 0.6 | 1 (`en-US`, volume 0.6) |
| Sound on, Bahasa Melayu | 1 (`ms-MY`) |
| Sound off | **0** |
| Volume 0 | **0** |

In the same test the old demo menu stayed visible while an activity was running (the `hidden` attribute was overridden by `display: grid`); one line of CSS in `demo.html` fixed it.

---

## 6. Evidence D: screenshots

Taken from the running prototype in Chromium (1280 px desktop, 820 px tablet, 390 px phone):

| File | Shows |
|---|---|
| `evidence-usability-01-menu-big-cards.png` | Home menu with the real size of each card marked |
| `evidence-usability-02-menu-tablet.png` | The same menu on a tablet (820 px) |
| `evidence-usability-03-menu-phone.png` | The same menu on a phone (390 px), with the stars, progress bar and animal friends |
| `evidence-usability-04-question-big-buttons.png` | A question with the answer buttons marked 331 x 96 px |
| `evidence-usability-05-wrong-answer-feedback.png` | Wrong answer: soft red, cross, "Nice try! Let's try again." |
| `evidence-usability-06-correct-answer-feedback.png` | Right answer: green, tick, "Well done!", confetti |
| `evidence-usability-07-sticker-reward.png` | Sticker, stars and points at the end of a round |
| `evidence-usability-08-sensory-settings-panel.png` | Settings: language, voice volume, text size, high contrast |
| `evidence-usability-09-sound-off.png` | Header with "Sound off" |
| `evidence-usability-10-calm-mode-compare.png` | Normal (left) and Calm mode (right) |
| `evidence-usability-11-high-contrast-big-text-malay.png` | High contrast, bigger text and Bahasa Melayu together |
| `evidence-usability-12-activity-page-follows-settings.png` | The activity page with the same settings (Calm mode on, sound off) |

Screenshots 04 to 07 and 12 show the activity screens. They were taken with a small test set of questions (Member 3's runner and the child theme), because they show the styling and feedback, not the question content.

---

## 7. How to reproduce

```bash
node backend/src/dev/dashboardDemo.js    # or the team's main server
# open http://localhost:3000/src/interfaces/child/   (or /interfaces/child/ if you serve frontend/src)
```

1. Press **Run usability check** in the footer (or run `window.ppdkAudit()` in the console): number of targets, smallest target, targets below 44 px.
2. Open an activity and answer one question wrong and then right. When the round ends, the result shows `maxFeedbackLatencyMs`.
3. Turn on **Calm mode**, **Sound off** and **High contrast**, then open an activity again. The settings carry over.
4. Use the browser's device mode (iPad, iPhone sizes) to check the layout.

---

## 8. Known limitations and integration points

- **Measurements come from an automated browser, not from children.** The next step is a short trial with PPDK teachers or classmates (for example a SUS questionnaire) and adding the result here.
- **Integration with Member 3.** The activity page needs three small hooks: load `activity-theme.css`, `feedback.js`, `art.js` and `rewards-ui.js`; call `PPDKFeedback.correct/wrong/complete` and `PPDKChild.record(result)`; and use `PPDKFeedback.speak` for the spoken question (section 5).
- **Settings and progress are saved on the device** (`localStorage`), not on the server. The teacher's per-student sensory settings (Member 4, `GET /api/students/:id/sensory`) are not read by the child page yet; that is the next integration step. Results are sent to the server by Member 3's runner and Member 5's offline queue.
- **Stars and stickers are a prototype reward system.** Stars come from the first-try answers of one round, and the sticker for an activity group is unlocked with its first star.
- **Icons and animal stickers are drawn in code** (`art.js`), so there are no image files to load and no copyright to credit. The font (Fredoka) is loaded from Google Fonts; without a connection a system font is used.
