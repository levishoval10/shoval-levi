import { GoogleGenAI, GenerateContentResponse } from "@google/genai";
import { Trainee } from "../types";

export const generateTraineeInsights = async (trainee: Trainee): Promise<string> => {
  // Initialize the Gemini API client using the mandatory named parameter and process.env.API_KEY.
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  const prompt = `
    Analyze the progress of this flight student and provide a concise instructor's summary in HEBREW.
    Student Name: ${trainee.name}
    Certificates: ${trainee.certificates.map(c => `${c.name} (Status: ${c.status}, Expiry: ${c.expiryDate})`).join(', ')}
    Theory Progress: ${trainee.theoryTests.map(t => `${t.subject}: ${t.status}`).join(', ')}
    Syllabus Progress: Current Lesson #${trainee.syllabus.length}
    Financial Status: ${trainee.payments.filter(p => !p.isPaid).length > 0 ? 'Has pending payments' : 'All clear'}

    Focus on:
    1. Critical warnings (expired certificates).
    2. Next steps in flight and theory.
    3. Financial alerts if any.
    Keep the tone professional and encouraging.
  `;

  try {
    // Call generateContent with the model name and prompt directly.
    const response: GenerateContentResponse = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: {
          temperature: 0.7,
      }
    });
    // Access the .text property directly to retrieve the generated string.
    return response.text || "לא ניתן היה להפיק תובנות כרגע.";
  } catch (error) {
    console.error("Gemini Error:", error);
    return "שגיאה בחיבור ל-AI. אנא בדוק את החיבור שלך.";
  }
};