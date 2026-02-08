<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/drive/1ktSgr7LqdqHPdw8_wnC_tdDzxsTumJS0

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Create a root `.env` file with:
   - `GEMINI_API_KEY=...`
   - `JUDGE_USERNAME=judge`
   - `JUDGE_PASSWORD=your_secure_password`
   - `SESSION_SECRET=your_random_secret`
3. Run the app (includes auth API + Vite dev middleware):
   `npm run dev`
4. Open:
   `http://localhost:3000`
