# Making the 3-minute video

Script: `video-script.txt` (436 words, 12 paragraphs, about 2 min 55 s spoken).
Slides: the "Notice — pitch deck" artifact.
App: https://notice-304569091864.asia-southeast1.run.app

---

## 1. Record the screen (about 15 minutes)

1. Open the live app in Chrome, **in an Incognito window** so it starts fresh. Set the window to 1920×1080 if you can, and zoom the page to 110% so the text is readable in the video.
2. Start a screen recording (Windows 11: **Snipping Tool → Record**, or **Win + Alt + R** for Xbox Game Bar). Record the browser window only.
3. **Stay on the first screen ("Do you have a piano teacher?") for about 20 seconds before clicking.** The first two paragraphs of the voice play over it. Then do the onboarding by hand, slowly, in about 30 seconds:
   - **Yes, I have a teacher** → first name **Lily** → **Use sample code** → **Join Ms. Tan's studio**.
     Use Lily, not Leo: Leo is already a sample student.
   - **Fill sample answers** → **Make my profile card** → wait for the card → **Go to my page**.
4. On Lily's page, click **▶ Play demo** and don't touch anything until it finishes (about 2½–3 min). It runs about 2 min 25 s, and the bar at the top shows "Step 1 of 11" … "Step 11 of 11": those labels are your sync marks. It plays Mei's day, Ms. Tan's studio (where Lily shows up flagged **New**), Ms. Tan's lesson notes, Mei's feedback after the lesson, Ms. Tan's small edit and assigning, and finally Mei's homework.
5. When the bar says *Demo finished*, wait 3 seconds and stop recording. Save the file as `screen.mp4`.

If the demo stalls on a Gemini reply, just record again. Every run starts clean.

---

## 2. Voice in CosyVoice

The CosyVoice web demo (the Gradio page on ModelScope or Hugging Face, or `webui.py` if you run it yourself) has these controls. Labels can be in Chinese.

| Control | What to choose |
|---|---|
| **Inference mode** (推理模式) | **3s极速复刻** (3-second zero-shot clone). Use **跨语种复刻** (cross-lingual) only if your sample is in Chinese and the script is English. |
| **Prompt audio** (选择prompt音频文件 / 录制prompt音频文件) | 6–10 seconds of **your own voice**: quiet room, no music, no echo, WAV or MP3. Speak calmly and warmly, the way you want the video to sound. Clone only your own voice. |
| **Prompt text** (输入prompt文本) | The **exact words** you said in that clip, with the same punctuation. This matters most for quality. |
| **Text to synthesise** (输入合成文本) | **One paragraph at a time** from `video-script.txt`. Long text drifts; short chunks stay steady. |
| **Random seed** (随机推理种子) | Pick a number (e.g. `1986`). Once a paragraph sounds good, **keep that seed** for every paragraph so the voice doesn't change. |
| **Streaming** (流式推理) | **No / off.** Speed control only works with streaming off. |
| **Speed** (速度调节) | **1.0**. If the total runs over 3:00, use **1.05**. Never go above 1.1; it starts to sound rushed. |

**A good prompt clip to record** (about 8 seconds; then paste exactly this as the prompt text):

> Hi, I'm going to show you something we built for piano students. It's gentle, it's simple, and it listens.

**If your version has the instruct mode** (自然语言控制, CosyVoice 2 or 3 with an instruct model), add this as the instruct text, with the same prompt audio:

> Speak warmly and calmly, like a friendly music teacher, at a relaxed pace.

If it sounds odd, go back to 3s极速复刻. It is the most reliable.

**Tips**
- Write numbers as words, as the script already does ("forty-five minutes", "Grade 5" is fine).
- If a word comes out wrong (e.g. "Hisaishi", "Ms. Tan"), regenerate that one paragraph with another seed, or spell it phonetically ("Miz Tan").
- Download each paragraph as `vo01.wav` … `vo12.wav` (paragraph numbers in the script).

---

## 3. Assemble in Antigravity

Antigravity's agent works in a folder and runs commands, so it can cut the video with **ffmpeg**.

1. Make a folder, e.g. `C:\notice-video`, and put in it: `screen.mp4`, `vo01.wav` … `vo12.wav`, `video-script.txt`.
   Optional: a quiet royalty-free piano track as `music.mp3`.
2. In Antigravity: **Open Folder** → `C:\notice-video`. Open the Agent panel, choose a Gemini model, and use **Planning** mode so it shows you a plan first.
3. Send the prompts below **one at a time**. Read each plan or result, and approve the commands it wants to run. It will ask before installing ffmpeg.

### Prompt 1 — check the material
```
In this folder: screen.mp4 is a screen recording of my web app, vo01.wav to vo12.wav are narration clips (one per paragraph of video-script.txt), and music.mp3 is optional background music.
Install ffmpeg if it isn't available (ask me first). Then tell me the length of screen.mp4 and of each vo clip, and the total narration length. Don't edit anything yet.
```

### Prompt 2 — build the timeline with me
```
Make a file timeline.csv with columns: clip, screen_moment, start_seconds.
Fill screen_moment from this list, leave start_seconds empty, then open screen.mp4 so I can note the times.
The demo bar at the top of the video shows "Step N of 11", which makes the moments easy to find.
vo01 = recording starts (onboarding question on screen)
vo02 = 12 seconds after vo01, same screen
vo03 = I click "Yes, I have a teacher"
vo04 = demo bar shows "Step 1 of 11"
vo05 = the reply to Mei's first chat message appears
vo06 = demo bar shows "Step 3 of 11"
vo07 = demo bar shows "Step 5 of 11"
vo08 = demo bar shows "Step 6 of 11"
vo09 = demo bar shows "Step 7 of 11"
vo10 = demo bar shows "Step 8 of 11"
vo11 = demo bar shows "Step 11 of 11"
vo12 = demo bar shows "Demo finished"
```

Watch the recording, fill in `start_seconds`, and save the file.

### Prompt 3 — cut and mix
```
Using timeline.csv, make final.mp4:
- Video: screen.mp4, cut into parts at the start_seconds in timeline.csv. For each part, compare its screen length with its voice length (the vo clips that start in it). If the voice is longer, freeze the part's last frame (tpad) until the voice ends. If the screen is longer, speed that part up (setpts) so it ends 0.5 s after the voice, but never faster than 2.5x. Use timing.md in this folder as the expected lengths.
- Audio: place each vo clip at its start_seconds. If music.mp3 exists, mix it under the voice at about -24 dB with a 2-second fade in and out, and duck it while voice plays.
- The total must be 3:00 or less. If it's longer, speed up waiting parts first, never the voice.
- Output 1920x1080, 30 fps, H.264 + AAC, loudness about -16 LUFS.
Show me the ffmpeg commands and their plan before running them.
```

### Prompt 4 — captions and title cards
```
Make captions.srt from video-script.txt, timed to the vo clips in timeline.csv, max two lines and 42 characters per line. Burn them into final.mp4 at the bottom, in a clean white sans-serif with a soft dark shadow, and save as final_captioned.mp4.
Also add a 2-second title card at the start that reads "Notice — Gemini organises the student's own thinking" on a warm cream background (#FAF6EF, dark brown text #3B2A20). Keep the total at 3:00 or less.
```

### Prompt 5 — check before you submit
```
Check final_captioned.mp4: total length, that there's no silence longer than 2 seconds at the start or end, that the audio isn't clipping, and that captions match the voice. List any problems and fix them.
```

---

## 4. Will the voice match the screen? (measured)

I timed the auto demo at its normal pace: **2 min 23 s** from **▶ Play demo** to "Demo finished". Gemini's replies vary by a few seconds, so use the "Step N of 11" labels, not exact seconds. Voice lengths assume a calm 150 words a minute (speed 1.0 in CosyVoice).

| Part | Voice (paragraphs) | Voice | Screen (demo bar) | Screen | What the edit does |
|---|---|---|---|---|---|
| A | 1–2: who it's for, Tuesday hook | 20 s | first onboarding screen | 20 s (you wait) | nothing |
| B | 3: onboarding | 32 s | Yes → code → questions → card | ~30 s | freeze 2 s |
| C | 4–5: Mei's chat | 30 s | Steps 1–2 | 21 s | **freeze ~9 s** on the chat (the time chip and the kind reply stay on screen) |
| D | 6: "I'm done", the score | 18 s | Steps 3–4 | 26 s | speed up 1.4x |
| E | 7: questions | 12 s | Step 5 | 30 s | **speed up 2.5x** (clicking through question cards) |
| F | 8: My progress | 10 s | Step 6 | 11 s | nothing |
| G | 9: Ms. Tan's studio, Lily New | 10 s | Step 7 | 11 s | nothing |
| H | 10: lesson → Mei's feedback → edit → assign | 26 s | Steps 8–11 | 44 s | **speed up 1.7x** (mostly typing and "Organising…") |
| I | 11–12: closing, tagline | 16 s | final homework screen | hold | freeze the last frame |
| | **Total** | | | | **about 2 min 56 s** |

So the voice drives the timing. The screen is sped up only where it's just typing or waiting, and frozen where the voice needs a moment. Nothing important happens off-voice.

Save this table as `timing.md` in the Antigravity folder, so Prompt 3 can use it.

If CosyVoice reads faster or slower than 150 words a minute, the total moves by the same amount. Check the length of all vo clips together (Prompt 1). Under 2:56 means more room; over it, use speed 1.05 in CosyVoice.
