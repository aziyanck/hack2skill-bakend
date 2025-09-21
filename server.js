// backend/server.js

const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const { GoogleGenerativeAI } = require("@google/generative-ai");

dotenv.config();

const app = express();
const port = 3000;

app.use(express.json());
app.use(cors());

if (!process.env.GEMINI_API_KEY) {
  throw new Error("GEMINI_API_KEY is not defined in the .env file");
}

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

const callGeminiApiForJson = async (prompt) => {
  const result = await model.generateContent(prompt);
  const responseText = result.response.text();
  const cleanText = responseText.replace(/```json\n|```/g, "").trim();
  const data = JSON.parse(cleanText);
  return data;
};

const callGeminiApiForText = async (prompt) => {
  const result = await model.generateContent(prompt);
  const response = await result.response;
  return response.text().trim();
};

app.post("/api/generate-lists", async (req, res) => {
  const { education, field, age } = req.body;
  if (!education || !field || !age) {
    return res
      .status(400)
      .json({ error: "Education, field, and age are required." });
  }
  const prompt = `Given a person with age of ${age}, and the last completed education is ${education} and an interest in ${field}, suggest exactly 5 interested fields and 5 skills. Provide the response as a JSON object with two keys: 'interestedFields' and 'skills'. For example: {'interestedFields': ['AI', 'Data Science', 'Web Development', 'Cloud Computing', 'Mobile App Development'], 'skills': ['Python', 'JavaScript', 'SQL', 'React', 'Git']}. do not connect this exaple with your output. the generaion is truely based on the users info ive provided. if an under educated data is there, do not give any technical terms, make it simple. if education and interest are from two different field, mainly focus on the interested field`;
  try {
    const data = await callGeminiApiForJson(prompt);
    res.status(200).json(data);
  } catch (firstError) {
    console.warn("First attempt failed, retrying...");
    try {
      const data = await callGeminiApiForJson(prompt);
      res.status(200).json(data);
    } catch (secondError) {
      console.error(
        "Second attempt also failed. Falling back to default data."
      );
      res.status(200).json({
        interestedFields: ["AI", "Design", "Sports", "Entrepreneurship", "IoT"],
        skills: ["Python", "C++", "Design", "Web Dev", "AI"],
      });
    }
  }
});

app.post("/api/generate-roadmap", async (req, res) => {
  const { education, field, skills } = req.body;
  if (!education || !field || !skills) {
    return res
      .status(400)
      .json({ error: "Education, field, and skills are required." });
  }

  const prompt = `Given a user with a background in "${education}", an interest in "${field}", and skills in "${skills.join(
    ", "
  )}", generate a personalized learning roadmap for the user to bea pro in his interested field. The roadmap should be a JSON object with a 'title', 'description', and a 'path' array. The 'path' array should contain learning steps. Each step should have a 'title' and 'type' ('primary' or 'secondary'). Steps can have 'subItems' or be a 'group' of items. The roadmap should be a series of logical steps from beginner to advanced topics related to the user's information. The 'title' should be a single phrase, and the 'description' should be a single sentence.
  
  Example format to follow strictly:
  {
    "title": "Roadmap Title",
    "description": "A brief description.",
    "path": [
      {
        "title": "Foundations",
        "type": "primary",
        "isDone": false,
        "subItems": [
          { "title": "Topic A", "type": "primary", "isDone": false },
          { "title": "Topic B", "type": "secondary", "isDone": false }
        ]
      },
      {
        "isGroup": true,
        "items": [
          { "title": "Group 1 Title", "type": "primary", "isDone": false, "subItems": [{ "title": "Subtopic C", "type": "primary", "isDone": false }] },
          { "title": "Group 2 Title", "type": "primary", "isDone": false, "subItems": [{ "title": "Subtopic D", "type": "secondary", "isDone": false }] }
        ]
      }
    ]
  }`;

  try {
    const data = await callGeminiApiForJson(prompt);
    res.status(200).json(data);
  } catch (error) {
    console.error("Error generating roadmap:", error);
    res.status(500).json({ error: "Failed to generate roadmap." });
  }
});

// --- UPDATED ENDPOINT FOR SALARY INSIGHTS ---
app.post("/api/salary", async (req, res) => {
  // ✅ Accept arrays of interestedFields and skills instead of a single role
  const { interestedFields, skills, location } = req.body;

  if (
    (!interestedFields || interestedFields.length === 0) &&
    (!skills || skills.length === 0)
  ) {
    return res
      .status(400)
      .json({ error: "Interested fields or skills are required." });
  }

  const effectiveLocation = location || "India";

  // ✅ Combine all user data into a single context string
  const userContext = [
    ...(interestedFields || []),
    ...(skills || []),
  ].join(", ");

  // ✅ Updated prompt to be more intelligent
 const prompt = `Based on a user's combined interests and skills in "${userContext}", determine the most relevant job role and provide a concise, well-structured salary analysis for that role in ${effectiveLocation}.

Your response must follow this exact format:

Role: [The job role you determined]

Salary Range (Annual):
- Entry-level (0-2 yrs): [Salary range in LPA format, e.g., ₹X LPA - ₹Y LPA]
- Mid-level (3-5 yrs): [Salary range in LPA format]
- Senior-level (6+ yrs): [Salary range in LPA format]

Key Factors:
[A short, easy-to-read paragraph (2-3 sentences) explaining the main factors like location (e.g., Bangalore, Mumbai), company size, and specific high-demand skills that affect the salary for this role.]

Use aggregated public data from sources like Glassdoor, LinkedIn Salary, and AmbitionBox for your analysis. Ensure the output is clean, easy to read, and contains only the information specified above. Do not add any extra introduction or conclusion.`;
  try {
    const insightsText = await callGeminiApiForText(prompt);
    res.status(200).json({ insights: insightsText });
  } catch (error) {
    console.error("Error fetching salary insights:", error);
    res.status(500).json({ error: "Failed to fetch salary insights." });
  }
});

app.listen(port, () => {
  console.log(`Server listening on port ${port}`);
});