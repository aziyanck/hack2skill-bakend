// backend/server.js

const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const { GoogleGenerativeAI } = require("@google/generative-ai");

dotenv.config();

const app = express();
const port = 3000;

// Middleware to parse JSON and allow cross-origin requests
app.use(express.json());
app.use(cors());

// Initialize the Generative Model with the API key from .env
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash-lite" });

// Function to call the Gemini API and handle parsing
const callGeminiApi = async (prompt) => {
  try {
    const result = await model.generateContent(prompt);
    const responseText = result.response.text();
    const cleanText = responseText.replace(/```json\n|```/g, '').trim();
    const data = JSON.parse(cleanText);

    if (!Array.isArray(data.interestedFields) || data.interestedFields.length !== 5 || !Array.isArray(data.skills) || data.skills.length !== 5) {
      throw new Error("Invalid format from AI.");
    }
    return data;
  } catch (error) {
    console.error("Gemini API call or parsing error:", error.message);
    throw error;
  }
};

// Endpoint to generate interested fields and skills
app.post('/api/generate-lists', async (req, res) => {
  const { education, field, age } = req.body;

  if (!education || !field) {
    return res.status(400).json({ error: 'Education and field are required.' });
  }

  const prompt = `Given a person with age of ${age}, and the last completed education is ${education} and an interest in ${field}, suggest exactly 5 interested fields and 5 skills. Provide the response as a JSON object with two keys: 'interestedFields' and 'skills'. For example: {'interestedFields': ['AI', 'Data Science', 'Web Development', 'Cloud Computing', 'Mobile App Development'], 'skills': ['Python', 'JavaScript', 'SQL', 'React', 'Git']}. do not connect this exaple with your output. the generaion is truely based on the users info ive provided. if an under educated data is there, do not give any technical terms, make it simple`;

  try {
    // First attempt
    const data = await callGeminiApi(prompt);
    res.status(200).json(data);
  } catch (firstError) {
    console.warn("First attempt failed, retrying...");
    try {
      // Second attempt
      const data = await callGeminiApi(prompt);
      res.status(200).json(data);
    } catch (secondError) {
      console.error("Second attempt also failed. Falling back to default data.");
      // Fallback to default values on second error
      res.status(200).json({
        interestedFields: ["AI", "Design", "Sports", "Entrepreneurship", "IoT"],
        skills: ["Python", "C++", "Design", "Web Dev", "AI"]
      });
    }
  }
});

app.listen(port, () => {
  console.log(`Server listening on port ${port}`);
});