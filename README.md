# SkillGPS

**An AI-powered career development platform** built for the UnsaidTalks hackathon.

## Demo Video

Screen recording of the live, working project:
https://drive.google.com/file/d/1BNqdikVU7s9h4awxk-OwnGRYTtHuMzeb/view?usp=sharing

## Project Overview and Problem Solved

Many students do not know which career suits them, which skills they are missing, or how to prepare for interviews. Advice online is generic and scattered.

SkillGPS gives each student a personal career path in one place. It finds the gap between the skills a student has and the skills a target career needs, then helps close that gap with a skill map, quizzes, an AI coach and an interview prep kit.

## Key Features

- **Landing page and demo mode:** try the platform quickly with the "Try demo" button.
- **Skill analysis:** analyzes the student's profile and shows the result on a dashboard.
- **Skill map:** an interactive map of skills. Click a node to see details.
- **Quiz:** AI-generated quizzes to test skills, with feedback on wrong answers.
- **AI coach:** a chat coach that answers career and learning questions.
- **Interview prep kit:** AI-generated preparation material for the chosen career.
- **Career discovery:** suggests careers based on the student's interests.
- **Reality check tab and bot mascot:** a friendly guide through the app.
- **Dark theme UI.**

## Tech Stack

- **Client:** React + Vite
- **Server:** Node.js + Express (runs on port 3001)
- **Database:** SQLite
- **AI:** Groq API

## How to Run the Project

You need [Node.js](https://nodejs.org/) installed.

1. **Clone the repository**

   ```
   git clone https://github.com/Nilakshi-Talwekar/SkillGPS.git
   cd SkillGPS
   ```

2. **Set up the server**

   ```
   cd server
   npm install
   ```

   Create a file named `.env` inside the `server` folder and add your own Groq API key:

   ```
   GROQ_API_KEY=your_key_here
   ```

   You can get a free key at https://console.groq.com. The `.env` file is not included in this repository for security.

   Start the server:

   ```
   npm start
   ```

   It runs at http://localhost:3001

3. **Set up the client** (open a second terminal in the project folder)

   ```
   cd client
   npm install
   npm run dev
   ```

4. Open http://localhost:5173 in your browser.

## AI Tools, APIs and Models Used

| Tool / Service | Model | What it did |
|---|---|---|
| **Groq API** | `openai/gpt-oss-20b` | Powers the AI features inside the app: the AI coach, quizzes, interview prep kit and career discovery. |
| **OpenCode** | DeepSeek V4.1 Flash | AI coding assistant used during development to help write code. |
| **Google Gemini API** | `gemini-3.8-flash` | Used only in an early connection test (`test-gemini.mjs`). The final app uses Groq. |

Other third-party services: none besides the libraries listed in `package.json`.

## Rights and Originality

All code in this repository is my own work, created with the help of the AI tools listed above, and I have the right to share it.
