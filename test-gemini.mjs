import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY
});

async function testGemini() {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3.8-flash",
      contents: "Suggest three careers for a student interested in AI and robotics."
    });

    console.log("\n✅ Gemini connected successfully!\n");
    console.log(response.text);

  } catch (error) {
    console.error("\n❌ Gemini connection failed:");
    console.error(error.message);
  }
}

testGemini();