# Writing Rules

> **Summary**
>
> - All text in Sketch Buddy follows these rules. This includes the app, the README and the guides.
> - The rules come from ASD-STE100 Simplified Technical English.
> - The rules also make the text easy to read for people with ADHD or autism.
> - A checker tests the documents. The tests fail if a document breaks a rule.

**Contents**

1. [Why we have these rules](#1-why-we-have-these-rules)
2. [Sentence rules](#2-sentence-rules)
3. [Word rules](#3-word-rules)
4. [Page layout rules](#4-page-layout-rules)
5. [Words we use](#5-words-we-use)
6. [The checker](#6-the-checker)
7. [Examples](#7-examples)

---

## 1. Why we have these rules

- Many people who learn to draw are young, or do not speak English as their first language.
- Some readers have ADHD. Long pages and long sentences make it hard for them to focus.
- Some readers have autism. Unclear words and words with two meanings make the text hard to trust.
- Short, clear and the same each time: this helps all readers.

---

## 2. Sentence rules

| Rule | Limit or example |
|---|---|
| Write one instruction in one sentence. | "Click **Open photo**." |
| Keep instructions short. | 20 words or fewer. |
| Keep descriptions short. | 25 words or fewer. |
| Use the active voice. | Write "The app saves the file." Do not write "The file is saved." |
| Start an instruction with a verb. | "Turn on **Grid**." |
| Put a condition before the instruction. | "If the photo is dark, turn on **Auto levels**." |
| Write one topic in one paragraph. | A paragraph has 1 to 3 sentences. |
| Use "must" for a rule. Do not use "should". | "The photo must be a JPG, PNG, WebP or HEIC file." |

---

## 3. Word rules

- Use simple, common words.
- Use one word for one meaning. Use the same word each time.
- Use a verb as a verb. Do not make it a noun. Write "Check the drawing", not "Do a check of the drawing".
- Write numbers as digits: "3 tones", not "three tones".
- Write the names of buttons and controls in **bold**, the same as on the screen.

### Do not use these words

<!-- check-docs: off -->
| Do not write | Write this |
|---|---|
| simply, just, easily, obviously, basically | (remove the word) |
| utilize, leverage | use |
| in order to | to |
| e.g. | for example |
| i.e. | that is |
| etc. | (write the full list) |
| via | with, or through |
| and/or | or (or write two sentences) |
| please note | (write the note as a short sentence) |
| don't, can't, it's, isn't, won't | do not, cannot, it is, is not, will not |
<!-- check-docs: on -->

Some words tell the reader that a step is easy. If the step is not easy for the reader, these words make the reader feel bad.

---

## 4. Page layout rules

These rules help readers who have ADHD or autism.

1. Start each page with a **Summary** box of 3 to 5 lines.
2. Put a list of contents after the summary on long pages.
3. Use numbered steps for tasks. Use bullets for lists that have no order.
4. Show the time for a task. Example: "⏱ 2 minutes".
5. Put one idea in each paragraph.
6. Use tables to compare things.
7. Make the names of buttons and controls **bold**.
8. Put extra detail lower on the page, or in a closed "More information" section.
9. Do not use jokes, idioms or sarcasm. Readers can take them literally.
10. Tell the reader what happens after each important step.

---

## 5. Words we use

Use these words with these meanings only.

| Word | Meaning |
|---|---|
| **photo** | The picture file that you open. |
| **image** | The picture that the app shows on the screen. |
| **value** | How light or dark a color is. 0% is black. 100% is white. |
| **tone** | One group of values in the value study. |
| **view** | One of the 3 ways to show the image: **Photo**, **Values** or **Sketch**. |
| **tab** | One of the 6 control groups on the side of the screen. |
| **click** | Press the mouse button, or tap with a finger. |
| **turn on / turn off** | Change a switch. |
| **guide** | A line over the image, for example a grid line. |
| **study** | A saved photo with its settings. |
| **photo set** | 2 or more photos that you open at the same time. |

---

## 6. The checker

The file `scripts/check-docs.mjs` checks these files:

- `README.md`, `CHANGELOG.md` and `THIRD_PARTY_NOTICES.md`
- All Markdown files in the `docs` folder
- The text of the Learn lessons
- The messages and help text in `src/main.ts`

The checker finds 3 types of problems:

1. An instruction (a list item or a table cell) with more than 20 words in one sentence.
2. A description (a paragraph) with more than 25 words in one sentence.
3. A word from the "Do not use these words" list.

### Run the checker

1. Open a terminal in the project folder.
2. Run this command:

   ```bash
   npm run check:docs
   ```

3. Read the result. Each problem shows the file, the line, and the fix.
4. Fix each problem. Then run the command again.

The unit tests (`npm test`) also run the checker. GitHub runs the unit tests before each deploy.

To show bad examples on purpose, put the line `<!-- check-docs: off -->` before them. Put `<!-- check-docs: on -->` after them.

The checker cannot find all problems. For example, it does not find the passive voice. Read your text again before you save it.

---

## 7. Examples

<!-- check-docs: off -->
| Not good | Good |
|---|---|
| "The image can be flipped by clicking the button in the toolbar." | "To flip the image, click **Flip** in the toolbar." |
| "Just drag the photo in." | "Drag the photo onto the page." |
| "It's recommended that you start with fewer tones, e.g. 2 or 3, and then add more as needed." | "Start with 2 or 3 tones. Add more tones when the big shapes are correct." |
| "Don't forget to save!" | "Click **Save to Gallery** to keep your study." |
<!-- check-docs: on -->

The checker does not read the two tables above, because they show bad words on purpose.
